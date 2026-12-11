// The approach to one runway, drawn in the scene: the arrival route and the instrument approach
// with their limits, the radio guidance, the airspace kept clear of obstacles, the equipment on
// the ground, the missed approach, and simulated flights that fly it. Everything comes from one
// data file per airport (data/approach/ICAO.json, written by tools/approach_katl.py).
import * as THREE from 'three';
import { CSS2DObject } from '../lib/CSS2DRenderer.js';
import { FT, NM, KT, DEG, EARTH_R, clamp, lerp, angleDiff } from './geo.js';
import { glow } from './airport.js';

// The two flight-path colours are checked to stay apart for colour-blind readers on the dark panels.
export const COLORS = { path: '#e665b8', alt: '#5aa2ea', guide: '#7fe0b0', surface: '#5aa6ff', plain: '#f3eee4', amber: '#ffc061' };
const GS_DOT = 0.35 * DEG;                 // one dot of glide path deviation
const OVER = 20;                           // drawn after the cloud layers, so cloud never hides the procedure
const ROLL_S = 42;                         // seconds a simulated flight is kept after touchdown
const HEADWAY_S = 170;                     // spacing of the simulated flights
const ft = m => m / FT;
export const num = n => Math.round(n).toLocaleString('en-US');

// What the four PAPI lights show at a given angle above the horizon, for a 3 degree setting.
export function papi(angleDeg, set = 3) {
  const d = angleDeg - set;
  if (d > 0.5) return { white: 4, text: 'Too high: 4 white' };
  if (d > 1 / 6) return { white: 3, text: 'Slightly high: 3 white, 1 red' };
  if (d > -1 / 6) return { white: 2, text: 'On slope: 2 white, 2 red' };
  if (d > -0.5) return { white: 1, text: 'Slightly low: 1 white, 3 red' };
  return { white: 0, text: 'Too low: 4 red' };
}

function interp(xs, x) {                    // index and fraction of x in the ascending list xs
  let lo = 0, hi = xs.length - 1;
  if (x <= xs[0]) return [0, 0];
  if (x >= xs[hi]) return [hi - 1, 1];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  return [lo, (x - xs[lo]) / (xs[hi] - xs[lo] || 1)];
}
const at = (a, k) => lerp(a[k[0]], a[k[0] + 1], k[1]);

export class Approach {
  constructor({ data, scene, proj, terrain, traffic }) {
    Object.assign(this, { d: data, scene, proj, terrain, traffic });
    const t = data.thr, f = data.far, ils = data.ils;
    this.x0 = proj.x(t.lon); this.z0 = proj.z(t.lat);
    const fx = proj.x(f.lon) - this.x0, fz = proj.z(f.lat) - this.z0;
    this.rwyLen = Math.hypot(fx, fz);
    this.lx = fx / this.rwyLen; this.lz = fz / this.rwyLen;      // the landing direction
    this.nx = -this.lz; this.nz = this.lx;                       // to its right
    this.hdg = Math.atan2(this.lx, -this.lz);
    this.E0 = t.elev * FT;
    this.tch = ils.tch * FT;
    this.tan = Math.tan(ils.angle * DEG);
    this.gpi = this.tch / this.tan;                              // the glide path meets the runway this far in
    this.locDot = ils.width / 4 * DEG;                           // full scale is half the course width, two dots
    this.sLoc = -this.local(proj.x(ils.loc.lon), proj.z(ils.loc.lat)).s;   // localizer antenna, metres past the threshold
    this.track = data.track.map(([lat, lon, D]) => ({ x: proj.x(lon), z: proj.z(lat), D }));
    this.trackD = this.track.map(p => p.D);
    this.fix = Object.fromEntries(data.fixes.map(x => [x.id, x]));
    this.dFinal = (data.fixes.find(x => x.role === 'IF') || data.fixes[data.fixes.length - 2]).D;
    this.sFinal = -this.dFinal * NM - this.gpi;
    this.simDatum = ((data.entry && data.entry.rwyAlt) || t.elev) - t.elev;   // the simulation's runway height, less the real one (ft)
    this.gate = h => (h * FT - this.tch) / this.tan;             // where the glide path is h ft above the threshold
    this.on = false;
    this.shown = { route: true, path: true, guidance: false, surfaces: false, obstacles: false, equipment: false, missed: false, flights: true };
    this.tags = [];
    this.bolds = [];
    this.simT = 900; this.rate = 1; this.paused = false;
    this.flights = new Map();
    this.passes = [];                                            // aircraft measured through the 1,000 ft gate
    this.seen = new Map();
    this.group = new THREE.Group();
    this.group.name = 'approach';
    this.group.visible = false;
    scene.add(this.group);
  }

  // ---------------------------------------------------------------- runway coordinates

  // s metres before the threshold along the approach, c metres right of the course, y metres up.
  at(s, c = 0, y = 0, out = new THREE.Vector3()) {
    return out.set(this.x0 - this.lx * s + this.nx * c, y, this.z0 - this.lz * s + this.nz * c);
  }
  local(x, z) {
    const dx = x - this.x0, dz = z - this.z0;
    return { s: -(dx * this.lx + dz * this.lz), c: dx * this.nx + dz * this.nz };
  }
  ground(s, c = 0) { const p = this.at(s, c, 0, this.tmp || (this.tmp = new THREE.Vector3())); return this.terrain.heightAt(p.x, p.z); }
  // Height of the glide path above sea level. The beam is straight and the Earth falls away under
  // it, so far out it stands higher above the ground than the angle alone gives.
  beam(s) { return this.E0 + this.tch + s * this.tan + (s > 0 ? s * s / (2 * EARTH_R) : 0); }

  // ---------------------------------------------------------------- drawing helpers

  lineMat(color, opacity = 1) {
    return this.terrain.bend(new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false }));
  }
  fillMat(color, opacity) {
    return this.terrain.bend(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  }
  // A fill lying on the ground: blended in the opaque pass so aircraft and buildings stand on it.
  groundMat(color, opacity) {
    return this.terrain.bend(new THREE.MeshBasicMaterial({ color, opacity, side: THREE.DoubleSide, transparent: false,
      blending: THREE.CustomBlending, depthTest: false, depthWrite: false, fog: false }));
  }
  line(pts, mat, segments) {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const l = segments ? new THREE.LineSegments(g, mat) : new THREE.Line(g, mat);
    l.frustumCulled = false;
    l.renderOrder = OVER;
    return l;
  }
  mesh(tris, mat, order = OVER) {
    const g = new THREE.BufferGeometry().setFromPoints(tris);
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  }
  // A material for bold(): its strips are `px` pixels wide on the screen at any distance, and
  // never thinner than `min` metres. Each vertex carries the direction in which it is widened.
  boldMat(color, opacity, px, min = 0) {
    const mat = this.fillMat(color, opacity), bend = mat.onBeforeCompile;
    const u = { value: new THREE.Vector2(0, min / 2) };
    this.bolds.push({ u, px });
    mat.customProgramCacheKey = () => 'tarmac-globe-bold';
    mat.onBeforeCompile = sh => {
      bend(sh);
      sh.uniforms.uBold = u;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 widen; uniform vec2 uBold;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += widen * max(uBold.y, uBold.x * distance(cameraPosition, position));');
    };
    return mat;
  }
  // Lines with body: each path (a list of points) becomes two crossed strips, so it shows from
  // any side. A flat list of point pairs draws separate segments.
  bold(paths, mat, pairs) {
    if (pairs) { const list = []; for (let i = 0; i < paths.length; i += 2) list.push([paths[i], paths[i + 1]]); paths = list; }
    else if (paths.length && paths[0].isVector3) paths = [paths];
    const pos = [], wid = [], dir = new THREE.Vector3();
    const put = (p, o, k) => { pos.push(p.x, p.y, p.z); wid.push(o.x * k, o.y * k, o.z * k); };
    for (const pts of paths) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        dir.subVectors(b, a).normalize();
        const flat = Math.hypot(dir.x, dir.z);
        const side = flat > 0.05 ? new THREE.Vector3(-dir.z / flat, 0, dir.x / flat) : new THREE.Vector3(1, 0, 0);
        const up = flat > 0.05 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
        for (const o of [side, up]) { put(a, o, -1); put(a, o, 1); put(b, o, -1); put(b, o, -1); put(a, o, 1); put(b, o, 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('widen', new THREE.Float32BufferAttribute(wid, 3));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = OVER + 1;
    return m;
  }
  tag(layer, pos, title, sub, far = 60000, cls = '') {
    const el = document.createElement('div');
    el.className = `ap-tag ${cls}`;
    el.innerHTML = '<b></b><span></span>';
    el.firstChild.textContent = title;
    el.lastChild.textContent = sub || '';
    const o = new CSS2DObject(el);
    o.center.set(0.5, 1.4);
    o.position.copy(pos);
    o.visible = false;
    this.group.add(o);
    this.tags.push({ o, layer, far });
    return o;
  }
  glowPoints(pos, col, size) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, map: glow(), vertexColors: true,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    p.frustumCulled = false;
    p.renderOrder = 5;
    return p;
  }

  // ---------------------------------------------------------------- the layers

  build() {
    if (this.layers) return;
    this.layers = {
      route: this.buildRoute(), path: this.buildPath(), guidance: this.buildGuidance(), surfaces: this.buildSurfaces(),
      obstacles: this.buildObstacles(), equipment: this.buildEquipment(), missed: this.buildMissed(),
    };
    for (const [k, g] of Object.entries(this.layers)) { g.visible = this.shown[k]; this.group.add(g); }
  }

  // Where a simulated distance (NM, negative before the runway) lies on the ground.
  simPos(D, out) {
    const k = interp(this.trackD, D), a = this.track[k[0]], b = this.track[k[0] + 1];
    out.x = lerp(a.x, b.x, k[1]); out.z = lerp(a.z, b.z, k[1]);
    out.hdg = Math.atan2(b.x - a.x, -(b.z - a.z));
    return out;
  }
  // Height above sea level (metres) of a simulated flight. The simulation flies its 3 degree
  // path over a flat Earth down to its own runway height; here that path is laid on the real beam.
  simAlt(D, altFt) {
    const s = -D * NM - this.gpi;
    const bow = s <= this.sFinal ? Math.max(0, s) ** 2 / (2 * EARTH_R)
      : this.sFinal ** 2 / (2 * EARTH_R) * clamp(1 - (s - this.sFinal) / (5 * NM), 0, 1);
    return (altFt - this.simDatum) * FT + bow;
  }
  profilePath(p) {
    const pts = [], q = {};
    for (let i = 0; i < p.d.length; i++) {
      this.simPos(p.d[i], q);
      pts.push(new THREE.Vector3(q.x, this.simAlt(p.d[i], p.alt[i]), q.z));
    }
    return pts;
  }

  buildRoute() {
    const g = new THREE.Group(), d = this.d, q = {};
    const onGround = this.track.filter(p => p.D <= 0).map(p => new THREE.Vector3(p.x, this.terrain.heightAt(p.x, p.z) + 25, p.z));
    g.add(this.line(onGround, this.lineMat(COLORS.plain, 0.4)));
    const P = d.profiles || {};
    if (P.dda) g.add(this.bold(this.profilePath(P.dda), this.boldMat(COLORS.alt, 0.95, 2.4, 5)));
    if (P.cda) g.add(this.bold(this.profilePath(P.cda), this.boldMat(COLORS.path, 0.95, 3.4, 6)));
    const posts = [], bars = [];
    for (const f of d.fixes) {
      if (f.role === 'Threshold' || f.D == null) continue;
      this.simPos(f.D, q);
      const k = P.cda ? interp(P.cda.d, f.D) : null;
      const top = k ? this.simAlt(f.D, at(P.cda.alt, k)) : (f.alt || 5000) * FT;
      const base = this.terrain.heightAt(q.x, q.z);
      posts.push(new THREE.Vector3(q.x, base, q.z), new THREE.Vector3(q.x, Math.max(top, (f.alt || 0) * FT) + 150, q.z));
      if (f.alt) {
        // a bar at the published height: across the route, with a tick on the side that is allowed
        const ux = Math.cos(q.hdg), uz = Math.sin(q.hdg), y = f.alt * FT, w = 700;
        bars.push(new THREE.Vector3(q.x - ux * w, y, q.z - uz * w), new THREE.Vector3(q.x + ux * w, y, q.z + uz * w));
        if (f.desc !== 'at') for (const e of [-1, 1]) bars.push(new THREE.Vector3(q.x + ux * w * e, y, q.z + uz * w * e), new THREE.Vector3(q.x + ux * w * e, y + (f.desc === 'above' ? 220 : -220), q.z + uz * w * e));
      }
      const limit = f.alt ? `${f.desc === 'above' ? 'at or above ' : f.desc === 'below' ? 'at or below ' : ''}${num(f.alt)} ft` : '';
      const sub = [f.role, limit, f.spd ? `${f.spd} kt` : ''].filter(Boolean).join(' · ');
      this.tag('route', new THREE.Vector3(q.x, Math.max(top, (f.alt || 0) * FT) + 150, q.z), f.id, sub, 140000);
    }
    g.add(this.bold(posts, this.boldMat(COLORS.plain, 0.5, 1.5), true), this.bold(bars, this.boldMat(COLORS.plain, 1, 2.6), true));
    return g;
  }

  buildPath() {
    const g = new THREE.Group(), pts = [];
    const far = this.sFinal;
    for (let s = -this.gpi; s < far; s += 250) pts.push(this.at(s, 0, this.beam(s)));
    pts.push(this.at(far, 0, this.beam(far)));
    g.add(this.bold(pts, this.boldMat(COLORS.path, 0.95, 3.4, 1.2)));
    const ticks = [];
    for (let n = 1; n * NM < far; n++) {
      const s = n * NM, w = 110 + s * 0.012, y = this.beam(s);
      ticks.push(this.at(s, -w, y), this.at(s, w, y));
      if (n % 2 === 0 && n <= 12) this.tag('path', this.at(s, w, y), `${n} NM`, `${num(Math.round(ft(y) / 10) * 10)} ft`, 28000, 'small');
    }
    g.add(this.bold(ticks, this.boldMat(COLORS.path, 0.95, 2.2), true));
    // Frames one dot wide and one dot high where the approach is judged.
    const frames = [];
    const da = this.d.missed ? this.d.missed.da - this.d.thr.elev : 200;
    for (const [h, title, sub] of [[1000, '1,000 ft', 'stable by here'], [500, '500 ft', ''], [da, 'Decision altitude', `${num(this.d.thr.elev + da)} ft`]]) {
      const s = this.gate(h), y = this.beam(s);
      const w = Math.tan(this.locDot) * (s + this.sLoc), v = Math.tan(GS_DOT) * (s + this.gpi);
      const c = [this.at(s, -w, y - v), this.at(s, w, y - v), this.at(s, w, y + v), this.at(s, -w, y + v)];
      for (let i = 0; i < 4; i++) frames.push(c[i], c[(i + 1) % 4]);
      this.tag('path', this.at(s, 0, y + v), title, sub, 16000, 'small');
    }
    g.add(this.bold(frames, this.boldMat(COLORS.plain, 1, 2.2), true));
    return g;
  }

  buildGuidance() {
    const g = new THREE.Group(), ils = this.d.ils;
    const lift = 6, sL = -this.sLoc;                       // the antenna, in runway coordinates
    const ray = (az, r) => { const s = sL + r * Math.cos(az), c = r * Math.sin(az); return this.at(s, c, this.ground(s, c) + lift); };
    const draped = (az, r1) => { const o = []; for (let r = 0; r <= r1; r += 600) o.push(ray(az, r)); o.push(ray(az, r1)); return o; };
    const arc = (a0, a1, r) => { const o = []; for (let k = 0; k <= 24; k++) o.push(ray(lerp(a0, a1, k / 24), r)); return o; };
    // The course sector: full-scale deflection either side of the centreline.
    const half = ils.width / 2 * DEG, reach = 18 * NM, tris = [];
    for (let r = 0; r < reach; r += 900) {
      const r2 = Math.min(reach, r + 900);
      const a = ray(-half, r), b = ray(half, r), c = ray(-half, r2), e = ray(half, r2);
      tris.push(a, b, c, c, b, e);
    }
    const fan = this.mesh(tris, this.groundMat(COLORS.guide, 0.22), 1.6);
    g.add(fan);
    // Where the signal may be relied on: 10 degrees either side to 18 NM, wider close in.
    const note = (ils.notes || []).map(n => /UNSBL BYD (\d+) DEG/.exec(n)).find(Boolean);
    this.locWide = note ? +note[1] : 35;
    const m = this.lineMat(COLORS.guide, 0.85);
    for (const e of [-1, 1]) {
      g.add(this.line(draped(e * 10 * DEG, reach), m), this.line(draped(e * this.locWide * DEG, 10 * NM), m));
      g.add(this.line(arc(e * 10 * DEG, e * this.locWide * DEG, 10 * NM), m));
    }
    g.add(this.line(arc(-10 * DEG, 10 * DEG, reach), m));
    this.tag('guidance', ray(0, 0).setY(this.ground(sL) + 30), `Localizer ${ils.id}`, `${ils.freq.toFixed(2)} MHz · course ${String(Math.round(this.d.course.mag)).padStart(3, '0')}°`, 30000);
    // Glide path coverage: 8 degrees either side, from 0.45 to 1.75 times the angle, out to 10 NM.
    const G = this.local(this.proj.x(ils.gs.lon), this.proj.z(ils.gs.lat)), gy = (ils.gs.elev || this.d.thr.elev) * FT;
    const R = 10 * NM, lo = 0.45 * ils.angle * DEG, hi = 1.75 * ils.angle * DEG, az = 8 * DEG;
    const pt = (a, el) => this.at(G.s + R * Math.cos(a), G.c + R * Math.sin(a), gy + R * Math.tan(el) + R * R / (2 * EARTH_R));
    const o = this.at(G.s, G.c, gy);
    const edge = [], faces = [];
    const n = 8;
    for (const el of [lo, hi]) {
      for (let k = 0; k < n; k++) {
        const a = pt(lerp(-az, az, k / n), el), b = pt(lerp(-az, az, (k + 1) / n), el);
        edge.push(a, b);
        faces.push(o, a, b);
      }
      edge.push(o, pt(-az, el), o, pt(az, el));
    }
    edge.push(pt(-az, lo), pt(-az, hi), pt(az, lo), pt(az, hi));
    g.add(this.mesh(faces, this.fillMat(COLORS.guide, 0.07)), this.line(edge, this.lineMat(COLORS.guide, 0.55), true));
    this.tag('guidance', o.clone().setY(gy + 40), 'Glide path antenna', `${ils.gsFreq.toFixed(2)} MHz · ${ils.angle.toFixed(2)}°`, 12000);
    return g;
  }

  // Half-widths (m) and heights (m above the threshold) of the obstacle clearance surfaces under a
  // precision final (FAA Order 8260.3), D metres before the threshold: a floor W, then sides X and Y.
  ocs(D) {
    const f = D / FT, slope = 102 / this.d.ils.angle;
    const w = (0.036 * f + 392.8) * FT, x = (0.10752 * f + 678.5) * FT, y = (0.15152 * f + 969.7) * FT;
    const zw = Math.max(0, (f - 200) / slope) * FT, zx = zw + (x - w) / 4, zy = zx + (y - x) / 7;
    return { w, x, y, zw, zx, zy };
  }
  // The approach surface of 14 CFR Part 77 for a precision runway: half-width and height at D.
  part77(D) {
    const f = D / FT - 200;
    if (f < 0 || f > 50000) return null;
    return { half: (500 + f * 0.15) * FT, z: (f <= 10000 ? f / 50 : 200 + (f - 10000) / 40) * FT };
  }

  buildSurfaces() {
    const g = new THREE.Group(), tris = [], lines = [], bow = s => s * s / (2 * EARTH_R);
    const stations = [];
    for (let f = 200; f <= 50200; f += 5000) stations.push(f * FT);
    const row = D => {
      const o = this.ocs(D), y = this.E0 + bow(D);
      return [[-o.y, o.zy], [-o.x, o.zx], [-o.w, o.zw], [o.w, o.zw], [o.x, o.zx], [o.y, o.zy]].map(([c, z]) => this.at(D, c, y + z));
    };
    let prev = null;
    stations.forEach((D, i) => {
      const r = row(D);
      if (prev) for (let k = 0; k < 5; k++) { tris.push(prev[k], prev[k + 1], r[k], r[k], prev[k + 1], r[k + 1]); }
      if (prev) for (let k = 0; k < 6; k++) lines.push(prev[k], r[k]);
      if (i % 2 === 0 || i === stations.length - 1) for (let k = 0; k < 5; k++) lines.push(r[k], r[k + 1]);
      prev = r;
    });
    g.add(this.mesh(tris, this.fillMat(COLORS.surface, 0.16)), this.line(lines, this.lineMat(COLORS.surface, 0.75), true));
    this.tag('surfaces', this.at(30000 * FT, 0, this.E0 + this.ocs(30000 * FT).zw + bow(30000 * FT)), 'Obstacle clearance surface', `rises 1 in ${Math.round(102 / this.d.ils.angle)} under the glide path`, 40000, 'small');
    // Part 77 approach surface, outline only.
    const p77 = [];
    let last = null;
    for (let f = 200; f <= 50200; f += 2500) {
      const D = f * FT, s = this.part77(D), y = this.E0 + s.z + bow(D);
      const a = this.at(D, -s.half, y), b = this.at(D, s.half, y);
      if (last) p77.push(last[0], a, last[1], b);
      if (f === 200 || f === 10200 || f === 50200) p77.push(a, b);
      last = [a, b];
    }
    g.add(this.line(p77, this.lineMat(COLORS.plain, 0.6), true));
    const e = this.part77(50200 * FT);
    this.tag('surfaces', this.at(50200 * FT, 0, this.E0 + e.z + bow(50200 * FT)), 'Part 77 approach surface', '1 in 50, then 1 in 40', 60000, 'small');
    return g;
  }

  buildObstacles() {
    const g = new THREE.Group(), plain = [], high = [];
    this.above77 = 0;
    const post = (list, s, c, base, top) => {
      list.push(this.at(s, c, base), this.at(s, c, top), this.at(s, c - 12, top), this.at(s, c + 12, top));
    };
    for (const [lat, lon, amsl, agl] of this.d.obstacles || []) {
      const { s, c } = this.local(this.proj.x(lon), this.proj.z(lat));
      const top = amsl * FT, surf = this.part77(s);
      const over = surf && Math.abs(c) <= surf.half && top > this.E0 + surf.z + s * s / (2 * EARTH_R);
      if (over) this.above77++;
      post(over ? high : plain, s, c, top - agl * FT, top);
    }
    const ob = this.d.obstruction;
    if (ob) {
      const s = ob.dist * FT, c = ob.offset * FT * (ob.side === 'L' ? -1 : 1), top = this.E0 + ob.height * FT;
      post(high, s, c, this.ground(s, c), top);
      this.tag('obstacles', this.at(s, c, top), `${ob.type}, ${num(ob.height)} ft`, 'controlling obstruction', 12000, 'small');
    }
    g.add(this.bold(plain, this.boldMat(COLORS.plain, 0.75, 1.6), true), this.bold(high, this.boldMat(COLORS.amber, 1, 2.4), true));
    return g;
  }

  buildEquipment() {
    const g = new THREE.Group(), d = this.d, ils = d.ils, L = d.lights || {};
    const halfW = d.width * FT / 2, seg = [];
    const gy = (s, c) => this.ground(s, c);
    // Localizer array: a row of aerials across the far end of the runway.
    const sL = -this.sLoc, yL = gy(sL, 0);
    seg.push(this.at(sL, -13, yL + 3), this.at(sL, 13, yL + 3));
    for (let k = -7; k <= 7; k++) seg.push(this.at(sL, k * 1.85, yL), this.at(sL, k * 1.85, yL + 3.6));
    // Glide path mast, with its aerials facing the approach.
    const G = this.local(this.proj.x(ils.gs.lon), this.proj.z(ils.gs.lat)), yG = gy(G.s, G.c);
    seg.push(this.at(G.s, G.c, yG), this.at(G.s, G.c, yG + 13));
    for (const h of [4.5, 8.5, 12.5]) seg.push(this.at(G.s, G.c - 1.6, yG + h), this.at(G.s, G.c + 1.6, yG + h));
    for (const mk of ils.markers || []) {
      const M = this.local(this.proj.x(mk.lon), this.proj.z(mk.lat)), y = gy(M.s, M.c);
      seg.push(this.at(M.s, M.c, y), this.at(M.s, M.c, y + 5));
      this.tag('equipment', this.at(M.s, M.c, y + 6), mk.type === 'IM' ? 'Inner marker' : mk.type === 'MM' ? 'Middle marker' : 'Marker', '', 5000, 'small');
    }
    g.add(this.line(seg, this.lineMat(COLORS.amber, 1), true));
    this.tag('equipment', this.at(sL, 0, yL + 8), `Localizer ${ils.id}`, `${ils.freq.toFixed(2)} MHz`, 9000, 'small');
    this.tag('equipment', this.at(G.s, G.c, yG + 16), 'Glide path', `${ils.gsFreq.toFixed(2)} MHz`, 7000, 'small');

    // Areas kept clear of vehicles and aircraft while the ILS is in use (simplified shapes).
    const area = (s0, s1, c0, c1) => {
      const c = [[s0, c0], [s1, c0], [s1, c1], [s0, c1]].map(([s, cc]) => this.at(s, cc, gy(s, cc) + 0.4));
      g.add(this.mesh([c[0], c[1], c[2], c[0], c[2], c[3]], this.groundMat(COLORS.amber, 0.26), 1.47));
      g.add(this.line([...c, c[0]], this.lineMat(COLORS.amber, 0.9)));
    };
    area(sL, sL + 610, -61, 61);
    area(G.s, G.s + 400, Math.sign(G.c) * halfW, G.c + Math.sign(G.c) * 30);
    this.tag('equipment', this.at(sL + 300, 0, yL + 3), 'Localizer critical area', 'simplified', 5000, 'small');

    // PAPI: four units beside the runway. What they show depends on where they are seen from.
    const pa = (L.vgsiTch || 60) * FT / Math.tan((L.vgsiAngle || 3) * DEG), side = /R$/.test(L.vgsi || '') ? 1 : -1;
    this.papiAt = { s: -pa, y: gy(-pa, 0) };
    const pp = [];
    for (let k = 0; k < 4; k++) { const c = side * (halfW + 15 + 9 * k); pp.push(...this.at(-pa, c, gy(-pa, c) + 0.8).toArray()); }
    if (/^P4/.test(L.vgsi || '')) {
      this.papiLights = this.glowPoints(pp, new Array(12).fill(1), 7);
      g.add(this.papiLights);
      this.tag('equipment', this.at(-pa, side * (halfW + 30), gy(-pa, side * (halfW + 30)) + 4), 'PAPI', `${(L.vgsiAngle || 3).toFixed(2)}°`, 5000, 'small');
    }

    // Approach lighting.
    const pos = [], col = [], put = (s, c, r, gg, b) => { pos.push(...this.at(s, c, gy(s, c) + 1.2).toArray()); col.push(r, gg, b); };
    const als = L.als || '', F = FT;
    this.flashers = [];
    if (/ALSF/.test(als) || /MALS|SSAL/.test(als)) {
      const full = /ALSF/.test(als), step = full ? 100 : 200, end = full ? 2400 : 1400;
      for (let f = step; f <= end; f += step) for (let k = -2; k <= 2; k++) put(f * F, k * 1.05, 1, 1, 0.95);
      for (let k = 1; k <= 8; k++) for (const e of [-1, 1]) put(1000 * F, e * (4.3 + k * 1.5), 1, 1, 0.95);
      if (full) {
        for (let k = 1; k <= 4; k++) for (const e of [-1, 1]) put(500 * F, e * (4.3 + k * 1.5), 1, 1, 0.95);
        for (let f = 100; f <= 900; f += 100) for (const e of [-1, 1]) for (let k = 0; k < 3; k++) put(f * F, e * (11 + k * 1.5), 1, 0.12, 0.1);
        if (/2/.test(als)) for (let k = 0; k < 3; k++) for (const e of [-1, 1]) put(100 * F, e * (5.2 + k * 1.5), 1, 0.12, 0.1);
      }
      for (let c = -halfW - 12; c <= halfW + 12; c += 3) put(3, c, 0.15, 1, 0.35);
      for (let f = full ? 1000 : 1600; f <= 2400; f += full ? 100 : 200) this.flashers.push(this.at(f * F, 0, gy(f * F, 0) + 1.6));
      g.add(this.glowPoints(pos, col, 4));
      this.flash = this.glowPoints([0, 0, 0], [1, 1, 1], 11);
      g.add(this.flash);
      this.tag('equipment', this.at(1500 * F, 0, gy(1500 * F, 0) + 12), `Approach lights (${als.replace(/(\d)$/, '-$1')})`, `${num(full || /R$/.test(als) ? 2400 : 1400)} ft`, 6000, 'small');
    }
    return g;
  }

  buildMissed() {
    const g = new THREE.Group(), m = this.d.missed;
    if (!m) return g;
    const pts = m.path.map(([lat, lon, a]) => new THREE.Vector3(this.proj.x(lon), a * FT, this.proj.z(lat)));
    g.add(this.bold(pts, this.boldMat(COLORS.amber, 0.95, 3.2, 4)));
    const hold = m.hold.map(([lat, lon]) => new THREE.Vector3(this.proj.x(lon), m.top * FT, this.proj.z(lat)));
    g.add(this.bold(hold, this.boldMat(COLORS.amber, 0.9, 2.2, 4)));
    const fx = this.proj.x(m.fix.lon), fz = this.proj.z(m.fix.lat);
    g.add(this.line([new THREE.Vector3(fx, this.terrain.heightAt(fx, fz), fz), new THREE.Vector3(fx, m.top * FT, fz)], this.lineMat(COLORS.plain, 0.4)));
    this.tag('missed', new THREE.Vector3(fx, m.top * FT, fz), m.fix.id, `hold at ${num(m.top)} ft`, 140000);
    const k = pts.findIndex((p, i) => m.path[i][2] >= m.to);
    if (k > 0) this.tag('missed', pts[k], `${num(m.to)} ft`, `then ${m.turn === 'L' ? 'left' : 'right'} turn, heading ${String(m.heading).padStart(3, '0')}°`, 60000, 'small');
    return g;
  }

  // ---------------------------------------------------------------- switching

  setOn(on) {
    this.on = on;
    if (on) this.build();
    this.group.visible = on;
    if (!on) this.clearFlights();
  }
  setLayer(name, on) {
    this.shown[name] = on;
    if (this.layers && this.layers[name]) this.layers[name].visible = on;
    if (name === 'flights' && !on) this.clearFlights();
  }

  // ---------------------------------------------------------------- simulated flights

  clearFlights() {
    for (const hex of this.flights.keys()) this.traffic.remove(hex);
    this.flights.clear();
  }

  // Jump the simulation clock so that the flight nearest the camera's interest is at distance D.
  flightState(fl, out) {
    const p = fl.p, tau = this.simT - fl.t0, end = p.t[p.t.length - 1];
    let D, altFt, gs, vs = 0, gnd = 0;
    if (tau <= end) {
      const k = interp(p.t, tau);
      D = at(p.d, k); altFt = at(p.alt, k); gs = at(p.gs, k) * KT;
      vs = (p.alt[k[0] + 1] - p.alt[k[0]]) / (p.t[k[0] + 1] - p.t[k[0]] || 1) * FT;
      fl.flap = p.flap[k[0]]; fl.gear = p.gear[k[0]]; fl.cas = at(p.cas, k);
    } else {
      // the landing roll: a steady deceleration down to taxi speed
      const v0 = p.gs[p.gs.length - 1] * KT, a = 1.7, tr = tau - end, ts = (v0 - 8) / a;
      const dist = tr < ts ? v0 * tr - a * tr * tr / 2 : v0 * ts - a * ts * ts / 2 + 8 * (tr - ts);
      D = p.d[p.d.length - 1] + dist / NM; altFt = null; gs = Math.max(8, v0 - a * tr); gnd = 1;
      fl.cas = gs / KT;
    }
    this.simPos(D, out);
    const ahead = this.simPos(D + 0.15, this.tmpQ || (this.tmpQ = {}));
    out.turn = gnd ? 0 : angleDiff(out.hdg, ahead.hdg) / (0.15 * NM) * gs;
    out.alt = altFt == null ? -1e9 : this.simAlt(D, altFt);
    out.gs = out.speed = gs; out.vs = gnd ? 0 : vs; out.dir = out.hdg; out.gnd = gnd;
    fl.D = D; fl.tau = tau; fl.altFt = altFt;
    return out;
  }

  stepFlights(dt) {
    const P = this.d.profiles || {}, keys = Object.keys(P);
    if (!keys.length || !this.shown.flights) return;
    if (!this.paused) this.simT += dt * this.rate;
    const longest = Math.max(...keys.map(k => P[k].t[P[k].t.length - 1])) + ROLL_S;
    const want = new Set();
    let changed = false;
    for (let k = Math.ceil((this.simT - longest) / HEADWAY_S); k <= Math.floor(this.simT / HEADWAY_S); k++) {
      const key = keys[((k % keys.length) + keys.length) % keys.length], p = P[key];
      if (this.simT - k * HEADWAY_S > p.t[p.t.length - 1] + ROLL_S) continue;
      const hex = `sim${k}`;
      want.add(hex);
      if (this.flights.has(hex)) continue;
      const cs = `${key.toUpperCase()}${101 + ((k % 899) + 899) % 899}`;
      const ac = this.traffic.create({ hex, t: p.type, flight: cs, category: 'A3' });
      Object.assign(ac.info, { hex, t: p.type, flight: cs, desc: 'BOEING 737-800', src: 'Simulation' });
      const fl = { hex, key, cs, p, t0: k * HEADWAY_S, ac, label: p.label };
      ac.heard = Infinity;                       // not a feed target: never timed out
      ac.phase = 'arrival';
      ac.sim = fl;
      ac.script = out => {
        const e = this.flightState(fl, out);
        const sample = ac.samples[0] || (ac.samples[0] = {});
        Object.assign(sample, { t: Date.now(), x: e.x, z: e.z, alt: e.alt, gs: e.gs, vs: e.vs, trk: e.hdg, gnd: !!e.gnd });
        ac.distNm = Math.hypot(e.x, e.z) / NM;
        return e;
      };
      this.flights.set(hex, fl);
      changed = true;
    }
    for (const hex of [...this.flights.keys()]) if (!want.has(hex)) { this.traffic.remove(hex); this.flights.delete(hex); changed = true; }
    if (changed) this.traffic.onChange();
  }

  // ---------------------------------------------------------------- measuring an aircraft against the approach

  // Null unless the aircraft is airborne and established on this final approach.
  measure(ac) {
    if (!ac || ac.gnd || !ac.obj.visible || ac.model.vehicle) return null;
    const { s, c } = this.local(ac.pos.x, ac.pos.z);
    const alt = ac.pos.y - ac.model.groundOffset * ac.scale;
    if (s < -this.gpi * 0.5 || s > this.sFinal + 2 * NM) return null;
    if (ac.sim) { if (ac.sim.D < this.dFinal - 0.5) return null; }
    else if (Math.abs(c) > 150 || Math.abs(angleDiff(ac.hdg, this.hdg)) > 25 * DEG || alt > this.beam(s) + 500) return null;
    const dh = alt - this.beam(s);
    const pangle = this.papiAt ? Math.atan2(alt - this.papiAt.y, s - this.papiAt.s) / DEG : this.d.ils.angle;
    return {
      s, c, alt, dh, hat: alt - this.E0,
      gsDots: Math.atan2(dh, s + this.gpi) / GS_DOT, locDots: Math.atan2(c, s + this.sLoc) / this.locDot,
      papi: papi(pangle, (this.d.lights && this.d.lights.vgsiAngle) || 3),
    };
  }

  // Everything on the final approach now, nearest the runway first.
  onFinal() {
    const out = [];
    for (const ac of this.traffic.map.values()) {
      const m = this.measure(ac);
      if (m) out.push({ ac, m });
    }
    return out.sort((a, b) => a.m.s - b.m.s);
  }

  // Note each aircraft as it passes 1,000 ft above the touchdown zone.
  watchGate(list) {
    const sGate = this.gate(1000), now = Date.now();
    for (const { ac, m } of list) {
      const was = this.seen.get(ac.hex);
      if (was && was.s > sGate && m.s <= sGate && was.s - m.s < 1500) {
        const sink = -ac.vs / FT * 60, cfg = ac.sim ? ac.sim.flap >= 30 && ac.sim.gear : true;
        this.passes.unshift({ name: ac.info.flight || ac.info.r || ac.hex, sim: !!ac.sim, gsDots: m.gsDots, locDots: m.locDots, sink, kt: ac.gs / KT,
          stable: Math.abs(m.gsDots) <= 1 && Math.abs(m.locDots) <= 1 && sink <= 1000 && cfg, at: now });
        if (this.passes.length > 40) this.passes.pop();
      }
      this.seen.set(ac.hex, { s: m.s, t: now });
    }
    if (this.seen.size > 200) for (const [k, v] of this.seen) if (now - v.t > 60000) this.seen.delete(k);
  }

  // ---------------------------------------------------------------- per frame

  update(dt, camera) {
    if (!this.on) return;
    this.stepFlights(dt);
    const out = camera.position.length();
    this.group.visible = out < 300000;
    // half a pixel, as an angle: strips are widened by this times their distance from the camera
    const half = Math.tan(camera.fov * DEG / 2) / Math.max(300, window.innerHeight);
    for (const b of this.bolds) b.u.value.x = b.px * half;
    for (const t of this.tags) t.o.visible = this.shown[t.layer] && this.group.visible && camera.position.distanceTo(t.o.position) < t.far;
    if (this.shown.equipment) {
      const now = performance.now() / 1000;
      if (this.flash && this.flashers.length) {
        // the sequenced flashers run toward the runway twice a second
        const k = Math.floor((now * 2 % 1) * (this.flashers.length + 6));
        const p = this.flashers[this.flashers.length - 1 - k];
        this.flash.visible = !!p;
        if (p) { this.flash.geometry.attributes.position.setXYZ(0, p.x, p.y, p.z); this.flash.geometry.attributes.position.needsUpdate = true; }
      }
      if (this.papiLights) {
        const { s } = this.local(camera.position.x, camera.position.z);
        const white = papi(Math.atan2(camera.position.y - this.papiAt.y, Math.max(1, s - this.papiAt.s)) / DEG, (this.d.lights.vgsiAngle || 3)).white;
        if (white !== this.papiShown) {
          this.papiShown = white;
          const col = this.papiLights.geometry.attributes.color;
          // the units furthest from the runway turn white first
          for (let k = 0; k < 4; k++) { const w = k >= 4 - white; col.setXYZ(k, 1, w ? 1 : 0.1, w ? 0.95 : 0.08); }
          col.needsUpdate = true;
        }
      }
    }
  }
}
