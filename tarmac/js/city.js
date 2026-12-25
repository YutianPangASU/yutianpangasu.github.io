// The city around the airport: every building and tree within 12 km that the airport's own extract
// does not hold, in squares made by tools/overture.py. A square is drawn as a handful of meshes:
// small buildings are copies of one box or one gabled house, large ones have their real outline,
// trees are copies of a few shapes. Squares far from the camera use plainer trees, and beyond the
// distance where a house is a pixel or two they leave the small things to the aerial photograph.
import * as THREE from 'three';
import { Shell, facadeMaterial, addBuilding, townLights, SINK } from './airport.js';
import { colours } from './roofs.js';
import { plant, treeMaterial } from './trees.js';

const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const EAVE = 0.78;                           // where a gabled house's walls end, as a share of its height with the sunk part
const SMALL = 22000, LARGE = 45000;          // drawn up to this far from the camera, metres
const CLOSE = 900, MIDDLE = 3500;            // trees in full, and in the middle detail

// Unit shapes: one across, one tall. `part` tells the shader what a face is (0 wall along x, 1 wall
// along z, 2 flat roof, 3 slope, 4 gable) and where the walls end.
function unit(gabled) {
  const pos = [], nor = [], part = [], e = gabled ? EAVE : 1, h = 0.5;
  const face = (pts, n, k) => {
    const [a, b, c] = pts.map(p => new THREE.Vector3(...p)), N = new THREE.Vector3(...n).normalize();
    const flip = b.clone().sub(a).cross(c.clone().sub(a)).dot(N) < 0;
    for (let i = 1; i < pts.length - 1; i++) {
      for (const p of flip ? [pts[0], pts[i + 1], pts[i]] : [pts[0], pts[i], pts[i + 1]]) { pos.push(...p); nor.push(N.x, N.y, N.z); part.push(k, e); }
    }
  };
  for (const s of [-1, 1]) {
    face([[-h, 0, s * h], [h, 0, s * h], [h, e, s * h], [-h, e, s * h]], [0, 0, s], 0);
    face([[s * h, 0, -h], [s * h, 0, h], [s * h, e, h], [s * h, e, -h]], [s, 0, 0], 1);
    if (gabled) {
      face([[-h, e, s * h], [h, e, s * h], [h, 1, 0], [-h, 1, 0]], [0, h, s * (1 - e)], 3);
      face([[s * h, e, -h], [s * h, e, h], [s * h, 1, 0]], [s, 0, 0], 4);
    }
  }
  if (!gabled) face([[-h, 1, -h], [h, 1, -h], [h, 1, h], [-h, 1, h]], [0, 1, 0], 2);
  return { position: new THREE.Float32BufferAttribute(pos, 3), normal: new THREE.Float32BufferAttribute(nor, 3), part: new THREE.Float32BufferAttribute(part, 2) };
}

// The file of one square: see write_city() in tools/overture.py.
function decode(buf, size) {
  const [magic, nr, np, npts, nt] = new Uint32Array(buf, 0, 5);
  if (magic !== 0x31434d54) throw new Error('not a city square');
  let at = 20;
  const take = (T, n) => { const a = new T(buf, at, n); at += n * T.BYTES_PER_ELEMENT; return a; };
  const steps = n => { const d = take(Uint16Array, n), out = new Float32Array(n); for (let i = 0, s = 0; i < n; i++) { s += d[i]; out[i] = s / 10 - size / 2; } return out; };
  const metres = n => Float32Array.from(take(Int16Array, n), v => v / 10);
  return {
    x: steps(nr), z: metres(nr), ph: take(Uint16Array, np), px: metres(npts), pz: metres(npts), tx: steps(nt), tz: metres(nt),
    a: take(Uint8Array, nr), b: take(Uint8Array, nr), ang: take(Uint8Array, nr), h: take(Uint8Array, nr), look: take(Uint8Array, nr),
    pn: take(Uint8Array, np), pl: take(Uint8Array, np), th: take(Uint8Array, nt), tw: take(Uint8Array, nt),
  };
}

export class City {
  // share: the part of the trees to plant; radius: squares further out than this are left out.
  constructor({ index, fetchTile, terrain, share = 1, radius = Infinity }) {
    this.size = index.size; this.fetchTile = fetchTile; this.terrain = terrain; this.share = share; this.conifers = index.conifers;
    this.group = new THREE.Group();
    this.group.name = 'city';
    this.tiles = index.tiles.map(([i, j, buildings, trees]) => ({ i, j, x: (i + 0.5) * index.size, z: (j + 0.5) * index.size, y: 0, buildings, trees, meshes: null }))
      .filter(t => Math.hypot(t.x, t.z) < radius);
    this.houses = facadeMaterial(true);
    this.blocks = facadeMaterial(false);
    this.leaves = treeMaterial();
    this.shapes = [unit(false), unit(true)];
    // How much of the above distances this machine keeps smooth.
    this.night = 0; this.lamps = null;
    this.quality = 1; this.best = 1.3; this.tunedAt = 0; this.bestAt = 0; this.at = 0;
  }

  setLighting(night) {
    this.houses.userData.night.value = this.blocks.userData.night.value = this.night = night;
    if (this.lamps) this.lamps.opacity = night;
    this.at = 0;
  }

  async load(tile, pause) {
    const d = decode(await this.fetchTile(tile), this.size), T = this.terrain, half = this.size / 2;
    const rest = async () => { const w = pause(); if (w) await w; };
    await T.demArea(tile.x - half, tile.z - half, tile.x + half, tile.z + half, Math.hypot(tile.x, tile.z) < 7500 ? 0 : 1);
    await rest();
    tile.y = T.heightAt(tile.x, tile.z);
    const out = { small: [], large: [], trees: [], lights: [] }, glow = [], tint = [];
    const lamp = (x, y, z, w) => { glow.push(x, y, z); tint.push(w, 0.78 * w, 0.5 * w); };

    const kinds = [[], []];
    for (let i = 0; i < d.x.length; i++) kinds[d.look[i] & 1].push(i);
    for (const [k, list] of kinds.entries()) {
      if (!list.length) continue;
      const n = list.length, wall = new Uint8Array(n * 4), roof = new Uint8Array(n * 4), g = new THREE.BufferGeometry();
      const mesh = new THREE.InstancedMesh(g, this.houses, n), M = mesh.instanceMatrix.array;
      for (let q = 0; q < n; q++) {
        if (q % 200 === 0) await rest();
        const i = list[q], x = tile.x + d.x[i], z = tile.z + d.z[i], t = d.ang[i] / 256 * Math.PI, c = Math.cos(t), s = Math.sin(t);
        const a = d.a[i] / 4, b = d.b[i] / 4, house = d.look[i] & 2;
        M.set([c * a, 0, s * a, 0, 0, d.h[i] / 4 + SINK, 0, 0, -s * b, 0, c * b, 0, x, T.heightAt(x, z) - SINK, z, 1], q * 16);
        const own = colours(house ? 'house' : 'block', hash(x, z), hash(z, x + 0.7)), j = 255 * (0.92 + 0.14 * hash(x + 0.3, z));
        for (let m = 0; m < 3; m++) { wall[q * 4 + m] = Math.min(255, own.wall[m] * j); roof[q * 4 + m] = own.roof[m] * 255; }
        wall[q * 4 + 3] = house ? 1 : 0;                   // the facade code
        if (hash(x, z + 0.4) < 0.35) lamp(x + a * 0.55 * c - b * 0.55 * s, M[q * 16 + 13] + SINK + 2.6, z + a * 0.55 * s + b * 0.55 * c, 0.6 + 0.4 * hash(z, x));
      }
      for (const name in this.shapes[k]) g.setAttribute(name, this.shapes[k][name]);
      g.setAttribute('wallC', new THREE.InstancedBufferAttribute(wall, 4, true));
      g.setAttribute('roofC', new THREE.InstancedBufferAttribute(roof, 4, true));
      out.small.push(mesh);
    }

    if (d.ph.length) {
      const sh = new Shell(), away = () => false;
      for (let i = 0, p = 0; i < d.ph.length; i++) {
        if (i % 8 === 0) await rest();
        const ring = [];
        for (let e = p + d.pn[i]; p < e; p++) ring.push([tile.x + d.px[p], tile.z + d.pz[p]]);
        for (let e = 0; e < ring.length; e += 4) lamp(ring[e][0], T.heightAt(...ring[e]) + Math.min(d.ph[i] / 10, 6), ring[e][1], 0.8);
        const w = d.pl[i], area = Math.abs(ring.reduce((s, q, k) => { const r = ring[(k + 1) % ring.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
        addBuilding(sh, { p: ring, h: d.ph[i] / 10, k: w & 2 ? 'house' : area > 900 ? 'large' : 'other', rs: w & 1 ? undefined : 'flat' },
          (tile.i + 40) * 131 + (tile.j + 40) * 17 + i, T, away);
      }
      await rest();
      if (sh.pos.length) out.large.push(sh.mesh(this.blocks, true));
    }

    out.trees = await plant(d, tile, T, this.leaves, this.conifers, this.share, rest);

    if (glow.length) {
      const p = townLights(glow, tint, 2.2);
      if (this.lamps) { p.material.dispose(); p.material = this.lamps; } else { this.lamps = p.material; this.lamps.opacity = this.night; }
      p.matrixAutoUpdate = false;
      this.group.add(p);
      out.lights.push(p);
    }

    // Bounds are known, so three.js need not work them out from every copy.
    for (const m of [...out.small, ...out.trees]) m.boundingSphere = new THREE.Sphere(new THREE.Vector3(tile.x, tile.y, tile.z), half * 1.45 + 60);
    for (const m of [...out.small, ...out.large, ...out.trees]) {
      m.renderOrder = 2;
      m.castShadow = true;
      m.receiveShadow = !out.trees.includes(m);
      m.matrixAutoUpdate = false;
      m.visible = false;                                   // until update() has looked at it
      this.group.add(m);
    }
    tile.meshes = out;
    this.at = 0;
  }

  // Which squares show what, a few times a second. reach: how far the haze lets one see.
  update(now, camera, reach, frameMs, busy) {
    if (now - this.at < 200) return;
    this.at = now;
    // Give up distance when frames take long, win it back slowly once there is time to spare.
    if (now - this.tunedAt > 1500 && frameMs) {
      this.tunedAt = now;
      if (frameMs > 42 && this.quality > 0.14) { this.quality *= 0.85; this.best = this.quality; this.bestAt = now; }
      else if (frameMs < 24 && !busy) this.quality = Math.min(this.best, this.quality * 1.05);
      if (now - this.bestAt > 90000) this.best = 1.3;
    }
    const c = camera.position, q = this.quality, half = this.size / 2;
    for (const t of this.tiles) {
      if (!t.meshes) continue;
      const d = Math.hypot(Math.max(Math.abs(c.x - t.x) - half, 0), Math.max(Math.abs(c.z - t.z) - half, 0), Math.max(c.y - t.y, 0));
      for (const m of t.meshes.small) m.visible = d < Math.min(SMALL * q, reach);
      for (const m of t.meshes.large) m.visible = d < Math.min(LARGE * q, reach);
      for (const m of t.meshes.lights) m.visible = this.night > 0.02 && d < Math.min(LARGE * q, reach);
      for (const m of t.meshes.trees) { m.visible = d < Math.min(SMALL * q, reach); m.geometry = m.userData.shapes[d < CLOSE * q ? 0 : d < MIDDLE * q ? 1 : 2]; }
    }
  }
}
