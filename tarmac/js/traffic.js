// Live traffic: polls the merged ADS-B feed and turns sparse position reports into smooth motion.
import * as THREE from 'three';
import { CSS2DObject } from '../lib/CSS2DRenderer.js';
import { createAircraftObject, airlineOf, modelFor } from './aircraft.js';
import { hifiFor, hifiObject } from './hifi.js';        // [hifi] detailed models, optional
import { glow } from './airport.js';
import { DEG, FT, KT, NM, clamp, lerp, angleDiff, lerpAngle } from './geo.js';

// The view runs a few seconds behind real time so aircraft move between two known positions instead
// of guessing ahead. How far behind is measured from the feed itself (see Traffic.tuneDelay).
const DELAY_MIN_MS = 3000, DELAY_MAX_MS = 16000;
const DROP_AFTER_MS = 50000;
// The fit behind every drawn position (see Traffic.evaluate): how many reports back it looks, and
// how far each kind of report can be trusted.
const BACK_REPORTS = 2.5, BACK_MIN_S = 4, BACK_MAX_S = 10, AHEAD_MIN_S = 1.5;
const POS_ERR = 6, TIME_ERR = 0.3, VEL_ERR = 1.5;                       // m, s, m/s: ADS-B and surface radar
const VEL_ERR_GROUND = 3;                                                // taxi speeds are reported coarsely and late
const POS_ERR_COARSE = 40, TIME_ERR_COARSE = 0.5, VEL_ERR_COARSE = 4;   // approach radar, multilateration
const ALT_W = 1 / (15 * 15), RATE_W = 1;                                // altitude to 15 m (it comes in 25 ft steps), climb rate to 1 m/s
const BRIDGE = 0.5;
const TRAIL_POINTS = 420;
const TRAIL_STEP_S = 0.8;
// [hifi] Detailed models go to the selected aircraft and the few nearest the camera; the rest stay code-drawn.
const HIFI_MAX = 32, HIFI_RANGE_M = 3500;   // upper limits; the count in use follows the frame rate

const trailMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });
const trailSelMat = new THREE.LineBasicMaterial({ color: 0xd9b97c, transparent: true, opacity: 0.95, depthWrite: false });

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.filter = 'blur(3px)';
  g.fillStyle = '#000';
  g.beginPath(); g.ellipse(64, 64, 7, 56, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(64, 44); g.lineTo(122, 78); g.lineTo(122, 86); g.lineTo(64, 72); g.lineTo(6, 86); g.lineTo(6, 78); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(64, 104); g.lineTo(86, 118); g.lineTo(86, 122); g.lineTo(64, 116); g.lineTo(42, 122); g.lineTo(42, 118); g.closePath(); g.fill();
  return new THREE.CanvasTexture(c);
}

function boxShadowTexture() {       // ground vehicles: a plain soft-edged footprint
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.filter = 'blur(3px)';
  g.fillStyle = '#000';
  g.fillRect(8, 6, 48, 52);
  return new THREE.CanvasTexture(c);
}

export class Traffic {
  constructor({ scene, proj, terrain, icao, fieldElev, geoid, backend }) {
    this.scene = scene;
    this.backend = backend;
    this.shouldPoll = () => true;      // the page can pause polling, e.g. while nobody is watching
    this.proj = proj;
    this.terrain = terrain;
    this.icao = icao;
    this.fieldElev = fieldElev;
    this.map = new Map();
    this.group = new THREE.Group();
    this.group.name = 'traffic';
    scene.add(this.group);
    this.offsets = [];
    this.clockOffset = 0;
    this.delay = (backend.pollMs || 2000) + 2500;   // ms behind real time; adapts to the feed
    this.delayTarget = this.delay;
    this.needs = [];                                // recent gaps between a position and the next one arriving
    this.qnh = 1013.25;
    this.altBias = 0;
    this.biasSamples = [];
    this.geoid = geoid ?? null;
    this.selected = null;
    this.night = 0;
    this.sunDir = new THREE.Vector3(0.3, 0.8, 0.2);
    this.opts = { labels: 'near', trails: true, enlarge: true };
    this.status = { sources: [], count: 0, ok: false, age: Infinity };
    this.lastOk = 0;
    this.routes = new Map();
    this.routeQueue = [];
    this.routeBusy = 0;
    this.routeHold = false;           // set by the page while the airport itself is still downloading
    this.hifiMax = HIFI_MAX;          // lowered by the page on a slow line
    this.shadowGeom = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadowTex = shadowTexture();
    this.shadowBoxTex = boxShadowTexture();
    this.navMat = new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, map: glow(), vertexColors: true,
      transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.strobeMat = this.navMat.clone();
    this.strobeMat.size = 6;
    this.onChange = () => {};
    this.tmp = new THREE.Vector3();
  }

  start() {
    const tick = async () => {
      const ms = this.backend.pollMs;
      if (!this.shouldPoll()) { this.timer = setTimeout(tick, 1000); return; }
      try { await this.poll(); } catch { /* keep the last picture and try again */ }
      this.timer = setTimeout(tick, document.hidden ? ms * 4 : ms);
    };
    tick();
  }

  async poll() {
    this.ingest(await this.backend.aircraft(this.icao));
  }

  renderTime() { return Date.now() + this.clockOffset - this.delay; }

  // Choose the delay that keeps nine aircraft in ten between two known positions: for each new
  // report, how old the previous one had become by the time this one arrived.
  tuneDelay() {
    if (this.needs.length < 30) return;
    const sorted = this.needs.slice().sort((a, b) => a - b);
    this.delayTarget = clamp(sorted[Math.floor(sorted.length * 0.9)] + 400, DELAY_MIN_MS, DELAY_MAX_MS);
  }

  ingest(p) {
    const now = Date.now();
    if (p.reset) {                      // the source changed (live feed <-> recording): start clean
      for (const hex of [...this.map.keys()]) this.remove(hex);
      this.offsets.length = 0;
      this.needs.length = 0;
    }
    // Difference between the feed's clock and this computer's. The estimate shifts a little with
    // every poll, so the clock actually used for drawing follows it gradually (see update()).
    this.offsets.push(p.now - now);
    if (this.offsets.length > 40) this.offsets.shift();
    const first = this.clockTarget == null || this.offsets.length === 1;
    this.clockTarget = Math.max(...this.offsets);
    if (first || Math.abs(this.clockTarget - this.clockOffset) > 20000) this.clockOffset = this.clockTarget;
    // A target with nothing to call it (no address, callsign or registration, and not a vehicle) is
    // left out. The live backend already drops these; this covers recordings.
    const named = p.ac.filter(a => !(a.hex[0] === '~' && !(a.flight || '').trim() && !a.r
      && !((a.category === 'C1' || a.category === 'C2') && !a.t)));
    this.reconcile(named);
    for (const a of named) this.upsert(a, now);
    for (const [hex, ac] of this.map) if (now - ac.heard > DROP_AFTER_MS) this.remove(hex);
    this.status = { sources: p.sources || [], count: this.map.size, ok: (p.sources || []).length > 0, detail: p.status, recorded: p.recorded || null };
    if (this.status.ok) this.lastOk = now;
    this.tuneDelay();
    this.classifyAll();
    this.onChange();
  }

  // One callsign, one aircraft. The feeds can hand the same aircraft over under a new identifier
  // (a radar track that gains its transponder address, say, or an aircraft on the ground known by
  // its address while its transponder is heard and by its radar track in between). It is then the
  // same object under a new key, not a second aircraft. If the page already has it under the new
  // key as well, the copy the feed has stopped listing goes at once: left to the usual wait for a
  // silent target, it would stand next to the live one under the same callsign.
  reconcile(list) {
    const present = new Set();
    for (const a of list) present.add(a.hex);
    let gone = null;                    // callsign -> targets the feed no longer lists
    for (const ac of this.map.values()) {
      const name = (ac.info.flight || '').trim();
      if (!name || present.has(ac.hex)) continue;
      gone ||= new Map();
      if (!gone.has(name)) gone.set(name, []);
      gone.get(name).push(ac);
    }
    if (!gone) return;
    for (const a of list) {
      const name = (a.flight || '').trim();
      const old = name && gone.get(name);
      if (!old) continue;
      gone.delete(name);
      for (const ac of old) {
        if (Math.abs(ac.info.lat - a.lat) > 0.05 || Math.abs(ac.info.lon - a.lon) > 0.05) continue;   // far away: someone else
        const hex = ac.hex;
        if (this.hideHex === hex) this.hideHex = a.hex;
        if (this.map.has(a.hex)) {                          // already here under the new key
          if (this.selected === hex) this.select(a.hex);
          this.remove(hex);
        } else if (modelFor({ ...ac.info, ...a }) !== ac.model) this.remove(hex);   // drawn as the wrong thing: replace at once
        else {
          this.map.delete(hex);
          if (this.selected === hex) this.selected = a.hex;
          ac.hex = ac.el.dataset.hex = a.hex;
          this.map.set(a.hex, ac);
        }
      }
    }
  }

  setQnh(hpa) { if (hpa > 850 && hpa < 1100) this.qnh = hpa; }

  // ------------------------------------------------------------ samples

  upsert(a, now) {
    let ac = this.map.get(a.hex);
    if (!ac) ac = this.create(a);
    ac.heard = now;
    const prev = ac.samples[ac.samples.length - 1];
    Object.assign(ac.info, a);
    if (prev && a.tp <= prev.t + 80) return;

    let x = this.proj.x(a.lon), z = this.proj.z(a.lat);
    const gnd = a.alt_baro === 'ground';
    const gs = (a.gs || 0) * KT;
    let trk = a.track != null ? a.track * DEG : a.true_heading != null ? a.true_heading * DEG : prev ? prev.trk : 0;
    if (gnd && gs < 1 && prev) trk = prev.trk;

    // A report far from where the last one and the reported velocity put the aircraft is a glitch
    // unless it repeats. Airborne reports that pass are kept as measured: evaluate() does the
    // smoothing, with reports from both sides of the moment being drawn, which a filter working
    // forward through the reports one at a time cannot do.
    const dtIn = prev ? (a.tp - prev.t) / 1000 : 0;
    const src = a.src || '';
    const coarse = src.startsWith('swim-radar') || /mlat|tisb|mode_s|other/.test(a.type || '');
    if (prev && dtIn > 0 && dtIn < 12) {
      const vxN = gs * Math.sin(trk), vzN = -gs * Math.cos(trk);
      const px = prev.x + (prev.vx + vxN) / 2 * dtIn, pz = prev.z + (prev.vz + vzN) / 2 * dtIn;
      const miss = Math.hypot(x - px, z - pz);
      if (miss > 50 + 6 * dtIn * dtIn + 0.15 * gs * dtIn && (ac.rejects = (ac.rejects || 0) + 1) < 3) return;
      ac.rejects = 0;
      // Two cases are steadied here first, by moving the report only part of the way from where
      // it was expected to where it was measured: a parked aircraft, which should hold still and
      // not wander, and a taxiing one, whose reports scatter by a good part of its own length.
      const trust = gs < 0.5 ? 0.1 : !gnd ? 1 : src.startsWith('swim-surface') ? 0.45 : 0.6;
      if (trust < 1) {
        const gain = 1 - Math.pow(1 - trust, Math.max(0.5, dtIn / 2));
        x = px + (x - px) * gain;
        z = pz + (z - pz) * gain;
      }
    }
    // On the ground an aircraft follows the painted centreline. A report within reach of a runway
    // or taxiway line that runs the way the aircraft is going is moved onto that line: fully when
    // close, less toward the edge of the pavement, so an aircraft turning off is not held back.
    let match = null;
    if (gnd && gs > 1.5 && this.net) {
      match = this.net.snap(x, z, trk, gs);
      if (match) {
        const f = clamp((match.d / match.tol - 0.6) / 0.4, 0, 1), pull = 1 - f * f * (3 - 2 * f);
        x += (match.x - x) * pull;
        z += (match.z - z) * pull;
        if (pull < 0.5) match = null;
        else if (gs > 2) {                               // and it is travelling along that line, one way or the other
          const dir = Math.atan2(match.dx, -match.dz);
          trk = Math.abs(angleDiff(trk, dir)) > Math.PI / 2 ? dir + Math.PI : dir;
        }
      }
    }
    const g = this.terrain.heightAt(x, z);
    // Height above sea level. GPS height (corrected for the geoid) is preferred; pressure altitude
    // corrected with the METAR altimeter setting fills the gaps, shifted to agree with GPS.
    const baro = typeof a.alt_baro === 'number' ? (a.alt_baro + (this.qnh - 1013.25) * 27.3) * FT : null;
    const geom = this.geoid != null && typeof a.alt_geom === 'number' ? a.alt_geom * FT - this.geoid : null;
    let alt;
    if (gnd) alt = g;
    else if (geom != null) {
      alt = geom;
      if (baro != null) ac.geomOff = ac.geomOff == null ? geom - baro : ac.geomOff + (geom - baro - ac.geomOff) * 0.2;
    } else if (baro != null) alt = baro + (ac.geomOff || 0);
    else if (typeof a.alt_geom === 'number') alt = a.alt_geom * FT;
    else alt = prev ? prev.alt : g;
    let hdg = trk;
    if (gnd) {
      // Where the nose points, which on the ground is not always where the aircraft is going.
      // The aircraft's own heading report is used only while it agrees with the way the aircraft
      // is actually going, forwards or (on pushback) backwards. A report can be many seconds
      // older than the radar position it travels with, and an aircraft never slides sideways.
      let own = a.true_heading != null && a.src !== 'swim-surface' ? a.true_heading * DEG : null;
      if (own != null && gs > 2) {
        const off = Math.abs(angleDiff(own, trk));
        if (off > 0.7 && off < Math.PI - 0.7) own = null;
      }
      if (own != null) hdg = own;
      else if (!prev) hdg = gs < 0.8 ? this.parkedHeading(x, z, trk) : trk;
      else if (gs < 0.8) hdg = prev.hdg;                 // parked or stopped: the nose stays put
      else {
        // No heading reported. A nose cannot swing round at walking pace, so travel opposite to
        // the last heading is a pushback; so is the first slow movement away from a parking stand.
        let reverse = gs < 9 && Math.abs(angleDiff(prev.hdg, trk)) > Math.PI * 0.6;
        if (!ac.moved && gs < 6 && this.nearStand(x, z)) reverse = true;
        hdg = reverse ? trk + Math.PI : trk;
      }
      if (gs >= 0.8) ac.moved = true;
    }
    const rate = a.baro_rate != null ? a.baro_rate : a.geom_rate != null ? a.geom_rate : 0;
    // What each report is worth in the fit. A position is off by its own error plus the error in
    // its time stamp, which at speed is the larger part; speed and track are measured directly.
    const sp = (coarse ? POS_ERR_COARSE : POS_ERR) + gs * (coarse ? TIME_ERR_COARSE : TIME_ERR);
    const sv = coarse ? VEL_ERR_COARSE : gnd ? VEL_ERR_GROUND : VEL_ERR;
    const s = { t: a.tp, x, z, alt, g, gnd, gs, trk, hdg, vs: gnd ? 0 : rate * FT / 60,
      vx: gs * Math.sin(trk), vz: -gs * Math.cos(trk), wp: 1 / (sp * sp), wv: 1 / (sv * sv), m: match };

    if (prev) {
      const dt = (s.t - prev.t) / 1000;
      const jump = Math.hypot(s.x - prev.x, s.z - prev.z);
      if (dt < 30 && jump / Math.max(dt, 0.2) > 700) return;       // position glitch
      if (s.gs > 3) {
        const need = now + this.clockTarget - prev.t;
        if (need > 0 && need < 40000) { this.needs.push(need); if (this.needs.length > 600) this.needs.splice(0, 200); }
      }
      if (prev.gnd !== s.gnd && dt < 8) {
        // Wheels leave or meet the runway here, so the airborne report should read about ground level.
        const air = s.gnd ? prev : s;
        const err = air.alt - air.g - 4;
        if (Math.abs(err) < 60) {
          this.biasSamples.push(err);
          if (this.biasSamples.length > 9) this.biasSamples.shift();
          const sorted = this.biasSamples.slice().sort((p, q) => p - q);
          this.altBias = clamp(sorted[sorted.length >> 1], -15, 15);
        }
      }
    }

    // Keep what is on screen continuous when a late report changes the predicted path.
    const T = this.renderTime();
    const before = ac.shown ? this.evaluate(ac, T, this.tmpA) : null;
    if (prev) this.alongTaxiway(ac, prev, s);
    ac.samples.push(s);
    // The fit looks back a few reports and forward as far as reports are normally known. A report
    // that arrives further ahead than that joins the fit with no weight at first, so nothing moves
    // when it arrives; one that arrives later than usual shifts the path, and the shift is worked
    // off below.
    if (prev) ac.gap += (clamp(dtIn, 0.5, 8) - ac.gap) * 0.25;
    const lead = (s.t - T) / 1000;
    ac.lead = lead < ac.lead ? lead : ac.lead + (lead - ac.lead) * 0.1;
    ac.back = gnd ? clamp(ac.gap * BACK_REPORTS, 5, 9) : clamp(ac.gap * BACK_REPORTS, BACK_MIN_S, BACK_MAX_S);
    ac.ahead = clamp(ac.lead, AHEAD_MIN_S, ac.back);
    while (ac.samples.length > 3 && ac.samples[1].t < T - BACK_MAX_S * 1000) ac.samples.shift();
    if (before) {
      const bx = before.x, bz = before.z, ba = before.alt;
      const after = this.evaluate(ac, T, this.tmpA);
      ac.ox += bx - after.x; ac.oz += bz - after.z; ac.oa += ba - after.alt;
      // The difference is worked off gently in update(); only one too large to catch up with is dropped.
      if (Math.hypot(ac.ox, ac.oz) > Math.max(60, s.gs * 9)) { ac.ox = ac.oz = ac.oa = 0; }
    }
  }

  // Between two reports on the ground the aircraft did not go straight across the grass: it went
  // round by the taxiways. Find that route on the centreline network and add points along it, so
  // the path drawn between the two reports follows the pavement. The added points take their time
  // from the distance along the route, at a speed changing evenly from one report to the next.
  alongTaxiway(ac, prev, s) {
    if (!prev.m || !s.m || !this.net) return;
    const dt = (s.t - prev.t) / 1000;
    const direct = Math.hypot(s.x - prev.x, s.z - prev.z);
    if (dt < 1.5 || dt > 90 || direct < 12) return;
    const r = this.net.route(prev.m, s.m, direct * 1.6 + 40);
    // No route that short means one of the two reports was matched to the wrong line; and on a
    // straight stretch there is nothing to add.
    if (!r || r.len - direct < 0.5) return;
    const n = clamp(Math.round(r.len / 12), 1, 16);
    const v0 = prev.gs, v1 = s.gs, mean = (v0 + v1) / 2;
    const reversed = Math.abs(angleDiff(s.hdg, s.trk)) > Math.PI / 2;      // being pushed back
    let seg = 0;
    for (let k = 1; k <= n; k++) {
      const u = k / (n + 1);
      const d = (mean > 0.5 ? (v0 * u + (v1 - v0) * u * u / 2) / mean : u) * r.len;
      while (seg < r.pts.length - 2 && r.pts[seg + 1][2] < d) seg++;
      const p = r.pts[seg], q = r.pts[seg + 1], l = q[2] - p[2], f = clamp((d - p[2]) / l, 0, 1);
      const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
      const x = p[0] + (q[0] - p[0]) * f, z = p[1] + (q[1] - p[1]) * f;
      const gs = (mean > 0.5 ? lerp(v0, v1, u) / mean : 1) * r.len / dt;
      const trk = Math.atan2(dx, -dz), g = this.terrain.heightAt(x, z);
      ac.samples.push({ t: prev.t + u * dt * 1000, x, z, alt: g, g, gnd: true, gs, trk, hdg: reversed ? trk + Math.PI : trk, vs: 0,
        vx: gs * dx, vz: gs * dz, wp: s.wp, wv: s.wv, m: null });
    }
  }

  // Parking stands and gates (set once the airport map has loaded); used to recognise pushbacks.
  nearStand(x, z) {
    for (const p of this.stands || []) if (Math.abs(p.x - x) < 70 && Math.abs(p.z - z) < 70 && Math.hypot(p.x - x, p.z - z) < 70) return true;
    return false;
  }

  // A parked aircraft with no reported heading most likely faces its gate.
  parkedHeading(x, z, fallback) {
    let best = null, bd = 95;
    for (const p of this.gates || []) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd && d > 12) { bd = d; best = p; }
    }
    return best ? Math.atan2(best.x - x, -(best.z - z)) : fallback;
  }

  effAlt(s) {
    if (s.gnd) return s.g;
    const agl = s.alt - s.g;
    const w = clamp(1 - (agl - 600) / 900, 0, 1);
    return s.alt - this.altBias * w;
  }

  tmpA = { x: 0, z: 0, alt: 0, hdg: 0, dir: 0, speed: 0, gs: 0, vs: 0, turn: 0, gnd: 0 };

  // Where the aircraft is at time T: interpolation and smoothing in one step.
  //
  // Around T the path is taken to be a short arc, position = c0 + c1 τ + c2 τ² with τ the time from
  // T, and the arc is fitted by weighted least squares to the reports near T: their positions, and
  // their speed and track as the arc's slope at that moment. Reports count for less the further
  // they are from T, down to nothing at the edge of the window, so as T moves on the answer changes
  // gradually: no report is passed through exactly and none makes a corner. c0 is the position,
  // c1 the velocity (so the nose follows the path actually drawn) and c2 the turn.
  // Height is fitted the same way from altitude and climb rate.
  evaluate(ac, T, out) {
    const s = ac.samples, n = s.length, last = s[n - 1];
    const Tc = Math.min(T, last.t);
    let i = n - 1;
    while (i > 0 && s[i].t > Tc) i--;
    const a = s[i], b = s[Math.min(i + 1, n - 1)];
    const u = b === a ? 0 : clamp((Tc - a.t) / (b.t - a.t), 0, 1);
    const back = ac.back, ahead = ac.ahead, refAlt = this.effAlt(last);
    const fade = u * u * (3 - 2 * u);
    let a00 = 0, a01 = 0, a02 = 0, a11 = 0, a12 = 0, a22 = 0.02;      // the small start value keeps a lone report solvable
    let e00 = 0, e01 = 0, e02 = 0, e11 = 0, e12 = 0, e22 = 0.02;
    let x0 = 0, x1 = 0, x2 = 0, z0 = 0, z1 = 0, z2 = 0, h0 = 0, h1 = 0, h2 = 0;
    for (let j = n - 1; j >= 0; j--) {
      const p = s[j], tau = (p.t - Tc) / 1000;
      const q = tau < 0 ? tau / back : tau / ahead;
      if (q <= -1 && j < i) break;
      let k = q > -1 && q < 1 ? 1 - q * q : 0;
      k *= k * k;
      // The two reports either side of T always count, more the nearer T is to them, so that
      // sparse reports are bridged by fading from one report's course to the next one's.
      if (p === a) k += BRIDGE * (1 - fade);
      if (p === b) k += BRIDGE * fade;
      if (k === 0) continue;
      const t2 = tau * tau, t3 = t2 * tau, t4 = t2 * t2;
      let wp = p.wp * k, wv = p.wv * k;
      a00 += wp; a01 += wp * tau; a02 += wp * t2;
      a11 += wp * t2 + wv; a12 += wp * t3 + 2 * wv * tau; a22 += wp * t4 + 4 * wv * t2;
      const px = p.x - last.x, pz = p.z - last.z, ph = this.effAlt(p) - refAlt;
      x0 += wp * px; x1 += wp * px * tau + wv * p.vx; x2 += wp * px * t2 + 2 * wv * tau * p.vx;
      z0 += wp * pz; z1 += wp * pz * tau + wv * p.vz; z2 += wp * pz * t2 + 2 * wv * tau * p.vz;
      wp = ALT_W * k; wv = RATE_W * k;
      e00 += wp; e01 += wp * tau; e02 += wp * t2;
      e11 += wp * t2 + wv; e12 += wp * t3 + 2 * wv * tau; e22 += wp * t4 + 4 * wv * t2;
      h0 += wp * ph; h1 += wp * ph * tau + wv * p.vs; h2 += wp * ph * t2 + 2 * wv * tau * p.vs;
    }
    const i00 = a11 * a22 - a12 * a12, i01 = a02 * a12 - a01 * a22, i02 = a01 * a12 - a02 * a11;
    const i11 = a00 * a22 - a02 * a02, i12 = a01 * a02 - a00 * a12, i22 = a00 * a11 - a01 * a01;
    const det = a00 * i00 + a01 * i01 + a02 * i02;
    const vx = (i01 * x0 + i11 * x1 + i12 * x2) / det, vz = (i01 * z0 + i11 * z1 + i12 * z2) / det;
    const ax = 2 * (i02 * x0 + i12 * x1 + i22 * x2) / det, az = 2 * (i02 * z0 + i12 * z1 + i22 * z2) / det;
    out.x = last.x + (i00 * x0 + i01 * x1 + i02 * x2) / det;
    out.z = last.z + (i00 * z0 + i01 * z1 + i02 * z2) / det;
    const j00 = e11 * e22 - e12 * e12, j01 = e02 * e12 - e01 * e22, j02 = e01 * e12 - e02 * e11;
    const j11 = e00 * e22 - e02 * e02, j12 = e01 * e02 - e00 * e12;
    const det2 = e00 * j00 + e01 * j01 + e02 * j02;
    out.alt = refAlt + (j00 * h0 + j01 * h1 + j02 * h2) / det2;
    out.gnd = lerp(a.gnd ? 1 : 0, b.gnd ? 1 : 0, u);
    out.gs = lerp(a.gs, b.gs, u);
    out.vs = a.gnd && b.gnd ? 0 : (j01 * h0 + j11 * h1 + j12 * h2) / det2;
    // The nose points along the path being drawn (or straight back along it during a pushback),
    // except at a crawl, where the direction of so little movement says nothing and the reported
    // heading stands.
    const speed = Math.hypot(vx, vz);
    let hdg = lerpAngle(a.hdg, b.hdg, u);
    if (speed > 1) {
      let dir = Math.atan2(vx, -vz);
      if (out.gnd > 0.5 && Math.abs(angleDiff(hdg, dir)) > Math.PI / 2) dir += Math.PI;
      const w = clamp((speed - 1) / 2.5, 0, 1);
      hdg += angleDiff(hdg, dir) * w * w * (3 - 2 * w);
    }
    out.hdg = hdg;
    out.dir = speed > 0.5 ? Math.atan2(vx, -vz) : hdg;
    out.speed = speed;
    out.turn = a.gnd || b.gnd || speed < 15 ? 0 : (vx * az - vz * ax) / (speed * speed);
    if (T > last.t) {
      // Past the newest report: coast along the fitted velocity for a few seconds.
      let te = clamp((T - last.t) / 1000, 0, last.gnd ? 5 : 20);
      if (last.gs < 1) te = 0;
      out.x += vx * te; out.z += vz * te;
      if (!last.gnd) out.alt += out.vs * Math.min(te, 8);
      out.turn = 0;
    }
    return out;
  }

  // ------------------------------------------------------------ objects

  create(a) {
    const built = createAircraftObject(a);
    const el = document.createElement('div');
    el.className = 'ac-label';
    el.innerHTML = '<b></b><span></span>';
    el.dataset.hex = a.hex;
    el.addEventListener('pointerdown', e => { e.stopPropagation(); this.select(el.dataset.hex); });
    const label = new CSS2DObject(el);
    label.center.set(0.5, 1.25);

    const trailGeom = new THREE.BufferGeometry();
    trailGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    trailGeom.setDrawRange(0, 0);
    const trail = new THREE.Line(trailGeom, trailMat);
    trail.frustumCulled = false;
    trail.renderOrder = 3;

    const shadow = new THREE.Mesh(this.shadowGeom, new THREE.MeshBasicMaterial({
      map: built.model.vehicle ? this.shadowBoxTex : this.shadowTex, transparent: false, blending: THREE.CustomBlending, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
    shadow.renderOrder = 1.5;

    const m = built.model;
    const navGeom = new THREE.BufferGeometry();
    const np = [], nc = [];
    for (const l of m.lights) { np.push(l[0], l[1], l[2]); nc.push(l[3], l[4], l[5]); }
    navGeom.setAttribute('position', new THREE.Float32BufferAttribute(np, 3));
    navGeom.setAttribute('color', new THREE.Float32BufferAttribute(nc, 3));
    const nav = new THREE.Points(navGeom, this.navMat);
    const sGeom = new THREE.BufferGeometry();
    const sp = [], sc = [];
    for (const l of (m.strobes || [])) { sp.push(l[0], l[1], l[2]); sc.push(1, 1, 1); }
    if (m.beacon) { sp.push(m.beacon[0], m.beacon[1], m.beacon[2]); sc.push(...(m.beaconColor || [1, 0.15, 0.1])); }
    sGeom.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sGeom.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    const strobe = new THREE.Points(sGeom, this.strobeMat);
    nav.renderOrder = strobe.renderOrder = 5;
    nav.frustumCulled = strobe.frustumCulled = false;
    built.group.add(nav, strobe);

    built.group.visible = false;
    label.visible = false;
    this.group.add(built.group, trail, shadow, label);
    const ac = {
      hex: a.hex, info: {}, samples: [], obj: built.group, model: m, livery: built.livery, gear: built.gear,
      label, el, trail, shadow, nav, strobe, heard: 0, shown: false,
      pos: new THREE.Vector3(), hdg: 0, pitch: 0, bank: 0, agl: 0, gs: 0, vs: 0, gnd: false, scale: 1,
      gap: (this.backend.pollMs || 2000) / 1000, lead: BACK_MIN_S, back: BACK_MIN_S, ahead: AHEAD_MIN_S,
      ox: 0, oz: 0, oa: 0, sx: 0, sz: 0, trailN: 0, trailT: 0, labelT: 0, phase: 'other', distNm: 0, parkedSince: 0,
      hifi: null, hifiLights: null,      // [hifi]
    };
    this.map.set(a.hex, ac);
    return ac;
  }

  remove(hex) {
    const ac = this.map.get(hex);
    if (!ac) return;
    this.detachHifi(ac);                 // [hifi] shared geometry and textures stay cached
    this.group.remove(ac.obj, ac.trail, ac.shadow, ac.label);
    ac.trail.geometry.dispose();
    ac.shadow.material.dispose();
    ac.nav.geometry.dispose();
    ac.strobe.geometry.dispose();
    ac.el.remove();
    this.map.delete(hex);
    if (this.selected === hex) this.select(null);
  }

  select(hex) {
    if (this.selected === hex) return;
    const old = this.map.get(this.selected);
    if (old) { old.trail.material = trailMat; old.el.classList.remove('sel'); }
    this.selected = hex && this.map.has(hex) ? hex : null;
    const ac = this.map.get(this.selected);
    if (ac) {
      ac.trail.material = trailSelMat;
      ac.el.classList.add('sel');
      this.wantRoute(ac, true);
    }
    this.onSelect?.(ac || null);
    this.onChange();
  }

  get selectedAc() { return this.map.get(this.selected) || null; }

  // ------------------------------------------------------------ per frame

  update(dt, camera) {
    const T = this.renderTime();
    const nowS = performance.now() / 1000;
    const camPos = camera.position;
    const o = this.opts;
    // Ease the delay toward its target slowly enough that the change in apparent speed is not noticed.
    const wall = performance.now();
    const real = clamp((wall - (this.lastWall || wall)) / 1000, 0, 1);    // true elapsed time, even at a low frame rate
    this.lastWall = wall;
    this.frameMs = this.frameMs ? this.frameMs * 0.9 + real * 100 : real * 1000;   // smoothed time per frame
    this.delay += clamp(this.delayTarget - this.delay, -80 * real, 120 * real);
    if (this.clockTarget != null) this.clockOffset += clamp(this.clockTarget - this.clockOffset, -60 * real, 60 * real);
    // Anti-collision strobes: a double flash once a second, beacon in between.
    const ph = nowS % 1.1;
    this.strobeMat.opacity = (ph < 0.05 || (ph > 0.14 && ph < 0.19)) ? 1 : 0;
    this.navMat.opacity = 0.35 + 0.65 * this.night;
    const lightsOn = this.night > 0.03;

    for (const ac of this.map.values()) {
      const s = ac.samples;
      const newest = s.length ? s[s.length - 1] : null;
      // Nothing yet, or a moving aircraft whose last position is too old to extrapolate (out of
      // receiver range): better not drawn than frozen in mid-air.
      const lost = newest && newest.gs > 3 && T - newest.t > (newest.gnd ? 12000 : 24000);
      if (!ac.script && (!s.length || T < s[0].t || lost)) {
        ac.obj.visible = false; ac.label.visible = false; ac.shadow.visible = false; ac.trail.visible = false;
        if (lost) { ac.shown = false; ac.ox = ac.oz = ac.oa = 0; ac.trailN = 0; }
        continue;
      }
      // A scripted aircraft (a simulated flight) says where it is itself; the rest are fitted to their reports.
      const e = ac.script ? ac.script(this.tmpA) : this.evaluate(ac, T, this.tmpA);
      // Work off any correction as a modest change of speed, never as a jump.
      const off = Math.hypot(ac.ox, ac.oz);
      if (off > 0.01) {
        const step = Math.min(off * (1 - Math.exp(-dt / 1.5)), Math.max(1.5, e.gs * 0.3) * dt);
        const f = (off - step) / off;
        ac.ox *= f; ac.oz *= f;
      }
      ac.oa *= Math.exp(-dt / 2);
      let x = e.x + ac.ox, z = e.z + ac.oz;
      // A taxiing aircraft is held on the centreline it is following. The fitted path rounds a turn
      // a little inside the painted line, and this brings it back; the correction is eased so that
      // changing from one line to the next at a junction is a glide, not a step.
      let tx = 0, tz = 0;
      if (this.net && e.gnd > 0.5 && e.speed > 1.5) {
        const m = this.net.snap(x, z, e.dir, e.speed, 0.8);
        if (m) {
          const f = clamp((m.d / m.tol - 0.6) / 0.4, 0, 1), pull = 1 - f * f * (3 - 2 * f);
          tx = (m.x - x) * pull; tz = (m.z - z) * pull;
        }
      }
      const hold = 1 - Math.exp(-dt / 0.5);
      ac.sx += (tx - ac.sx) * hold; ac.sz += (tz - ac.sz) * hold;
      x += ac.sx; z += ac.sz;
      const terr = this.terrain.heightAt(x, z);
      const wheels = Math.max(e.alt + ac.oa, terr);
      ac.agl = wheels - terr;
      ac.gnd = e.gnd > 0.5 || ac.agl < 0.5;
      ac.gs = e.gs; ac.vs = e.vs;

      const d = camPos.distanceTo(ac.pos);
      let scale = 1;
      if (o.enlarge) scale = ac.agl > 15 ? clamp(d / 2500, 1, 32) : clamp(d / 7000, 1, 5);
      ac.scale = scale;
      const y = wheels + ac.model.groundOffset * scale;

      if (!ac.shown) { ac.hdg = e.hdg; ac.shown = true; }
      const k = 1 - Math.exp(-dt / 0.35);
      ac.hdg += angleDiff(ac.hdg, e.hdg) * (e.gnd > 0.5 ? 1 - Math.exp(-dt / 0.6) : k);
      const airborne = ac.agl > 2;
      const bankT = airborne ? clamp(Math.atan(e.gs * e.turn / 9.81), -0.6, 0.6) : 0;
      const pitchT = airborne ? clamp(Math.atan2(e.vs, Math.max(e.gs, 25)) + (e.gs < 100 ? 0.055 : 0.025), -0.35, 0.4) : 0;
      const k2 = 1 - Math.exp(-dt / 0.9);
      ac.bank += (bankT - ac.bank) * k2;
      ac.pitch += (pitchT - ac.pitch) * k2;

      ac.pos.set(x, y, z);
      ac.obj.position.copy(ac.pos);
      ac.obj.rotation.set(ac.pitch, -ac.hdg, -ac.bank, 'YXZ');
      ac.obj.scale.setScalar(scale);
      ac.obj.visible = !(this.hideHex === ac.hex);
      if (ac.gear) ac.gear.visible = ac.agl < 500 && !ac.hifi;                       // [hifi]
      if (ac.hifi) for (const g of ac.hifi.userData.gear) g.visible = ac.agl < 500;  // [hifi]
      ac.nav.visible = lightsOn || airborne;
      ac.strobe.visible = lightsOn || airborne || !!ac.model.vehicle;   // a vehicle's amber beacon runs all day

      // Shadow on the ground, pushed away from the sun.
      const sd = this.sunDir;
      const sop = (1 - this.night) * clamp(1 - ac.agl / 500, 0, 1) * 0.5 * (sd.y > 0.05 ? 1 : 0);
      ac.shadow.visible = sop > 0.01;
      if (ac.shadow.visible) {
        const push = ac.agl / Math.max(sd.y, 0.15);
        const sx = x - sd.x * push, sz = z - sd.z * push;
        ac.shadow.position.set(sx, this.terrain.heightAt(sx, sz) + 0.15, sz);
        ac.shadow.rotation.y = -ac.hdg;
        ac.shadow.scale.set(ac.model.span * scale, 1, ac.model.len * scale * 1.05);
        ac.shadow.material.opacity = sop;
      }

      // Trail
      if (nowS - ac.trailT > TRAIL_STEP_S) {
        const arr = ac.trail.geometry.attributes.position.array;
        const n = ac.trailN;
        const lx = n ? arr[(n - 1) * 3] : Infinity, lz = n ? arr[(n - 1) * 3 + 2] : Infinity;
        if (!n || Math.hypot(x - lx, z - lz) > 4) {
          if (n === TRAIL_POINTS) { arr.copyWithin(0, 3); ac.trailN--; }
          arr.set([x, wheels + 0.6, z], ac.trailN * 3);
          ac.trailN++;
          ac.trail.geometry.attributes.position.needsUpdate = true;
          ac.trail.geometry.setDrawRange(0, ac.trailN);
        }
        ac.trailT = nowS;
      }
      ac.trail.visible = (o.trails || ac.hex === this.selected) && this.hideHex !== ac.hex;

      // Label
      const sel = ac.hex === this.selected;
      const parked = ac.gnd && e.gs < 1.5;
      let show = o.labels !== 'off' || sel;
      if (show && !sel) {
        if (ac.model.vehicle && d > 700) show = false;      // dozens of vehicles: name them only up close
        else if (parked && d > 2500) show = false;
        else if (o.labels === 'near' && ac.distNm > 45) show = false;
        else if (d > 160000) show = false;
      }
      if (this.hideHex === ac.hex) show = false;
      ac.label.visible = show;
      if (show) {
        ac.label.position.set(x, y + (ac.model.span * 0.2 + 2) * scale, z);
        if (nowS - ac.labelT > 1) { this.paintLabel(ac); ac.labelT = nowS + Math.random() * 0.3; }
      }
    }
    this.updateHifi(camPos, nowS);                                                   // [hifi]
  }

  // ------------------------------------------------------------ [hifi] detailed models
  // The detailed model rides inside the aircraft's own group, so position, attitude, enlarging,
  // shadow and labels work as before; the code-drawn meshes are only hidden while it is shown.

  updateHifi(camPos, nowS) {
    if (nowS - (this.hifiT || 0) < 0.25) return;
    this.hifiT = nowS;
    const want = new Map();
    const near = [];
    for (const ac of this.map.values()) {
      const h = ac.obj.visible ? hifiFor(ac.info) : null;
      if (!h) continue;
      if (ac.hex === this.selected) { want.set(ac, h); continue; }
      const d = camPos.distanceTo(ac.pos) * (ac.hifi ? 0.85 : 1);     // a little slack so models do not flicker at the edge
      if (d < HIFI_RANGE_M) near.push([d, ac, h]);
    }
    near.sort((a, b) => a[0] - b[0]);
    // Detailed models are costly to draw. Show as many as this machine keeps smooth: fewer when
    // frames take long, more (up to the limit) when there is time to spare.
    if (this.hifiCap == null) this.hifiCap = 10;
    if (this.frameMs > 55) this.hifiCap = Math.max(3, this.hifiCap - 2);
    else if (this.frameMs < 28) this.hifiCap = Math.min(this.hifiMax, this.hifiCap + 1);
    this.hifiCap = Math.min(this.hifiCap, this.hifiMax);
    // While the page is still fetching the airfield, only a selected aircraft gets its model.
    const cap = this.hifiHold ? 0 : this.hifiCap;
    for (const [, ac, h] of near) { if (want.size >= cap) break; want.set(ac, h); }
    for (const ac of this.map.values()) {
      const h = want.get(ac);
      if (ac.hifi && (!h || ac.hifi.userData.key !== h.key)) this.detachHifi(ac);
      if (h && !ac.hifi) this.attachHifi(ac);
    }
  }

  attachHifi(ac) {
    const obj = hifiObject(ac.info);
    if (!obj) return;                    // still loading, or failed: the code-drawn shape stays
    const drop = ac.model.groundOffset;  // the detailed model's origin is at its wheels
    obj.position.y = -drop;
    for (const c of ac.obj.children) if (c.isMesh) c.visible = false;
    ac.obj.add(obj);
    ac.hifi = obj;
    // Move the navigation lights and strobes to the detailed model's wingtips and tail.
    const head = obj.userData.head;
    const move = (points, list) => {
      const p = points.geometry.attributes.position;
      if (!list || list.length !== p.count) return null;
      const saved = p.array.slice();
      list.forEach((l, i) => p.setXYZ(i, l[0], l[1] - drop, l[2]));
      p.needsUpdate = true;
      return saved;
    };
    ac.hifiLights = [move(ac.nav, head.lights), move(ac.strobe, [...head.strobes, head.beacon])];
  }

  detachHifi(ac) {
    if (!ac.hifi) return;
    ac.obj.remove(ac.hifi);
    ac.hifi = null;
    for (const c of ac.obj.children) if (c.isMesh) c.visible = true;
    [ac.nav, ac.strobe].forEach((points, i) => {
      const saved = ac.hifiLights[i];
      if (!saved) return;
      points.geometry.attributes.position.array.set(saved);
      points.geometry.attributes.position.needsUpdate = true;
    });
    ac.hifiLights = null;
  }

  paintLabel(ac) {
    const i = ac.info;
    const name = i.flight || i.r || (ac.hex[0] === '~' ? (ac.model.vehicle ? 'Vehicle' : 'No ID') : ac.hex.toUpperCase());
    let alt;
    if (ac.gnd) alt = 'GND';
    else {
      const ft = (ac.pos.y - ac.model.groundOffset * ac.scale) / FT;
      alt = ft >= 18000 ? `FL${Math.round(ft / 100)}` : `${(Math.round(ft / 100) * 100).toLocaleString('en-US')}`;
    }
    const arrow = ac.vs > 1.5 ? ' ↑' : ac.vs < -1.5 ? ' ↓' : '';
    const b = ac.el.firstChild, s = ac.el.lastChild;
    if (b.textContent !== name) b.textContent = name;
    const txt = `${i.t || ''} ${alt}${arrow}`.trim();
    if (s.textContent !== txt) s.textContent = txt;
    ac.el.dataset.phase = ac.phase;
  }

  setLighting(night, sunDir) {
    this.night = night;
    this.sunDir.copy(sunDir);
  }

  // Nearest aircraft to a screen point, or null.
  pick(clientX, clientY, camera, rect) {
    let best = null, bestD = 30;
    for (const ac of this.map.values()) {
      if (!ac.obj.visible) continue;
      this.tmp.copy(ac.pos).project(camera);
      if (this.tmp.z > 1 || this.tmp.z < -1) continue;
      const sx = rect.left + (this.tmp.x + 1) / 2 * rect.width;
      const sy = rect.top + (1 - this.tmp.y) / 2 * rect.height;
      const d = Math.hypot(sx - clientX, sy - clientY);
      if (d < bestD) { bestD = d; best = ac; }
    }
    return best;
  }

  // ------------------------------------------------------------ flight phase and routes

  classifyAll() {
    const now = Date.now();
    for (const ac of this.map.values()) {
      const s = ac.samples[ac.samples.length - 1];
      if (!s || ac.script) continue;
      const dist = Math.hypot(s.x, s.z);
      ac.distNm = dist / NM;
      const aglFt = (s.alt - this.fieldElev) / FT;
      const toward = dist > 1 ? (-s.x * Math.sin(s.trk) + s.z * Math.cos(s.trk)) / dist : 0;   // +1 = flying at the field
      const vsFpm = s.vs / FT * 60;
      const route = this.routes.get(ac.info.flight);
      const here = route && route.airports ? route.airports.findIndex(a => a.icao === this.icao) : -1;
      let phase = ac.phase;
      if (s.gnd) {
        phase = ac.distNm < 4 ? 'ground' : 'other';
        if (s.gs < 1) { if (!ac.parkedSince) ac.parkedSince = now; } else ac.parkedSince = 0;
      } else if (ac.phase === 'ground') {
        phase = 'departure';
      } else if (ac.phase === 'arrival' && !(route && route.airports && route.airports.length > 1 && here < 0)) {
        if (ac.distNm > 55 || (toward < -0.5 && vsFpm > 500 && ac.distNm > 6)) phase = 'other';
      } else if (ac.phase === 'departure') {
        if (ac.distNm > 58 || aglFt > 24000) phase = 'other';
      } else {
        const known = !!(route && route.airports && route.airports.length > 1);
        const dest = here > 0, orig = known && here === 0;
        const airline = !!airlineOf(ac.info.flight);
        phase = 'other';
        if (known && here < 0) phase = 'other';                  // scheduled between two other airports
        else if (dest) { if (ac.distNm < 55 && aglFt < 20000 && toward > 0.3) phase = 'arrival'; }
        else if (orig) { if (ac.distNm < 45 && aglFt < 24000 && toward < 0.2) phase = 'departure'; }
        else if (airline) {
          if (ac.distNm < 35 && aglFt < 12000 && toward > 0.7 && vsFpm < -200) phase = 'arrival';
          else if (ac.distNm < 18 && aglFt < 12000 && toward < -0.5 && vsFpm > 500) phase = 'departure';
        } else if (ac.distNm < 9 && aglFt < 3500 && toward > 0.8 && vsFpm < -100) phase = 'arrival';
        else if (ac.distNm < 5 && aglFt < 3000 && toward < -0.6 && vsFpm > 300) phase = 'departure';
      }
      ac.phase = phase;
      if (ac.distNm < 60 && airlineOf(ac.info.flight)) this.wantRoute(ac, false);
    }
  }

  wantRoute(ac, urgent) {
    const cs = ac.info.flight;
    if (!cs || !/^[A-Z0-9]{3,8}$/.test(cs) || this.routes.has(cs)) return;
    this.routes.set(cs, null);
    if (urgent) this.routeQueue.unshift(cs); else this.routeQueue.push(cs);
    this.pumpRoutes(urgent);
  }

  // An urgent lookup (the aircraft someone clicked) goes ahead even while the others are held.
  async pumpRoutes(urgent) {
    while ((urgent || !this.routeHold) && this.routeBusy < 2 && this.routeQueue.length) {
      urgent = false;
      const cs = this.routeQueue.shift();
      this.routeBusy++;
      this.backend.route(cs).then(d => {
        if (d) { this.routes.set(cs, d); this.onChange(); }
      }).catch(() => {}).finally(() => { this.routeBusy--; this.pumpRoutes(); });
    }
  }

  // "DFW → AUS" style summary plus the far end relative to this airport.
  routeText(ac) {
    const r = this.routes.get(ac.info.flight);
    if (!r || !r.airports || r.airports.length < 2) return null;
    const codes = r.airports.map(a => a.iata || a.icao);
    const here = r.airports.findIndex(a => a.icao === this.icao);
    let other = null;
    if (here >= 0) {
      if (ac.phase === 'arrival' || (ac.phase === 'ground' && here === r.airports.length - 1)) other = r.airports[Math.max(0, here - 1)];
      else other = r.airports[Math.min(r.airports.length - 1, here + 1)];
      if (other === r.airports[here]) other = r.airports[here === 0 ? 1 : here - 1];
    }
    return { text: codes.join(' → '), airports: r.airports, other, here };
  }
}
