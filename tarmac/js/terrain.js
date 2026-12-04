// Streaming terrain: a quadtree of web-mercator tiles, each draped over elevation data.
// Tiles refine around the camera and always stay sharp over the airfield itself.
import * as THREE from 'three';
import { tileX, tileY, tileLon, tileLat } from './geo.js';

const ROOT_Z = 7;
const DEM_MAX_Z = 14;
const SPLIT_K = 2.4;           // split a tile when the camera is closer than K tile widths
const MAX_INFLIGHT = 10;
const MAX_INFLIGHT_SLOW = 8;
const AIRFIELD_RADIUS = 3500;  // metres kept at AIRFIELD_Z or better
const AIRFIELD_Z = 15;

const demKey = (z, x, y) => z * 268435456 + x * 16384 + y;

export class Terrain {
  constructor({ scene, proj, baseElev, imagery, demUrl, maxAnisotropy }) {
    this.proj = proj;
    this.baseElev = baseElev;
    this.imagery = imagery;       // { maxZ, slow(z), load(z,x,y) -> bitmap, or null where there is no tile }
    this.demUrl = demUrl;
    this.aniso = maxAnisotropy || 1;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    scene.add(this.group);
    this.tint = new THREE.Color(1, 1, 1);
    this.dem = new Map();
    this.meshes = new Set();
    this.visible = new Set();
    this.queue = [];
    this.inflight = 0;
    this.inflightSlow = 0;
    this.frame = 0;
    this.pending = 0;
    this.indexCache = new Map();
    this.frustum = new THREE.Frustum();
    this.pm = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.cam = new THREE.Vector3();
    this.canvas = new OffscreenCanvas(256, 256);
    this.ctx2d = this.canvas.getContext('2d', { willReadFrequently: true });

    const rx = Math.floor(tileX(proj.lon0, ROOT_Z));
    const ry = Math.floor(tileY(proj.lat0, ROOT_Z));
    this.roots = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) this.roots.push(this.makeNode(ROOT_Z, rx + dx, ry + dy));
    }
  }

  makeNode(z, x, y) {
    const p = this.proj;
    const lonW = tileLon(x, z), lonE = tileLon(x + 1, z);
    const x0 = p.x(lonW), x1 = p.x(lonE);
    const z0 = p.z(tileLat(y, z)), z1 = p.z(tileLat(y + 1, z));
    const node = {
      z, x, y, lonW, lonE,
      cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2,
      size: Math.max(x1 - x0, z1 - z0),
      state: 'new', mesh: null, children: null, seen: 0, retryAt: 0, noSplit: false, elev: this.baseElev,
    };
    node.elev = this.heightAt(node.cx, node.cz);
    return node;
  }

  // ---------------------------------------------------------- elevation

  loadDem(z, x, y) {
    const key = demKey(z, x, y);
    let e = this.dem.get(key);
    if (e) return e.promise;
    e = { data: null, promise: null };
    e.promise = (async () => {
      try {
        const r = await fetch(this.demUrl(z, x, y));
        if (!r.ok) return null;
        const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        this.ctx2d.drawImage(bmp, 0, 0, 256, 256);
        bmp.close();
        const px = this.ctx2d.getImageData(0, 0, 256, 256).data;
        const out = new Float32Array(65536);
        for (let i = 0, j = 0; i < 65536; i++, j += 4) {
          // Terrarium encoding. Sea floor is flattened so water reads as a level surface.
          out[i] = Math.max(-2, px[j] * 256 + px[j + 1] + px[j + 2] / 256 - 32768);
        }
        e.data = out;
        return out;
      } catch {
        this.dem.delete(key);
        return null;
      }
    })();
    this.dem.set(key, e);
    return e.promise;
  }

  static sample(data, fx, fy) {
    fx = Math.min(255, Math.max(0, fx));
    fy = Math.min(255, Math.max(0, fy));
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const a = data[y0 * 256 + x0], b = data[y0 * 256 + x1];
    const c = data[y1 * 256 + x0], d = data[y1 * 256 + x1];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  }

  // Ground elevation (metres) at a local position, from the finest elevation tile in memory.
  heightAt(x, z) {
    const lat = this.proj.lat(z), lon = this.proj.lon(x);
    for (let zz = DEM_MAX_Z; zz >= ROOT_Z; zz--) {
      const fx = tileX(lon, zz), fy = tileY(lat, zz);
      const tx = Math.floor(fx), ty = Math.floor(fy);
      const e = this.dem.get(demKey(zz, tx, ty));
      if (e && e.data) return Terrain.sample(e.data, (fx - tx) * 256 - 0.5, (fy - ty) * 256 - 0.5);
    }
    return this.baseElev;
  }

  // Fetch the finest elevation tiles around the airfield so objects can be placed on the ground.
  async preloadDem(radius) {
    const p = this.proj;
    const x0 = Math.floor(tileX(p.lon(-radius), DEM_MAX_Z)), x1 = Math.floor(tileX(p.lon(radius), DEM_MAX_Z));
    const y0 = Math.floor(tileY(p.lat(-radius), DEM_MAX_Z)), y1 = Math.floor(tileY(p.lat(radius), DEM_MAX_Z));
    const jobs = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push(this.loadDem(DEM_MAX_Z, x, y));
    await Promise.all(jobs);
  }

  // ---------------------------------------------------------- tiles

  indexFor(n) {
    let idx = this.indexCache.get(n);
    if (idx) return idx;
    const w = n + 1, out = [];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = j * w + i, b = a + w, c = a + 1, d = b + 1;
        out.push(a, b, c, c, b, d);
      }
    }
    // Skirts hide the cracks between neighbouring tiles of different detail.
    const base = w * w;
    const edge = [
      k => k,                  // north
      k => n * w + k,          // south
      k => k * w,              // west
      k => k * w + n,          // east
    ];
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k < n; k++) {
        const a = edge[s](k), b = edge[s](k + 1);
        const sa = base + s * w + k, sb = sa + 1;
        out.push(a, sa, b, b, sa, sb);
      }
    }
    idx = new THREE.BufferAttribute(new Uint16Array(out), 1);
    this.indexCache.set(n, idx);
    return idx;
  }

  buildMesh(node, bitmap, dem, dz, dx, dy, share) {
    const n = node.z <= 13 ? 32 : 16;
    const w = n + 1;
    const count = w * w + 4 * w;
    const pos = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const p = this.proj;
    const skirt = node.size * 0.04 + 4;
    const u0 = share ? share.u0 : 0, v0 = share ? share.v0 : 0, us = share ? share.us : 1;
    for (let j = 0; j <= n; j++) {
      const lat = tileLat(node.y + j / n, node.z);
      const zl = p.z(lat) - node.cz;
      const fy = (tileY(lat, dz) - dy) * 256 - 0.5;
      for (let i = 0; i <= n; i++) {
        const lon = node.lonW + (node.lonE - node.lonW) * (i / n);
        const h = dem ? Terrain.sample(dem, (tileX(lon, dz) - dx) * 256 - 0.5, fy) : this.baseElev;
        const k = j * w + i;
        pos[k * 3] = p.x(lon) - node.cx;
        pos[k * 3 + 1] = h;
        pos[k * 3 + 2] = zl;
        uv[k * 2] = u0 + (i / n) * us;
        uv[k * 2 + 1] = v0 + (j / n) * us;
      }
    }
    const edge = [k => k, k => n * w + k, k => k * w, k => k * w + n];
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k <= n; k++) {
        const src = edge[s](k), dst = w * w + s * w + k;
        pos[dst * 3] = pos[src * 3];
        pos[dst * 3 + 1] = pos[src * 3 + 1] - skirt;
        pos[dst * 3 + 2] = pos[src * 3 + 2];
        uv[dst * 2] = uv[src * 2];
        uv[dst * 2 + 1] = uv[src * 2 + 1];
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geom.setIndex(this.indexFor(n));
    geom.computeBoundingSphere();

    let tex;
    if (share) tex = share.tex;
    else {
      tex = new THREE.Texture(bitmap);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = this.aniso;
      tex.needsUpdate = true;
    }
    node.share = { tex, u0, v0, us };
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: this.tint, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(node.cx, 0, node.cz);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.visible = false;
    mesh.userData.bitmap = bitmap;
    mesh.userData.ownsTexture = !share;
    node.elev = pos[(Math.floor(n / 2) * w + Math.floor(n / 2)) * 3 + 1];
    return mesh;
  }

  async load(node) {
    node.state = 'loading';
    const slow = this.imagery.slow(node.z);
    this.inflight++;
    if (slow) this.inflightSlow++;
    const dz = Math.min(node.z, DEM_MAX_Z), sh = node.z - dz;
    const dx = node.x >> sh, dy = node.y >> sh;
    try {
      const [bitmap, dem] = await Promise.all([
        this.imagery.load(node.z, node.x, node.y),
        this.loadDem(dz, dx, dy),
      ]);
      let share = null;
      if (!bitmap) {
        const ps = node.parent && node.parent.share;
        if (!ps) throw new Error('parent not ready');
        const half = ps.us / 2;
        share = { tex: ps.tex, us: half, u0: ps.u0 + (node.x & 1) * half, v0: ps.v0 + (node.y & 1) * half };
      }
      if (node.state !== 'loading') { bitmap?.close(); return; }   // evicted while loading
      node.mesh = this.buildMesh(node, bitmap, dem, dz, dx, dy, share);
      this.group.add(node.mesh);
      this.meshes.add(node.mesh);
      node.state = 'ready';
    } catch {
      if (node.state === 'loading') { node.state = 'new'; node.retryAt = performance.now() + 4000; }
    } finally {
      this.inflight--;
      if (slow) this.inflightSlow--;
    }
  }

  request(node, now) {
    if (node.state !== 'new' || node.queued || now < node.retryAt) return;
    node.queued = true;
    this.queue.push(node);
  }

  dist(node) {
    const c = this.cam;
    const dx = Math.max(Math.abs(c.x - node.cx) - node.hx, 0);
    const dz = Math.max(Math.abs(c.z - node.cz) - node.hz, 0);
    return Math.hypot(dx, dz, c.y - node.elev);
  }

  wantSplit(node) {
    const d = this.dist(node);
    if (d < node.size * SPLIT_K) {
      if (d < node.size * 0.8) return true;
      this.sphere.center.set(node.cx, node.elev, node.cz);
      this.sphere.radius = node.size * 0.75 + 300;
      if (this.frustum.intersectsSphere(this.sphere)) return true;
    }
    return node.z < AIRFIELD_Z && this.camToField < 90000 &&
      Math.abs(node.cx) - node.hx < AIRFIELD_RADIUS && Math.abs(node.cz) - node.hz < AIRFIELD_RADIUS;
  }

  select(node, now, out) {
    node.seen = now;
    this.request(node, now);
    if (node.z < this.imagery.maxZ && !node.noSplit && this.wantSplit(node)) {
      if (!node.children) {
        const z = node.z + 1, x = node.x * 2, y = node.y * 2;
        node.children = [this.makeNode(z, x, y), this.makeNode(z, x + 1, y),
          this.makeNode(z, x, y + 1), this.makeNode(z, x + 1, y + 1)];
        for (const c of node.children) c.parent = node;
      }
      let ready = true;
      for (const c of node.children) {
        c.seen = now;
        if (node.state === 'ready') this.request(c, now);
        if (c.state !== 'ready') ready = false;
      }
      if (ready) {
        for (const c of node.children) this.select(c, now, out);
        return;
      }
    }
    if (node.state === 'ready') out.add(node.mesh);
  }

  pump(now) {
    if (!this.queue.length || this.inflight >= MAX_INFLIGHT) return;
    // Drop requests nobody wants any more, then load nearest first.
    this.queue = this.queue.filter(n => {
      if (now - n.seen > 1500 || n.state !== 'new') { n.queued = false; return false; }
      n.prio = this.dist(n) / n.size;
      return true;
    });
    this.queue.sort((a, b) => b.prio - a.prio);
    for (let i = this.queue.length - 1; i >= 0 && this.inflight < MAX_INFLIGHT; i--) {
      const n = this.queue[i];
      if (this.imagery.slow(n.z) && this.inflightSlow >= MAX_INFLIGHT_SLOW) continue;
      this.queue.splice(i, 1);
      n.queued = false;
      this.load(n);
    }
  }

  disposeNode(node) {
    if (node.children) { for (const c of node.children) this.disposeNode(c); node.children = null; }
    if (node.mesh) {
      this.group.remove(node.mesh);
      this.meshes.delete(node.mesh);
      this.visible.delete(node.mesh);
      node.mesh.geometry.dispose();
      if (node.mesh.userData.ownsTexture) node.mesh.material.map.dispose();
      node.mesh.material.dispose();
      node.mesh.userData.bitmap?.close();
      node.mesh = null;
      node.share = null;
    }
    node.state = 'new';   // an in-flight load notices this and discards its result
  }

  evict(node, now) {
    if (!node.children) return;
    let stale = true;
    for (const c of node.children) {
      this.evict(c, now);
      if (now - c.seen < 20000 || c.children) stale = false;
    }
    if (stale) { for (const c of node.children) this.disposeNode(c); node.children = null; }
  }

  update(camera) {
    const now = performance.now();
    this.frame++;
    this.cam.copy(camera.position);
    this.camToField = Math.hypot(this.cam.x, this.cam.z);
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const next = new Set();
    for (const r of this.roots) this.select(r, now, next);
    for (const m of this.visible) if (!next.has(m)) m.visible = false;
    for (const m of next) m.visible = true;
    this.visible = next;
    this.pump(now);
    this.pending = this.queue.length + this.inflight;
    if (this.frame % 180 === 0) for (const r of this.roots) this.evict(r, now);
  }

  setTint(color) {
    this.tint.copy(color);
    for (const m of this.meshes) m.material.color.copy(color);
  }
}
