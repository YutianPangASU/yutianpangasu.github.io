// Streets and highways around the airport, drawn as road surfaces with lane markings from
// OpenStreetMap geometry, in place of whatever the aerial photograph happens to show.
import * as THREE from 'three';

// Same recipe as the other flat ground layers: painted over the terrain in a fixed order,
// before anything that stands on the ground, so aircraft and buildings are never painted over.
const GROUND_BLEND = { transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false };

// class: [default lanes two-way, default lanes one-way, lane width, shoulder (total), asphalt grey]
const CLASS = {
  m: [6, 3, 3.7, 3.0, 0.062],     // motorway
  t: [4, 2, 3.6, 1.6, 0.068],     // trunk
  p: [4, 2, 3.5, 0.8, 0.074],     // primary
  s: [2, 2, 3.5, 0.8, 0.080],     // secondary
  c: [2, 1, 3.4, 0.6, 0.086],     // tertiary
  r: [2, 1, 3.6, 0.4, 0.094],     // residential
  x: [1, 1, 4.6, 0.0, 0.108],     // service road
};
const ORDER = 'xrcsptm';          // minor roads first, so the major road paints over the junction
const WHITE = [0.72, 0.72, 0.69], YELLOW = [0.74, 0.52, 0.06];
const LIFT = 0.12, STEP = 28;

// A road as a list of points along its centre line: x, z, ground or deck height, distance along,
// and the left-hand normal, mitred at corners so a ribbon of any offset stays in one piece.
function centreLine(road, terrain) {
  const src = road.p, pts = [];
  for (let i = 0; i < src.length; i++) {
    const [x, z] = src[i];
    if (i) {
      const [px, pz] = src[i - 1], d = Math.hypot(x - px, z - pz);
      if (d < 0.05) continue;
      const n = Math.ceil(d / STEP);
      for (let k = 1; k < n; k++) pts.push({ x: px + (x - px) * k / n, z: pz + (z - pz) * k / n });
    }
    pts.push({ x, z });
  }
  if (pts.length < 2) return null;
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    p.s = s;
    p.y = terrain.heightAt(p.x, p.z) + LIFT;
  }
  const L = s;
  if (road.b) {
    // A bridge runs straight from one abutment to the other instead of following the ground.
    // Where the elevation data shows nothing to cross (it rarely resolves a cutting or another
    // road), the deck is raised to clear what passes underneath.
    const y0 = pts[0].y, y1 = pts[pts.length - 1].y, ramp = Math.min(L * 0.42, 75);
    let dip = 0;
    for (const p of pts) dip = Math.max(dip, y0 + (y1 - y0) * p.s / L - p.y);
    const rise = dip > 4 ? 0 : 6.2 * road.b;
    for (const p of pts) {
      const a = Math.min(1, p.s / ramp), b = Math.min(1, (L - p.s) / ramp);
      const bump = a * a * (3 - 2 * a) * b * b * (3 - 2 * b);
      p.y = Math.max(p.y, y0 + (y1 - y0) * p.s / L + rise * bump);
    }
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[Math.min(i + 1, pts.length - 1)];
    let n1x = 0, n1z = 0, n2x = 0, n2z = 0;
    if (i) { const d = Math.hypot(b.x - a.x, b.z - a.z); n1x = (b.z - a.z) / d; n1z = -(b.x - a.x) / d; }
    if (i < pts.length - 1) { const d = Math.hypot(c.x - b.x, c.z - b.z); n2x = (c.z - b.z) / d; n2z = -(c.x - b.x) / d; }
    if (!i) { n1x = n2x; n1z = n2z; }
    if (i === pts.length - 1) { n2x = n1x; n2z = n1z; }
    let nx = n1x + n2x, nz = n1z + n2z;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    const k = Math.min(1 / Math.max(nx * n1x + nz * n1z, 0.4), 2.5);
    b.nx = nx * k; b.nz = nz * k;
  }
  return { pts, L };
}

const quad = (out, a, b, c, d, rgb) => {
  out.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], b[0], b[1], b[2], d[0], d[1], d[2], c[0], c[1], c[2]);
  for (let i = 0; i < 6; i++) out.col.push(rgb[0], rgb[1], rgb[2]);
};
const at = (p, off, lift) => [p.x + p.nx * off, p.y + lift, p.z + p.nz * off];

// A strip between two offsets from the centre line, over the stretch [from, to] of the road.
function strip(line, o0, o1, lift, rgb, out, from = 0, to = line.L) {
  const pts = line.pts;
  for (let i = 0; i < pts.length - 1; i++) {
    let a = pts[i], b = pts[i + 1];
    if (b.s <= from || a.s >= to) continue;
    if (a.s < from || b.s > to) {
      const cut = s => { const t = (s - a.s) / (b.s - a.s); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t }; };
      const a2 = a.s < from ? cut(from) : a, b2 = b.s > to ? cut(to) : b;
      a = a2; b = b2;
    }
    quad(out, at(a, o0, lift), at(a, o1, lift), at(b, o0, lift), at(b, o1, lift), rgb);
  }
}

function dashes(line, off, lift, rgb, out, from, to) {
  for (let s = from; s < to; s += 12) strip(line, off - 0.09, off + 0.09, lift, rgb, out, s, Math.min(s + 3.2, to));
}

function mesh(buf, order) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...GROUND_BLEND }));
  m.renderOrder = order;
  return m;
}

// `pause`: awaited between handfuls of roads, so the picture keeps moving (loader.js).
export async function buildRoads(data, terrain, pause) {
  const group = new THREE.Group();
  group.name = 'roads';
  // level 0 is the ground; bridges are drawn above it, layer by layer
  const levels = [0, 1, 2, 3, 4].map(() => ({ road: { pos: [], col: [] }, paint: { pos: [], col: [] } }));
  const roads = data.roads.slice().sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
  for (const [i, road] of roads.entries()) {
    if (i % 25 === 0) { const w = pause(); if (w) await w; }
    const c = CLASS[road.k];
    if (!c) continue;
    const line = centreLine(road, terrain);
    if (!line || line.L < 3) continue;
    const oneway = !!road.o, link = !!road.j;
    const lanes = road.l || (link ? 1 : oneway ? c[1] : c[0]);
    const lw = c[2], paved = lanes * lw, width = Math.max(paved + (link ? 1.2 : c[3]), 4.2);
    const lvl = levels[road.b || 0];
    const g = c[4];
    strip(line, -width / 2, width / 2, 0, [g, g * 1.01, g * 1.04], lvl.road);
    if (road.b) {                                   // a pale kerb marks the edge of a bridge deck
      strip(line, -width / 2 - 0.45, -width / 2, 0, [0.3, 0.3, 0.29], lvl.road);
      strip(line, width / 2, width / 2 + 0.45, 0, [0.3, 0.3, 0.29], lvl.road);
    }
    if (road.k === 'x' || road.k === 'r' || line.L < 25) continue;
    // Paint stops short of the ends, where the road meets another.
    const from = 7, to = line.L - 7;
    const edge = road.k === 'm' || road.k === 't';
    if (oneway) {
      for (let i = 1; i < lanes; i++) dashes(line, -paved / 2 + i * lw, 0.03, WHITE, lvl.paint, from, to);
      if (edge) {
        strip(line, paved / 2 - 0.09, paved / 2 + 0.09, 0.03, YELLOW, lvl.paint, from, to);      // median side
        strip(line, -paved / 2 - 0.09, -paved / 2 + 0.09, 0.03, WHITE, lvl.paint, from, to);
      }
    } else {
      if (lanes >= 2) {                             // double yellow down the middle
        strip(line, -0.24, -0.08, 0.03, YELLOW, lvl.paint, from, to);
        strip(line, 0.08, 0.24, 0.03, YELLOW, lvl.paint, from, to);
      }
      for (let i = 1; i < lanes / 2; i++) {
        dashes(line, i * lw, 0.03, WHITE, lvl.paint, from, to);
        dashes(line, -i * lw, 0.03, WHITE, lvl.paint, from, to);
      }
      if (edge) for (const s of [-1, 1]) strip(line, s * paved / 2 - 0.09, s * paved / 2 + 0.09, 0.03, WHITE, lvl.paint, from, to);
    }
  }
  levels.forEach((lvl, i) => {
    if (lvl.road.pos.length) group.add(mesh(lvl.road, 0.5 + i * 0.06));
    if (lvl.paint.pos.length) group.add(mesh(lvl.paint, 0.52 + i * 0.06));
  });
  return group;
}
