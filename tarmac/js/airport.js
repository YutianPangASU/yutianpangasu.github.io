// Airport scenery from OpenStreetMap: extruded buildings, a pavement overlay, and night lighting.
import * as THREE from 'three';

const KIND_COLOR = {
  terminal: [0.80, 0.82, 0.84], hangar: [0.70, 0.72, 0.75], tower: [0.84, 0.84, 0.80],
  bridge: [0.62, 0.65, 0.70], large: [0.74, 0.72, 0.69], house: [0.76, 0.71, 0.65], other: [0.75, 0.73, 0.70],
};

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

function buildBuildings(list, terrain) {
  const pos = [], nor = [], col = [];
  const v2 = [];
  list.forEach((b, bi) => {
    let ring = b.p;
    if (ring.length < 3) return;
    if (signedArea(ring) < 0) ring = ring.slice().reverse();
    let lo = Infinity, hi = -Infinity;
    for (const p of ring) {
      const h = terrain.heightAt(p[0], p[1]);
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
    const top = hi + b.h, bottom = lo - 3;
    const base = KIND_COLOR[b.k] || KIND_COLOR.other;
    const j = 0.9 + rand(bi) * 0.16;
    const wr = base[0] * j, wg = base[1] * j, wb = base[2] * j;
    // Walls
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const nx = dz / len, nz = -dx / len;
      pos.push(p[0], bottom, p[1], p[0], top, p[1], q[0], top, q[1],
        p[0], bottom, p[1], q[0], top, q[1], q[0], bottom, q[1]);
      for (let k = 0; k < 6; k++) { nor.push(nx, 0, nz); col.push(wr, wg, wb); }
    }
    // Roof
    v2.length = 0;
    for (const p of ring) v2.push(new THREE.Vector2(p[0], p[1]));
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(v2, []); } catch { faces = []; }
    const rr = wr * 0.86, rg = wg * 0.86, rb = wb * 0.88;
    for (const f of faces) {
      let a = ring[f[0]], bb = ring[f[1]], c = ring[f[2]];
      const up = (bb[1] - a[1]) * (c[0] - a[0]) - (bb[0] - a[0]) * (c[1] - a[1]);
      if (up < 0) { const t = bb; bb = c; c = t; }
      pos.push(a[0], top, a[1], bb[0], top, bb[1], c[0], top, c[1]);
      for (let k = 0; k < 3; k++) { nor.push(0, 1, 0); col.push(rr, rg, rb); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'buildings';
  mesh.renderOrder = 2;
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
    const n = b.k === 'terminal' ? 12 : (b.k === 'large' || b.k === 'hangar') ? 3 : 1;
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
  group.add(pointCloud(pos, col, 3.2), pointCloud(cpos, ccol, 2.2));
  return group;
}

export function buildAirport(osm, terrain, faa) {
  const group = new THREE.Group();
  group.name = 'airport';
  const buildings = buildBuildings(osm.buildings.filter(b => b.k !== 'tower'), terrain);
  const towerMesh = buildBuildings(osm.buildings.filter(b => b.k === 'tower'), terrain);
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
      for (const m of overlay.children) m.material.color.copy(m.userData.baseColor).multiply(ground);
      for (const m of markings.children) m.material.color.copy(m.userData.baseColor).multiply(ground);
    },
  };
}
