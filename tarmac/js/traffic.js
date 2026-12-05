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
    this.reconcile(p.ac);
    for (const a of p.ac) this.upsert(a, now);
    for (const [hex, ac] of this.map) if (now - ac.heard > DROP_AFTER_MS) this.remove(hex);
    this.status = { sources: p.sources || [], count: this.map.size, ok: (p.sources || []).length > 0, detail: p.status, recorded: p.recorded || null };
    if (this.status.ok) this.lastOk = now;
    this.tuneDelay();
    this.classifyAll();
    this.onChange();
  }

  // The feeds can hand the same aircraft over under a new identifier (a radar track that gains its
  // transponder address, say). It is then the same object under a new key, not a second aircraft.
  reconcile(list) {
    let present = null;
    for (const a of list) {
      if (this.map.has(a.hex) || !a.flight) continue;
      present ||= new Set(list.map(x => x.hex));
      const name = a.flight.trim();
      for (const [hex, ac] of this.map) {
        if (present.has(hex) || (ac.info.flight || '').trim() !== name) continue;
        if (Math.abs(ac.info.lat - a.lat) > 0.05 || Math.abs(ac.info.lon - a.lon) > 0.05) continue;
        if (modelFor({ ...ac.info, ...a }) !== ac.model) { this.remove(hex); break; }   // drawn as the wrong thing: replace at once
        this.map.delete(hex);
        if (this.selected === hex) this.selected = a.hex;
        if (this.hideHex === hex) this.hideHex = a.hex;
        ac.hex = ac.el.dataset.hex = a.hex;
        this.map.set(a.hex, ac);
        break;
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

    // Smooth the reported position. Speed and track are measured far more precisely than position
    // (which jitters by a few metres, more for radar and multilateration), so each report is first
    // predicted from the last one and the reported velocity, then pulled only part of the way
    // toward what was measured. A report far from the prediction is a glitch unless it repeats.
    const dtIn = prev ? (a.tp - prev.t) / 1000 : 0;
    if (prev && dtIn > 0 && dtIn < 12) {
      const vxN = gs * Math.sin(trk), vzN = -gs * Math.cos(trk);
      const px = prev.x + (prev.vx + vxN) / 2 * dtIn, pz = prev.z + (prev.vz + vzN) / 2 * dtIn;
      const miss = Math.hypot(x - px, z - pz);
      if (miss > 50 + 6 * dtIn * dtIn + 0.15 * gs * dtIn && (ac.rejects = (ac.rejects || 0) + 1) < 3) return;
      ac.rejects = 0;
      const src = a.src || '';
      let trust = src.startsWith('swim-surface') ? 0.45 : src.startsWith('swim-radar') || /mlat|tisb|mode_s|other/.test(a.type || '') ? 0.35 : gnd ? 0.6 : 0.7;
      if (gs < 0.5) trust = 0.1;                         // parked: hold still instead of wandering
      const gain = 1 - Math.pow(1 - trust, Math.max(0.5, dtIn / 2));   // long gaps lean on the measurement
      x = px + (x - px) * gain;
      z = pz + (z - pz) * gain;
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
    // Altitude arrives in 25 ft steps (pressure) or with GPS noise; smooth it the same way.
    if (prev && !gnd && !prev.gnd && dtIn > 0 && dtIn < 12) {
      const predicted = prev.alt + (prev.vs + rate * FT / 60) / 2 * dtIn;
      if (Math.abs(alt - predicted) < 150) alt = predicted + (alt - predicted) * 0.55;
    }
    const s = { t: a.tp, x, z, alt, g, gnd, gs, trk, hdg, vs: gnd ? 0 : rate * FT / 60,
      vx: gs * Math.sin(trk), vz: -gs * Math.cos(trk) };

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
    ac.samples.push(s);
    while (ac.samples.length > 3 && ac.samples[1].t < T - 5000) ac.samples.shift();
    if (before) {
      const bx = before.x, bz = before.z, ba = before.alt;
      const after = this.evaluate(ac, T, this.tmpA);
      ac.ox += bx - after.x; ac.oz += bz - after.z; ac.oa += ba - after.alt;
      // The difference is worked off gently in update(); only one too large to catch up with is dropped.
      if (Math.hypot(ac.ox, ac.oz) > Math.max(60, s.gs * 9)) { ac.ox = ac.oz = ac.oa = 0; }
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

  tmpA = { x: 0, z: 0, alt: 0, hdg: 0, gs: 0, vs: 0, turn: 0, gnd: 0 };

  evaluate(ac, T, out) {
    const s = ac.samples;
    let i = s.length - 1;
    while (i > 0 && s[i].t > T) i--;
    const a = s[i];
    if (i < s.length - 1 && T >= a.t) {
      const b = s[i + 1];
      const dt = (b.t - a.t) / 1000;
      const u = (T - a.t) / (b.t - a.t);
      if (dt > 20 || a.gs < 5 || b.gs < 5) {
        out.x = lerp(a.x, b.x, u); out.z = lerp(a.z, b.z, u);
      } else {
        const u2 = u * u, u3 = u2 * u;
        const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
        out.x = h00 * a.x + h10 * dt * a.vx + h01 * b.x + h11 * dt * b.vx;
        out.z = h00 * a.z + h10 * dt * a.vz + h01 * b.z + h11 * dt * b.vz;
      }
      out.alt = lerp(this.effAlt(a), this.effAlt(b), u);
      out.hdg = lerpAngle(a.hdg, b.hdg, u);
      out.gs = lerp(a.gs, b.gs, u);
      out.vs = lerp(a.vs, b.vs, u);
      out.turn = a.gnd || b.gnd || dt > 12 ? 0 : angleDiff(a.trk, b.trk) / dt;
      out.gnd = lerp(a.gnd ? 1 : 0, b.gnd ? 1 : 0, u);
    } else {
      // Past the newest report: coast along the last known velocity for a few seconds.
      let te = clamp((T - a.t) / 1000, 0, a.gnd ? 5 : 20);
      if (a.gs < 1) te = 0;
      out.x = a.x + a.vx * te; out.z = a.z + a.vz * te;
      out.alt = this.effAlt(a) + (a.gnd ? 0 : a.vs * Math.min(te, 8));
      out.hdg = a.hdg; out.gs = a.gs; out.vs = a.vs; out.turn = 0; out.gnd = a.gnd ? 1 : 0;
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
      ox: 0, oz: 0, oa: 0, trailN: 0, trailT: 0, labelT: 0, phase: 'other', distNm: 0, parkedSince: 0,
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
      if (!s.length || T < s[0].t || lost) {
        ac.obj.visible = false; ac.label.visible = false; ac.shadow.visible = false; ac.trail.visible = false;
        if (lost) { ac.shown = false; ac.ox = ac.oz = ac.oa = 0; ac.trailN = 0; }
        continue;
      }
      const e = this.evaluate(ac, T, this.tmpA);
      // Work off any correction as a modest change of speed, never as a jump.
      const off = Math.hypot(ac.ox, ac.oz);
      if (off > 0.01) {
        const step = Math.min(off * (1 - Math.exp(-dt / 1.5)), Math.max(1.5, e.gs * 0.3) * dt);
        const f = (off - step) / off;
        ac.ox *= f; ac.oz *= f;
      }
      ac.oa *= Math.exp(-dt / 2);
      const x = e.x + ac.ox, z = e.z + ac.oz;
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
      ac.hdg += angleDiff(ac.hdg, e.hdg) * k;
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
    else if (this.frameMs < 28) this.hifiCap = Math.min(HIFI_MAX, this.hifiCap + 1);
    for (const [, ac, h] of near) { if (want.size >= this.hifiCap) break; want.set(ac, h); }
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
      if (!s) continue;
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
    this.pumpRoutes();
  }

  async pumpRoutes() {
    while (this.routeBusy < 2 && this.routeQueue.length) {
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
