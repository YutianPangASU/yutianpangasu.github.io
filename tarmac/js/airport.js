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

function flatMesh(pos, color, order) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, opacity: 1,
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

export function buildAirport(osm, terrain) {
  const group = new THREE.Group();
  group.name = 'airport';
  const buildings = buildBuildings(osm.buildings.filter(b => b.k !== 'tower'), terrain);
  const towerMesh = buildBuildings(osm.buildings.filter(b => b.k === 'tower'), terrain);
  towerMesh.name = 'tower';
  const overlay = buildOverlay(osm, terrain);
  const lights = buildLights(osm, terrain);
  group.add(buildings, towerMesh, overlay, lights);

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
    group, buildings, towerMesh, overlay, lights, tower,
    // night: 0 by day, 1 in full darkness. ground: colour multiplier for unlit surfaces.
    setLighting(night, ground) {
      for (const p of lights.children) {
        p.visible = night > 0.02;
        p.material.opacity = night;
      }
      for (const m of overlay.children) m.material.color.copy(m.userData.baseColor).multiply(ground);
    },
  };
}
