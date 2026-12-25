// Airport scenery from OpenStreetMap: extruded buildings, a pavement overlay, and night lighting.
import * as THREE from 'three';
import { colours, pitchOf, drawPitched } from './roofs.js';

const KIND_COLOR = {
  terminal: [0.78, 0.80, 0.82], hangar: [0.66, 0.69, 0.72], tower: [0.80, 0.80, 0.77],
  bridge: [0.70, 0.72, 0.75], large: [0.72, 0.70, 0.67], house: [0.74, 0.69, 0.63], other: [0.73, 0.71, 0.68],
};
// Codes the facade shader switches on; a roof is the same code plus 100.
const KIND_CODE = { other: 0, house: 1, large: 2, terminal: 3, hangar: 4, tower: 5, bridge: 6 };
const BRIDGE_FLOOR = 3.7, BRIDGE_TOP = 6.5;
export const SINK = 3;            // how far walls go into the ground, for slopes

function rand(i) {            // cheap repeatable noise in [0, 1)
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function signedArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return a / 2;
}

const tmpColor = new THREE.Color();
function rgbOf(hex) { tmpColor.set(hex); return [tmpColor.r, tmpColor.g, tmpColor.b]; }

// Collects triangles for one merged mesh. Besides position, normal and colour, every vertex carries
// what the facade shader needs to draw windows: distance along the wall, height above the base,
// the building's height and its kind.
export class Shell {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fac = []; this.seed = []; }

  tri(a, b, c, n, rgb, fa, fb, fc, seed) {
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) { this.nor.push(n[0], n[1], n[2]); this.col.push(rgb[0], rgb[1], rgb[2]); this.seed.push(seed); }
    this.fac.push(...fa, ...fb, ...fc);
  }

  // A vertical wall from (p, y0) to (q, y1). u0 is the distance along the outline at p; v is
  // measured from `base`.
  wall(p, q, y0, y1, base, u0, height, code, rgb, seed) {
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
    if (len < 0.05) return 0;
    const n = [dz / len, 0, -dx / len];
    const a = [p[0], y0, p[1]], b = [p[0], y1, p[1]], c = [q[0], y1, q[1]], d = [q[0], y0, q[1]];
    const fa = [u0, y0 - base, height, code], fb = [u0, y1 - base, height, code];
    const fc = [u0 + len, y1 - base, height, code], fd = [u0 + len, y0 - base, height, code];
    this.tri(a, b, c, n, rgb, fa, fb, fc, seed);
    this.tri(a, c, d, n, rgb, fa, fc, fd, seed);
    return len;
  }

  // A horizontal cap over a counter-clockwise outline; down = true faces the ground.
  cap(ring, y, height, code, rgb, seed, down) {
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []); } catch { return []; }
    const n = [0, down ? -1 : 1, 0];
    for (const f of faces) {
      let a = ring[f[0]], b = ring[f[1]], c = ring[f[2]];
      const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if ((up < 0) !== !!down) { const t = b; b = c; c = t; }
      this.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], n, rgb,
        [a[0], a[1], height, code + 100], [b[0], b[1], height, code + 100], [c[0], c[1], height, code + 100], seed);
    }
    return faces;
  }

  // An upright box on a rectangle given by centre, half-length along (tx, tz) and half-width across.
  box(cx, cz, tx, tz, hl, hw, y0, y1, base, code, rgb, roof, seed) {
    const nx = -tz, nz = tx;
    const ring = [[cx - tx * hl - nx * hw, cz - tz * hl - nz * hw], [cx + tx * hl - nx * hw, cz + tz * hl - nz * hw],
      [cx + tx * hl + nx * hw, cz + tz * hl + nz * hw], [cx - tx * hl + nx * hw, cz - tz * hl + nz * hw]];
    if (signedArea(ring) < 0) ring.reverse();
    let u = 0;
    for (let i = 0; i < 4; i++) u += this.wall(ring[i], ring[(i + 1) % 4], y0, y1, base, u, y1 - base, code, rgb, seed);
    this.cap(ring, y1, y1 - base, code, roof, seed, false);
    if (y0 > base + 0.5) this.cap(ring, y0, y1 - base, code, roof, seed, true);
  }

  // compact: colours and normals in bytes, for the many buildings of the city.
  mesh(material, compact = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    if (compact) {
      const n = this.pos.length / 3, nor = new Int8Array(n * 4), col = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); col[i * 4 + k] = Math.min(255, Math.round(this.col[i * 3 + k] * 255)); }
      g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
      g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(col, 4), 3, 0, true));
    } else {
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    }
    g.setAttribute('facade', new THREE.BufferAttribute(new Float32Array(this.fac), 4));
    g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(this.seed), 1));
    const m = new THREE.Mesh(g, material);
    m.renderOrder = 2;
    return m;
  }
}

// Lambert shading plus windows drawn in the shader: glass bands on terminals, rows of windows on
// taller buildings, ribbed hangar walls, panelled roofs, and windows that light up at night.
// Patterns fade to their average tone with distance so they never shimmer.
// `copies`: for the city's small buildings, copies of one box or house (city.js), where the shader
// works out from the size of each copy what the vertices of a merged mesh carry.
const COPY_HEAD = `attribute vec2 part;
attribute vec4 wallC;
attribute vec4 roofC;
varying vec4 vFacade;
varying float vSeed;`;
const COPY_BODY = `{
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  float code = floor(wallC.a * 255.0 + 0.5), up = position.y * size.y - SINK, tall = part.y * size.y - SINK;
  vec2 at = (instanceMatrix * vec4(position, 1.0)).xz;
  vSeed = fract(sin(dot(fract(instanceMatrix[3].xz * 0.0137), vec2(12.9898, 78.233))) * 4375.85);
  if (part.x < 0.5) vFacade = vec4((position.x + 0.5) * size.x, up, tall, code);
  else if (part.x < 1.5) vFacade = vec4((position.z + 0.5) * size.z, up, tall, code);
  else if (part.x < 2.5) vFacade = vec4(at, tall, code + 100.0);
  else if (part.x < 3.5) vFacade = vec4(at.x + at.y, up, 0.0, code + 200.0);
  else vFacade = vec4(0.0, 8.0, 0.0, 0.0);
  vColor.rgb = part.x > 1.5 && part.x < 3.5 ? roofC.rgb : wallC.rgb;
}`;

export function facadeMaterial(copies = false) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.userData.night = { value: 0 };
  mat.customProgramCacheKey = () => `tarmac-facade-4${copies ? '-copies' : ''}`;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uNight = mat.userData.night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${copies ? COPY_HEAD.replace('attribute', `const float SINK = ${SINK.toFixed(1)};\nattribute`) : 'attribute vec4 facade;\nattribute float seed;\nvarying vec4 vFacade;\nvarying float vSeed;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${copies ? COPY_BODY : 'vFacade = facade;\nvSeed = seed;'}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight;
varying vec4 vFacade;
varying float vSeed;
float fhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float fLit = 0.0;
{
  float kind = mod(vFacade.w + 0.5, 100.0) - 0.5;
  float H = vFacade.z;
  if (vFacade.w > 199.5) {
    // Pitched roof: courses of shingles close up, a slight difference from house to house.
    float fd = clamp(1.3 - fwidth(vFacade.y) / 0.16, 0.0, 1.0);
    diffuseColor.rgb *= (0.92 + 0.16 * fhash(vec2(vSeed, 3.0))) * (1.0 - 0.10 * fd * step(0.5, fract(vFacade.y * 3.2)));
  } else if (vFacade.w > 99.5) {
    // Roof: faint panels, and rows of skylights on terminals.
    float fade = clamp(1.3 - max(fwidth(vFacade.x), fwidth(vFacade.y)) / 3.0, 0.0, 1.0);
    float n = fhash(floor(vFacade.xy / 8.0) + vSeed);
    diffuseColor.rgb *= 1.0 + (n - 0.5) * 0.12 * fade;
    vec2 seam = abs(fract(vFacade.xy / 8.0) - 0.5);
    diffuseColor.rgb *= 1.0 - 0.10 * fade * step(0.47, max(seam.x, seam.y));
  } else {
    float u = vFacade.x, v = vFacade.y;
    float bay = 3.2, floorH = 3.4, mx = 0.22, y0 = 0.30, y1 = 0.78, amount = smoothstep(3.5, 6.5, H) * 0.9, litFrac = 0.28;
    vec3 glass = vec3(0.07, 0.11, 0.16);
    if (kind > 2.5 && kind < 3.5) { bay = 2.6; floorH = clamp(H / max(1.0, floor(H / 5.5 + 0.5)), 4.0, 8.0); mx = 0.05; y0 = 0.10; y1 = 0.90; amount = 1.0; litFrac = 0.55; glass = vec3(0.08, 0.15, 0.22); }
    else if (kind > 0.5 && kind < 1.5) { bay = 2.8; floorH = 2.9; mx = 0.30; y0 = 0.35; y1 = 0.75; amount = 0.7; litFrac = 0.3; }
    else if (kind > 3.5 && kind < 4.5) { amount = 0.0; float rib = step(0.5, fract(u / 1.4)); float fd = clamp(1.3 - fwidth(u) / 0.5, 0.0, 1.0); diffuseColor.rgb *= 1.0 - 0.07 * fd * rib; }
    else if (kind > 4.5 && kind < 5.5) { bay = 1.6; mx = 0.06; amount = step(H - 8.0, v) * step(v, H - 2.0); floorH = 100.0; y0 = 0.0; y1 = 1.0; litFrac = 0.0; glass = vec3(0.06, 0.12, 0.17); }
    else if (kind > 5.5) { bay = 1.3; mx = 0.10; floorH = 100.0; y0 = 0.0; y1 = 1.0; amount = step(${(BRIDGE_FLOOR + 0.9).toFixed(1)}, v) * step(v, ${(BRIDGE_TOP - 0.7).toFixed(1)}); litFrac = 1.0; }
    float fy = fract(v / floorH), fx = fract(u / bay);
    float whole = step(0.2, v) * step(v, floorH * max(1.0, floor(H / floorH)) + 0.01);
    float m = step(y0, fy) * step(fy, y1) * step(mx, fx) * step(fx, 1.0 - mx) * whole;
    float cover = (y1 - y0) * (1.0 - 2.0 * mx) * whole;
    float fade = clamp(1.3 - fwidth(u) / (bay * 0.4), 0.0, 1.0) * clamp(1.3 - fwidth(v) / (min(floorH, H) * 0.4), 0.0, 1.0);
    float g = mix(cover, m, fade) * amount;
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, g * 0.88);
    float cell = fhash(vec2(floor(u / bay), floor(v / floorH)) + vSeed * 17.0);
    fLit = mix(cover * litFrac, m * step(1.0 - litFrac, cell), fade) * amount;
    // Less sky reaches the foot of a wall.
    if (kind < 5.5) diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-1.0, 8.0, v));
  }
}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.84, 0.60) * fLit * uNight * 0.38;');
  };
  return mat;
}

// Squares of ground on or beside the airfield's pavement: a small building there is a shed or a
// guard post with a flat roof, not a house.
function airfieldCells(osm) {
  const cells = new Set(), S = 150;
  const mark = (x, z) => { const i = Math.floor(x / S), j = Math.floor(z / S); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) cells.add((i + a) * 4096 + j + b); };
  for (const l of [...osm.runways, ...osm.taxiways]) for (const [x, z] of resample(l.p, S)) mark(x, z);
  for (const a of osm.aprons) for (const p of a.p) mark(p[0], p[1]);
  return p => cells.has(Math.floor(p[0] / S) * 4096 + Math.floor(p[1] / S));
}

// Adds one building to the shell; bi varies its colours. onField tells whether a point is on the airfield.
export function addBuilding(sh, b, bi, terrain, onField) {
  let ring = b.p;
  if (ring.length < 3 || b.o) return;          // an outline whose parts are drawn instead
  if (signedArea(ring) < 0) ring = ring.slice().reverse();
  let lo = Infinity, hi = -Infinity;
  for (const p of ring) {
    const h = terrain.heightAt(p[0], p[1]);
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  const bridge = b.k === 'bridge';
  const code = KIND_CODE[b.k] ?? 0;
  const base = bridge ? lo : hi;                // facades are measured from the uphill ground line
  const top = bridge ? lo + BRIDGE_TOP : hi + b.h;
  const bottom = bridge ? lo + BRIDGE_FLOOR : b.mh ? lo + b.mh : lo - SINK;
  const height = top - base;
  const j = 0.92 + rand(bi) * 0.14;
  const area = Math.abs(signedArea(ring)), away = !!onField && !onField(ring[0]);
  // Outside the airfield most small buildings are houses, whether or not the map says so.
  const small = away && (b.k === 'house' || (b.k === 'other' && area < 380 && rand(bi * 5 + 2) < 0.9));
  const own = away && (b.k === 'house' || b.k === 'other' || b.k === 'large') ? colours(small ? 'house' : 'block', rand(bi * 13 + 4), rand(bi * 17 + 6)) : null;
  const c0 = b.c ? rgbOf(b.c) : own ? own.wall : KIND_COLOR[b.k] || KIND_COLOR.other;
  const wall = [c0[0] * j, c0[1] * j, c0[2] * j];
  const roof = b.rc ? rgbOf(b.rc) : own ? own.roof : b.k === 'terminal' ? [0.70, 0.71, 0.72] : [wall[0] * 0.80, wall[1] * 0.80, wall[2] * 0.82];
  const seed = rand(bi * 3 + 1);
  let u = 0;
  const pitch = bridge ? null : pitchOf(b, ring, area, small, rand(bi * 19 + 3), rand(bi * 23 + 8));
  if (pitch) {
    const eave = top - pitch.rise, face = small ? KIND_CODE.house : code;
    for (let i = 0; i < ring.length; i++) u += sh.wall(ring[i], ring[(i + 1) % ring.length], bottom, eave, base, u, eave - base, face, wall, seed);
    drawPitched(sh, pitch, ring, eave, face, wall, roof, seed, base);
    return;
  }
  for (let i = 0; i < ring.length; i++) u += sh.wall(ring[i], ring[(i + 1) % ring.length], bottom, top, base, u, height, code, wall, seed);
  const faces = sh.cap(ring, top, height, code, roof, seed, false);
  if (bridge || b.mh) sh.cap(ring, bottom, height, code, roof, seed, true);
  if (bridge) {
    // A mapped outline has no legs; stand it on a pillar under its middle.
    let cx = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cz += p[1]; }
    cx /= ring.length; cz /= ring.length;
    sh.box(cx, cz, 1, 0, 0.5, 0.5, lo - 1, bottom, lo, 4, [0.5, 0.52, 0.55], [0.5, 0.52, 0.55], seed);
  }
  // Plant on big flat roofs: a scatter of boxes breaks up the slab.
  if ((b.k === 'terminal' || b.k === 'large') && b.h >= 6) {
    faces.forEach((f, fi) => {
      const a = ring[f[0]], q = ring[f[1]], c = ring[f[2]];
      const area = Math.abs((q[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (q[1] - a[1])) / 2;
      if (area < 260 || rand(bi * 7 + fi) > 0.5) return;
      const r1 = rand(bi + fi * 5), ang = r1 * Math.PI;
      sh.box((a[0] + q[0] + c[0]) / 3, (a[1] + q[1] + c[1]) / 3, Math.cos(ang), Math.sin(ang), 2 + r1 * 3, 1.5 + r1,
        top, top + 1.6 + r1 * 1.4, top, 4, [0.62, 0.63, 0.65], [0.55, 0.56, 0.58], seed);
    });
  }
}

function buildBuildings(list, terrain, bridges, terminals, onField) {
  const sh = new Shell();
  list.forEach((b, bi) => addBuilding(sh, b, bi, terrain, onField));

  // Jet bridges mapped as lines: a glazed tunnel on legs from the terminal to the aircraft door.
  for (const [bi, br] of (bridges || []).entries()) {
    let pts = br.p;
    if (pts.length < 2) continue;
    const dTerm = p => { let d = Infinity; for (const t of terminals) for (const q of t.p) d = Math.min(d, Math.hypot(q[0] - p[0], q[1] - p[1])); return d; };
    if (terminals.length && dTerm(pts[pts.length - 1]) < dTerm(pts[0])) pts = pts.slice().reverse();   // start at the terminal
    const seed = rand(bi * 11 + 5), wall = KIND_COLOR.bridge, roofC = [0.60, 0.62, 0.65], leg = [0.48, 0.50, 0.53];
    const hw = (br.w || 3.2) / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], q = pts[i + 1];
      const dx = q[0] - a[0], dz = q[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const g = Math.min(terrain.heightAt(a[0], a[1]), terrain.heightAt(q[0], q[1]));
      sh.box((a[0] + q[0]) / 2, (a[1] + q[1]) / 2, dx / len, dz / len, len / 2, hw, g + BRIDGE_FLOOR, g + BRIDGE_TOP, g, 6, wall, roofC, seed);
      // Rotunda and leg at each joint, a wider cab and wheeled leg at the aircraft end.
      const last = i === pts.length - 2;
      sh.box(q[0], q[1], dx / len, dz / len, last ? 2.2 : hw * 1.25, last ? 2.2 : hw * 1.25, g + BRIDGE_FLOOR - 0.15, g + BRIDGE_TOP + 0.15, g, last ? 6 : 4, wall, roofC, seed);
      const lx = last ? q[0] - dx / len * 3.2 : q[0], lz = last ? q[1] - dz / len * 3.2 : q[1];
      sh.box(lx, lz, dx / len, dz / len, 0.45, last ? 1.6 : 0.45, g - 0.5, g + BRIDGE_FLOOR, g, 4, leg, leg, seed);
    }
  }
  const mesh = sh.mesh(facadeMaterial());
  mesh.name = 'buildings';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Resample a polyline at a fixed spacing; returns points with unit tangents.
function resample(pts, step) {
  const out = [];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const tx = dx / len, tz = dz / len;
    let d = carry;
    while (d < len) { out.push([a[0] + tx * d, a[1] + tz * d, tx, tz]); d += step; }
    carry = d - len;
    if (i === pts.length - 2) out.push([b[0], b[1], tx, tz]);
  }
  return out;
}

function ribbon(pts, width, lift, terrain, pos) {
  const r = resample(pts, 20);
  const hw = width / 2;
  let pl = null, pr = null;
  for (const [x, z, tx, tz] of r) {
    const l = [x - tz * hw, 0, z + tx * hw], rr = [x + tz * hw, 0, z - tx * hw];
    l[1] = terrain.heightAt(l[0], l[2]) + lift;
    rr[1] = terrain.heightAt(rr[0], rr[2]) + lift;
    if (pl) pos.push(...pl, ...pr, ...l, ...l, ...pr, ...rr);
    pl = l; pr = rr;
  }
}

// Flat ground layers blend like transparent ones but are drawn in the opaque pass, in renderOrder,
// so they sit on the terrain and under everything that stands on it (aircraft, buildings).
const GROUND_BLEND = { transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false };

function flatMesh(pos, color, order) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, opacity: 1, ...GROUND_BLEND,
  }));
  m.renderOrder = order;
  m.userData.baseColor = new THREE.Color(color);
  return m;
}

// Pavement drawn from map data. Used where the aerial imagery is too coarse to show the airfield.
function buildOverlay(osm, terrain) {
  const group = new THREE.Group();
  group.name = 'overlay';
  const apron = [], taxi = [], rwy = [], mark = [];
  const v2 = [];
  for (const a of osm.aprons) {
    v2.length = 0;
    for (const p of a.p) v2.push(new THREE.Vector2(p[0], p[1]));
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(v2, []); } catch { continue; }
    for (const f of faces) {
      for (const k of f) {
        const p = a.p[k];
        apron.push(p[0], terrain.heightAt(p[0], p[1]) + 0.1, p[1]);
      }
    }
  }
  for (const t of osm.taxiways) ribbon(t.p, t.w, 0.15, terrain, taxi);
  for (const r of osm.runways) {
    ribbon(r.p, r.w, 0.2, terrain, rwy);
    ribbon(r.p, 0.9, 0.25, terrain, mark);
  }
  group.add(flatMesh(apron, 0x55585d, 1.0), flatMesh(taxi, 0x44474c, 1.1),
    flatMesh(rwy, 0x2a2c30, 1.2), flatMesh(mark, 0xd8d8d0, 1.3));
  return group;
}

// ---------------------------------------------------------------- painted markings
// Aerial photos blur into mush near the ground, so the paint is drawn as geometry on top of them:
// runway edges, centrelines, thresholds, numbers, aiming points and touchdown zones, plus taxiway
// centrelines and holding bars. Positions come from the mapped centrelines; sizes follow the
// standard marking dimensions.

const WHITE = 0xeeeee6, YELLOW = 0xe6bd1c;

// A strip of given width along a polyline, keeping the mapped corners (unlike ribbon(), which
// resamples and so rounds off tight taxiway turns). dash = [on, off] in metres, or null.
function stripe(pts, width, lift, terrain, pos, dash, offset = 0) {
  const hw = width / 2;
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const tx = dx / len, tz = dz / len;
    const nx = -tz, nz = tx;                                 // to the right of travel
    let d = 0;
    while (d < len - 1e-6) {
      let e = Math.min(len, d + 15), draw = true;
      if (dash) {
        const period = dash[0] + dash[1], ph = (run + d + 1e-4) % period;
        draw = ph < dash[0];
        e = Math.min(e, d + (draw ? dash[0] - ph : period - ph));
        if (e - d < 1e-3) e = Math.min(len, d + 1e-3);       // always move on
      }
      if (draw) {
        const x0 = a[0] + tx * d + nx * offset, z0 = a[1] + tz * d + nz * offset;
        const x1 = a[0] + tx * e + nx * offset, z1 = a[1] + tz * e + nz * offset;
        const y0 = terrain.heightAt(x0, z0) + lift, y1 = terrain.heightAt(x1, z1) + lift;
        pos.push(x0 - nx * hw, y0, z0 - nz * hw, x0 + nx * hw, y0, z0 + nz * hw, x1 - nx * hw, y1, z1 - nz * hw,
          x1 - nx * hw, y1, z1 - nz * hw, x0 + nx * hw, y0, z0 + nz * hw, x1 + nx * hw, y1, z1 + nz * hw);
      }
      d = e;
    }
    // Fill the outside of the corner so a thick line does not show a notch.
    if (!dash && i < pts.length - 2 && width > 0.6) {
      const c = pts[i + 2], ex = c[0] - b[0], ez = c[1] - b[1], el = Math.hypot(ex, ez);
      if (el > 0.05) {
        const mx = -ez / el, mz = ex / el;
        const bx = b[0] + nx * offset, bz = b[1] + nz * offset, y = terrain.heightAt(bx, bz) + lift;
        const side = tx * (ez / el) - tz * (ex / el) > 0 ? -1 : 1;
        pos.push(bx, y, bz, bx + nx * hw * side, y, bz + nz * hw * side, bx + mx * hw * side, y, bz + mz * hw * side);
      }
    }
    run += len;
  }
}

// An axis-aligned box in runway coordinates: s metres along from the end, c metres right of the
// centreline, length l along and width w across.
function pad(end, s, c, l, w, lift, terrain, pos) {
  const { x, z, tx, tz } = end, nx = -tz, nz = tx;
  const pt = (ds, dc) => {
    const px = x + tx * ds + nx * dc, pz = z + tz * ds + nz * dc;
    return [px, terrain.heightAt(px, pz) + lift, pz];
  };
  const a = pt(s, c - w / 2), b = pt(s, c + w / 2), d = pt(s + l, c - w / 2), e = pt(s + l, c + w / 2);
  pos.push(...a, ...b, ...d, ...d, ...b, ...e);
}

function designatorMesh(text, letter, end, s, lift, terrain) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = letter ? 300 : 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 150px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  g.save(); g.translate(64, 66); g.scale(text.length > 1 ? 0.78 : 0.9, 1); g.fillText(text, 0, 0); g.restore();
  if (letter) { g.save(); g.translate(64, 236); g.scale(0.9, 1); g.fillText(letter, 0, 0); g.restore(); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const len = letter ? 42 : 18, wid = 18;
  const { x, z, tx, tz } = end, nx = -tz, nz = tx;
  const pt = (ds, dc) => {
    const px = x + tx * ds + nx * dc, pz = z + tz * ds + nz * dc;
    return [px, terrain.heightAt(px, pz) + lift, pz];
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(
    [...pt(s, -wid / 2), ...pt(s, wid / 2), ...pt(s + len, -wid / 2), ...pt(s + len, wid / 2)], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: tex, color: WHITE, side: THREE.DoubleSide, ...GROUND_BLEND }));
  m.renderOrder = 1.45;
  m.userData.baseColor = new THREE.Color(WHITE);
  return { mesh: m, length: len };
}

// Triangulate surveyed outlines ([outer ring, ...holes], local metres) onto the terrain.
function fillPolygons(items, lift, terrain, pos) {
  for (const it of items || []) {
    const rings = it.p.map(r => r.map(q => new THREE.Vector2(q[0], q[1])));
    if (!rings.length || rings[0].length < 3) continue;
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)); } catch { continue; }
    const flat = it.p.flat();
    for (const f of faces) for (const k of f) pos.push(flat[k][0], terrain.heightAt(flat[k][0], flat[k][1]) + lift, flat[k][1]);
  }
}

function buildMarkings(osm, terrain, faa) {
  const group = new THREE.Group();
  group.name = 'markings';
  const white = [], yellow = [], tone = [];
  const LIFT = 0.3;

  // Surveyed pavement (FAA airport mapping, United States): the true outline of every runway,
  // taxiway and apron, laid over the photo so edges stay sharp however close the camera gets.
  const surveyed = !!(faa && faa.rwy && faa.rwy.length);
  if (surveyed) {
    const layers = [['apron', 0x86888a, 1.30], ['twy', 0x6f7173, 1.31], ['stop', 0x4c4e51, 1.315], ['rwy', 0x2f3134, 1.32]];
    for (const [key, color, order] of layers) {
      const pos = [];
      fillPolygons(faa[key], 0.18, terrain, pos);
      if (!pos.length) continue;
      const m = flatMesh(pos, color, order);
      m.material.opacity = 0.9;
      group.add(m);
    }
  }

  for (const r of osm.runways) {
    const p = r.p;
    if (p.length < 2) continue;
    let length = 0;
    for (let i = 0; i < p.length - 1; i++) length += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
    const w = r.w || 45;
    if (length < 400) continue;
    // A thin dark wash calms the photo's own blurred paint underneath the drawn paint.
    if (!surveyed) ribbon(p, w, 0.2, terrain, tone);
    const ends = [0, 1].map(k => {
      const a = k ? p[p.length - 1] : p[0], b = k ? p[p.length - 2] : p[1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { x: a[0], z: a[1], tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l };
    });
    // Which name belongs to which end: a runway is named for the heading flown along it.
    const names = (r.ref || '').split('/').map(t => t.trim()).filter(Boolean);
    const labels = ends.map(e => {
      const hdg = (Math.atan2(e.tx, -e.tz) / DEG_R + 360) % 360;
      let best = null, err = 60;
      for (const n of names) {
        const m = /^(\d{1,2})([LRC]?)$/.exec(n);
        if (!m) continue;
        const d = Math.abs(((+m[1] * 10 - hdg + 540) % 360) - 180);
        if (d < err) { err = d; best = m; }
      }
      return best;
    });
    const paved = w >= 25;
    let inner = 0;
    ends.forEach((e, k) => {
      let s = 6;
      if (paved) {
        // Threshold: longitudinal bars either side of the centreline.
        const n = Math.max(2, Math.floor((w / 2 - 3) / 3.6));
        for (let i = 0; i < n; i++) for (const sign of [-1, 1]) pad(e, s, sign * (1.8 + 0.9 + i * 3.6), 30, 1.8, LIFT, terrain, white);
        s += 30 + 12;
      }
      const lab = labels[k];
      if (lab) {
        const d = designatorMesh(String(+lab[1]), lab[2], e, s, LIFT, terrain);
        group.add(d.mesh);
        s += d.length + 12;
      }
      inner = Math.max(inner, s);
      if (paved && length >= 1500) pad(e, 300, -(w >= 45 ? 9 + 4.5 : 6 + 3), 45, w >= 45 ? 9 : 6, LIFT, terrain, white),
        pad(e, 300, (w >= 45 ? 9 + 4.5 : 6 + 3), 45, w >= 45 ? 9 : 6, LIFT, terrain, white);
      if (paved && w >= 45 && length >= 2400) {
        for (const [dist, bars] of [[150, 3], [450, 2], [600, 2], [750, 1], [900, 1]]) {
          for (let i = 0; i < bars; i++) for (const sign of [-1, 1]) pad(e, dist, sign * (9 + 0.9 + i * 3.3), 22.5, 1.8, LIFT, terrain, white);
        }
      }
    });
    // Centreline between the numbers, and solid edge lines.
    const cl = trimLine(p, inner, inner);
    if (cl.length > 1) stripe(cl, 0.9, LIFT, terrain, white, [30, 20]);
    if (paved) {
      stripe(p, 0.9, LIFT, terrain, white, null, w / 2 - 1.2);
      stripe(p, 0.9, LIFT, terrain, white, null, -(w / 2 - 1.2));
    }
  }

  for (const t of osm.taxiways) stripe(t.p, t.k === 2 ? 0.35 : 0.5, 0.25, terrain, yellow, null);

  // Holding positions: a solid pair and a dashed pair across the taxiway, solid side first.
  for (const h of osm.holds) {
    let best = null, bd = 12;
    for (const t of osm.taxiways) {
      if (t.k === 2) continue;
      for (let i = 0; i < t.p.length - 1; i++) {
        const a = t.p[i], b = t.p[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        if (l2 < 0.01) continue;
        const u = clamp01(((h.x - a[0]) * dx + (h.z - a[1]) * dz) / l2);
        const d = Math.hypot(a[0] + dx * u - h.x, a[1] + dz * u - h.z);
        if (d < bd) { bd = d; const l = Math.sqrt(l2); best = { tx: dx / l, tz: dz / l, w: t.w || 23 }; }
      }
    }
    if (!best) continue;
    const half = Math.min(18, Math.max(9, best.w / 2));
    const nx = -best.tz, nz = best.tx;
    [-1.35, -0.45, 0.45, 1.35].forEach((off, i) => {
      const cx = h.x + best.tx * off, cz = h.z + best.tz * off;
      stripe([[cx - nx * half, cz - nz * half], [cx + nx * half, cz + nz * half]], 0.35, 0.27, terrain, yellow, i < 2 ? null : [0.9, 0.9]);
    });
  }

  if (tone.length) {
    const wash = flatMesh(tone, 0x26282b, 1.32);
    wash.material.opacity = 0.42;
    group.add(wash);
  }
  group.add(flatMesh(yellow, YELLOW, 1.4), flatMesh(white, WHITE, 1.42));
  return group;
}

const DEG_R = Math.PI / 180;
const clamp01 = v => Math.max(0, Math.min(1, v));

// A polyline shortened by `a` metres at its start and `b` at its end.
function trimLine(pts, a, b) {
  let total = 0;
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); total += l; }
  if (total <= a + b + 1) return [];
  const at = d => {
    let acc = 0;
    for (let i = 0; i < seg.length; i++) {
      if (d <= acc + seg[i] || i === seg.length - 1) {
        const u = seg[i] > 0 ? (d - acc) / seg[i] : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, i];
      }
      acc += seg[i];
    }
  };
  const s = at(a), e = at(total - b);
  const out = [[s[0], s[1]]];
  for (let i = s[2] + 1; i <= e[2]; i++) out.push(pts[i]);
  out.push([e[0], e[1]]);
  return out;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let sharedGlow = null;
export function glow() { return sharedGlow || (sharedGlow = glowTexture()); }

function pointCloud(pos, col, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  const m = new THREE.PointsMaterial({
    size, sizeAttenuation: false, map: glow(), vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const p = new THREE.Points(g, m);
  p.renderOrder = 3;
  p.visible = false;
  return p;
}

// Lights of a town: they shrink and dim with distance, so a far suburb glimmers instead of blazing.
export function townLights(pos, col, size) {
  const lights = pointCloud(pos, col, size);
  lights.material.customProgramCacheKey = () => 'tarmac-town-lights';
  lights.material.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('gl_PointSize = size;', `float nearness = clamp(1700.0 / -mvPosition.z, 0.0, 1.0);
gl_PointSize = size * max(sqrt(nearness), 0.42);
vColor *= max(nearness, 0.16);`);
  };
  return lights;
}

function buildLights(osm, terrain) {
  const pos = [], col = [], cpos = [], ccol = [];
  const put = (x, z, r, g, b, lift = 0.6) => {
    pos.push(x, terrain.heightAt(x, z) + lift, z);
    col.push(r, g, b);
  };
  for (const r of osm.runways) {
    if (r.p.length < 2) continue;
    const hw = r.w / 2;
    const line = resample(r.p, 60);
    for (const [x, z, tx, tz] of line) {
      put(x - tz * hw, z + tx * hw, 1, 0.95, 0.82);
      put(x + tz * hw, z - tx * hw, 1, 0.95, 0.82);
    }
    for (const [x, z] of resample(r.p, 30)) put(x, z, 0.75, 0.75, 0.7);
    // Thresholds, approach lighting and PAPI at both ends.
    const ends = [[line[0], -1], [line[line.length - 1], 1]];
    for (const [[x, z, tx, tz], dir] of ends) {
      const ax = tx * dir, az = tz * dir;        // pointing away from the runway
      for (let k = -4; k <= 4; k++) {
        const o = (k / 4) * hw;
        put(x - tz * o + ax * 3, z + tx * o + az * 3, 0.1, 1, 0.3);
        put(x - tz * o - ax * 3, z + tx * o - az * 3, 1, 0.12, 0.1);
      }
      for (let d = 30; d <= 720; d += 30) put(x + ax * d, z + az * d, 1, 1, 1, 1.5);
      for (let k = -3; k <= 3; k++) if (k) put(x + ax * 300 - tz * k * 4.5, z + az * 300 + tx * k * 4.5, 1, 1, 1, 1.5);
      for (let k = 0; k < 4; k++) {
        const o = hw + 15 + k * 9;
        const c = k < 2 ? [1, 1, 1] : [1, 0.1, 0.1];
        put(x - ax * 320 - tz * o * dir, z - az * 320 + tx * o * dir, ...c);
      }
    }
  }
  for (const t of osm.taxiways) {
    if (t.k === 2 || t.p.length < 2) continue;
    const hw = t.w / 2;
    for (const [x, z, tx, tz] of resample(t.p, 30)) {
      put(x, z, 0.15, 0.9, 0.35);
      if (t.k === 0) {
        put(x - tz * hw, z + tx * hw, 0.2, 0.4, 1);
        put(x + tz * hw, z - tx * hw, 0.2, 0.4, 1);
      }
    }
  }
  // Warm lights on buildings give the surrounding city a glow.
  osm.buildings.forEach((b, i) => {
    const n = b.k === 'terminal' ? 12 : (b.k === 'large' || b.k === 'hangar') ? 3 : rand(i * 5 + 1) < 0.4 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const p = b.p[Math.floor(rand(i * 7 + k) * b.p.length)];
      const h = terrain.heightAt(p[0], p[1]) + Math.min(b.h, 6 + rand(i + k) * b.h);
      cpos.push(p[0], h, p[1]);
      const w = 0.6 + rand(i * 3 + k) * 0.4;
      ccol.push(1 * w, 0.78 * w, 0.5 * w);
    }
  });
  const group = new THREE.Group();
  group.name = 'lights';
  group.add(pointCloud(pos, col, 3.2), townLights(cpos, ccol, 2.2));
  return group;
}

// Lamps along town streets. Few are mapped, so these stand at the usual spacing on alternate sides;
// they show the street pattern after dark, not single lamps.
export function buildStreetLamps(data, terrain) {
  const pos = [], col = [], SPACING = { t: 46, p: 42, s: 42, c: 44, r: 52 }, SIDE = { t: 9, p: 8, s: 5, c: 4.5, r: 4 };
  for (const r of data.roads) {
    const step = SPACING[r.k];
    if (!step || r.b || r.j) continue;
    resample(r.p, step).forEach(([x, z, tx, tz], i) => {
      const o = (i % 2 ? 1 : -1) * SIDE[r.k], px = x - tz * o, pz = z + tx * o, w = r.k === 'r' ? 0.7 : 1;
      pos.push(px, terrain.heightAt(px, pz) + 7.5, pz);
      col.push(w, 0.72 * w, 0.42 * w);
    });
  }
  return townLights(pos, col, 2.6);
}

export function buildAirport(osm, terrain, faa) {
  const group = new THREE.Group();
  group.name = 'airport';
  const terminals = osm.buildings.filter(b => b.k === 'terminal');
  const buildings = buildBuildings(osm.buildings.filter(b => b.k !== 'tower'), terrain, osm.bridges, terminals, airfieldCells(osm));
  const towerMesh = buildBuildings(osm.buildings.filter(b => b.k === 'tower'), terrain, null, terminals);
  towerMesh.name = 'tower';
  const overlay = buildOverlay(osm, terrain);
  const markings = buildMarkings(osm, terrain, faa);
  const lights = buildLights(osm, terrain);
  group.add(buildings, towerMesh, overlay, markings, lights);

  let tower = null;
  if (osm.towers.length) {
    const t = osm.towers.slice().sort((a, b) => b.h - a.h)[0];
    tower = { x: t.x, z: t.z, h: t.h };
  } else {
    // No mapped tower: stand on the tallest terminal, or a mast beside the airfield centre.
    const term = osm.buildings.filter(b => b.k === 'terminal').sort((a, b) => b.h - a.h)[0];
    tower = term ? { x: term.p[0][0], z: term.p[0][1], h: term.h + 25 } : { x: 150, z: 150, h: 45 };
  }
  tower.y = terrain.heightAt(tower.x, tower.z) + tower.h + 3;

  return {
    group, buildings, towerMesh, overlay, markings, lights, tower,
    // night: 0 by day, 1 in full darkness. ground: colour multiplier for unlit surfaces.
    setLighting(night, ground) {
      for (const p of lights.children) {
        p.visible = night > 0.02;
        p.material.opacity = night;
      }
      buildings.material.userData.night.value = night;
      towerMesh.material.userData.night.value = night;
      for (const m of overlay.children) m.material.color.copy(m.userData.baseColor).multiply(ground);
      for (const m of markings.children) m.material.color.copy(m.userData.baseColor).multiply(ground);
    },
  };
}
