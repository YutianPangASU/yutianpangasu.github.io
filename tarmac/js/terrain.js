// Streaming terrain: a quadtree of web-mercator tiles, each draped over elevation data.
// Tiles refine around the camera and always stay sharp over the airfield itself.
import * as THREE from 'three';
import { tileX, tileY, tileLon, tileLat, EARTH_R, DEG, clamp } from './geo.js';

const ROOT_Z = 2;              // the whole Earth: sixteen tiles
const EAGER_Z = 8;             // down to here, tiles are requested without waiting for their parents
const GLOBE_FROM = 80000, GLOBE_FULL = 250000;   // camera distance over which the flat map curves into a globe
const DEM_MAX_Z = 14;          // finest elevation, used from this tile zoom on (a slow line gets one level less)
const SPLIT_K = 2.4;           // split a tile when the camera is closer than K tile widths
const MAX_INFLIGHT = 10;
const MAX_INFLIGHT_SLOW = 8;
const AIRFIELD_RADIUS = 3500;  // metres kept at AIRFIELD_Z or better
const AIRFIELD_Z = 15;

const demKey = (z, x, y) => z * 268435456 + x * 16384 + y;

export class Terrain {
  constructor({ scene, proj, baseElev, imagery, demUrl, maxAnisotropy, demMaxZ }) {
    this.proj = proj;
    this.demMaxZ = demMaxZ || DEM_MAX_Z;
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
    this.limit = Infinity;        // lowered by the page while something more urgent is downloading
    this.othersWhileField = Infinity;   // other tiles allowed in flight while the airfield's are coming
    this.lastTileAt = 0;          // when a tile last arrived: no progress for long means a map server is down
    this.reach = Infinity;        // metres beyond which haze hides the ground (set by the page)
    this.inflightFirst = 0;       // tiles on the way to a sharp airfield: being fetched,
    this.queuedFirst = 1;         // and still waiting (unknown until the first frame: assume some)
    this.detail = 1;              // above 1: finer photographs further out (raised by the page once all else is in)
    this.frame = 0;
    this.pending = 0;
    this.indexCache = new Map();
    this.frustum = new THREE.Frustum();
    this.pm = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.cam = new THREE.Vector3();
    this.canvas = new OffscreenCanvas(256, 256);
    this.ctx2d = this.canvas.getContext('2d', { willReadFrequently: true });

    // Close to the airport the world is drawn flat. As the camera pulls away every tile is bent
    // onto the sphere in the vertex shader, so the same map closes up into the Earth.
    this.sin0 = Math.sin(proj.lat0 * DEG);
    this.cos0 = Math.cos(proj.lat0 * DEG);
    this.globeK = 0;
    this.uniforms = {
      uGlobe: { value: 0 },
      uGeo: { value: new THREE.Vector4(proj.lat0 * DEG, 1 / (EARTH_R * this.cos0), 1 / EARTH_R, EARTH_R) },
      uTrig: { value: new THREE.Vector2(this.sin0, this.cos0) },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.tmpG = new THREE.Vector3();
    this.buildGlobe(scene);

    this.roots = [];
    const n = 2 ** ROOT_Z;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) this.roots.push(this.makeNode(ROOT_Z, x, y));
  }

  // Where a point of the flat map lies once the map is wrapped onto the sphere.
  globePoint(x, y, z, out) {
    const dphi = -z / EARTH_R, dlam = x / (EARTH_R * this.cos0);
    const cp = Math.cos(this.proj.lat0 * DEG + dphi);
    const hl = 1 - Math.cos(dlam), hp = 1 - Math.cos(dphi);
    const u1 = -hp - this.cos0 * cp * hl;
    return out.set((EARTH_R + y) * cp * Math.sin(dlam), y * (1 + u1) + EARTH_R * u1,
      -(EARTH_R + y) * (Math.sin(dphi) + this.sin0 * cp * hl));
  }

  // Patch a tile material: bend onto the sphere, and light the globe by the real sun.
  bend(mat) {
    mat.customProgramCacheKey = () => 'tarmac-globe';
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uGlobe; uniform vec4 uGeo; uniform vec2 uTrig; uniform vec3 uSun; varying float vDay;`)
        .replace('#include <project_vertex>', `
vec4 wp = modelMatrix * vec4(transformed, 1.0);
float dphi = -wp.z * uGeo.z, dlam = wp.x * uGeo.y;
float cp = cos(uGeo.x + dphi);
float hl = sin(dlam * 0.5); hl = 2.0 * hl * hl;
float hp = sin(dphi * 0.5); hp = 2.0 * hp * hp;
float ge = cp * sin(dlam), gn = sin(dphi) + uTrig.x * cp * hl, gu = -hp - uTrig.y * cp * hl;
vec3 gp = vec3((uGeo.w + wp.y) * ge, wp.y * (1.0 + gu) + uGeo.w * gu, -(uGeo.w + wp.y) * gn);
vDay = smoothstep(-0.1, 0.22, dot(vec3(ge, 1.0 + gu, -gn), uSun));
wp.xyz = mix(wp.xyz, gp, uGlobe);
vec4 mvPosition = viewMatrix * wp;
gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlobe; varying float vDay;')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );',
          'vec4 diffuseColor = vec4( mix( diffuse, mix( vec3( 0.09, 0.11, 0.17 ), vec3( 1.0 ), vDay ), uGlobe ), opacity );');
    };
    return mat;
  }

  // What lies under and around the tiles once the map is a globe: a dark ocean so that a tile
  // still loading never shows the far side through it, ice beyond the last row of tiles, and a
  // thin blue rim of atmosphere.
  buildGlobe(scene) {
    const pole = new THREE.Vector3(0, this.sin0, -this.cos0);
    const u = { uGlobe: this.uniforms.uGlobe, uSun: this.uniforms.uSun, uPole: { value: pole } };
    const vert = `
varying vec3 vN; varying vec3 vV;
void main() {
  vN = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = vec3(dot(normalize(normalMatrix * vN), normalize(-mv.xyz)));   // how squarely the surface faces the eye
  gl_Position = projectionMatrix * mv;
}`;
    const centre = new THREE.Vector3(0, -EARTH_R, 0);
    const core = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R - 30000, 96, 48), new THREE.ShaderMaterial({
      uniforms: u, vertexShader: vert, fog: false, fragmentShader: `
uniform vec3 uSun; uniform vec3 uPole; varying vec3 vN;
void main() {
  float day = smoothstep(-0.1, 0.22, dot(vN, uSun));
  vec3 c = mix(vec3(0.02, 0.07, 0.14), vec3(0.86, 0.9, 0.94), smoothstep(0.990, 0.995, abs(dot(vN, uPole))));
  gl_FragColor = vec4(c * mix(0.12, 1.0, day), 1.0);
  #include <colorspace_fragment>
}` }));
    const air = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.028, 96, 48), new THREE.ShaderMaterial({
      uniforms: u, vertexShader: vert, fog: false, side: THREE.BackSide, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fragmentShader: `
uniform float uGlobe; uniform vec3 uSun; varying vec3 vN; varying vec3 vV;
void main() {
  float rim = pow(smoothstep(0.0, 0.235, abs(vV.x)), 2.2);
  float lit = smoothstep(-0.25, 0.3, dot(vN, uSun));
  gl_FragColor = vec4(vec3(0.3, 0.56, 1.0) * rim * (0.08 + 0.92 * lit) * uGlobe, 1.0);
  #include <colorspace_fragment>
}` }));
    air.renderOrder = 6;
    this.globe = new THREE.Group();
    this.globe.name = 'globe';
    for (const m of [core, air]) { m.position.copy(centre); m.frustumCulled = false; this.globe.add(m); }
    this.globe.visible = false;
    scene.add(this.globe);
  }

  setSun(dir) { this.uniforms.uSun.value.copy(dir); }

  makeNode(z, x, y) {
    const p = this.proj;
    // Tiles on the other side of the date line are laid out on the nearer side of the airport.
    let lonW = tileLon(x, z), lonE = tileLon(x + 1, z);
    const mid = (lonW + lonE) / 2 - p.lon0;
    const wrap = mid > 180 ? -360 : mid < -180 ? 360 : 0;
    lonW += wrap; lonE += wrap;
    const x0 = p.x(lonW), x1 = p.x(lonE);
    const z0 = p.z(tileLat(y, z)), z1 = p.z(tileLat(y + 1, z));
    const node = {
      z, x, y, lonW, lonE, wrap, g: new THREE.Vector3(),
      cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2,
      size: Math.max(x1 - x0, z1 - z0),
      state: 'new', mesh: null, children: null, seen: 0, retryAt: 0, noSplit: false, elev: this.baseElev,
    };
    node.elev = this.heightAt(node.cx, node.cz);
    this.globePoint(node.cx, node.elev, node.cz, node.g);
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
    for (let zz = this.demMaxZ; zz >= ROOT_Z; zz--) {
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
    const z = this.demMaxZ;
    const x0 = Math.floor(tileX(p.lon(-radius), z)), x1 = Math.floor(tileX(p.lon(radius), z));
    const y0 = Math.floor(tileY(p.lat(-radius), z)), y1 = Math.floor(tileY(p.lat(radius), z));
    const jobs = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push(this.loadDem(z, x, y));
    await Promise.all(jobs);
  }

  // The same for one rectangle, one file after another; lower: levels coarser than the finest.
  async demArea(x0, z0, x1, z1, lower = 0) {
    const p = this.proj, z = this.demMaxZ - lower;
    for (let y = Math.floor(tileY(p.lat(z0), z)), y1 = Math.floor(tileY(p.lat(z1), z)); y <= y1; y++) {
      for (let x = Math.floor(tileX(p.lon(x0), z)), x2 = Math.floor(tileX(p.lon(x1), z)); x <= x2; x++) await this.loadDem(z, x, y);
    }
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
        const h = dem ? Terrain.sample(dem, (tileX(lon - node.wrap, dz) - dx) * 256 - 0.5, fy) : this.baseElev;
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
    const mat = this.bend(new THREE.MeshBasicMaterial({ map: tex, color: this.tint, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(node.cx, 0, node.cz);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.visible = false;
    mesh.userData.bitmap = bitmap;
    mesh.userData.ownsTexture = !share;
    node.elev = pos[(Math.floor(n / 2) * w + Math.floor(n / 2)) * 3 + 1];
    this.globePoint(node.cx, node.elev, node.cz, node.g);
    return mesh;
  }

  async load(node) {
    node.state = 'loading';
    const slow = this.imagery.slow(node.z), first = node.first;
    this.inflight++;
    if (first) this.inflightFirst++;
    if (slow) this.inflightSlow++;
    // A tile's mesh is at most 32 cells across and an elevation tile is 256, so a distant tile
    // takes its heights from the elevation tile three levels up, which it shares with 63 others.
    // Close up (z14 and beyond) the finest elevation is used, as objects on the ground are.
    const dz = node.z >= DEM_MAX_Z ? this.demMaxZ : Math.max(ROOT_Z, node.z - 3), sh = node.z - dz;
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
      this.lastTileAt = performance.now();
    } catch {
      if (node.state === 'loading') { node.state = 'new'; node.retryAt = performance.now() + 4000; }
    } finally {
      this.inflight--;
      if (slow) this.inflightSlow--;
      if (first) this.inflightFirst--;
    }
  }

  request(node, now) {
    if (node.state !== 'new' || node.queued || now < node.retryAt) return;
    node.queued = true;
    this.queue.push(node);
  }

  dist(node) {
    const c = this.cam;
    if (this.globeK > 0.5) return Math.max(c.distanceTo(node.g) - node.size * 0.5, 0);
    const dx = Math.max(Math.abs(c.x - node.cx) - node.hx, 0);
    const dz = Math.max(Math.abs(c.z - node.cz) - node.hz, 0);
    return Math.hypot(dx, dz, c.y - node.elev);
  }

  // The airfield itself: always sharp, and fetched ahead of everything else.
  overField(node) {
    return this.camToField < 90000 &&
      Math.abs(node.cx) - node.hx < AIRFIELD_RADIUS && Math.abs(node.cz) - node.hz < AIRFIELD_RADIUS;
  }

  wantSplit(node) {
    const d = this.dist(node);
    // Ground the haze hides gets no finer picture. (Seen as a globe there is no haze to speak of.)
    if (d < node.size * SPLIT_K * this.detail && (d < this.reach || this.globeK > 0.5)) {
      if (d < node.size * 0.8) return true;
      if (this.globeK > 0.5) this.sphere.center.copy(node.g); else this.sphere.center.set(node.cx, node.elev, node.cz);
      this.sphere.radius = node.size * 0.75 + 300;
      if (this.frustum.intersectsSphere(this.sphere)) return true;
    }
    return node.z < AIRFIELD_Z && this.overField(node);
  }

  split(node) {
    if (node.children) return;
    const z = node.z + 1, x = node.x * 2, y = node.y * 2;
    node.children = [this.makeNode(z, x, y), this.makeNode(z, x + 1, y),
      this.makeNode(z, x, y + 1), this.makeNode(z, x + 1, y + 1)];
    for (const c of node.children) c.parent = node;
  }

  // The coarse levels between the whole Earth and the airport are fetched side by side, so the
  // deeper tree costs no extra waiting when the page opens.
  // Tiles whose children are requested without waiting for the tile itself: the coarse levels,
  // and every level over the airfield, so the place the visitor came to see sharpens first.
  eager(node) {
    return node.z < EAGER_Z || (node.z < AIRFIELD_Z && this.overField(node));
  }

  warm(node, now) {
    node.seen = now;
    this.request(node, now);
    if (!this.eager(node) || node.noSplit || !this.wantSplit(node)) return;
    this.split(node);
    for (const c of node.children) this.warm(c, now);
  }

  select(node, now, out) {
    node.seen = now;
    this.request(node, now);
    if (node.z < this.imagery.maxZ && !node.noSplit && this.wantSplit(node)) {
      this.split(node);
      const eager = this.eager(node);
      let ready = true;
      for (const c of node.children) {
        c.seen = now;
        if (node.state === 'ready' || eager) this.request(c, now);
        if (c.state !== 'ready') ready = false;
      }
      if (ready) {
        for (const c of node.children) this.select(c, now, out);
        return;
      }
      if (eager) for (const c of node.children) this.warm(c, now);   // ready ones too: their children are wanted as well
    }
    if (node.state === 'ready') out.add(node.mesh);
  }

  pump(now) {
    const max = Math.min(MAX_INFLIGHT, this.limit);
    if (!this.queue.length) this.queuedFirst = 0;
    if (!this.queue.length || this.inflight >= max) return;
    // Drop requests nobody wants any more, then load nearest first.
    this.queue = this.queue.filter(n => {
      if (now - n.seen > 1500 || n.state !== 'new') { n.queued = false; return false; }
      // First the tiles that lead down to the airfield, coarse to fine. A tile is drawn only once
      // its three siblings are in too, so they count as part of that path.
      n.first = n.z <= AIRFIELD_Z && (this.overField(n) || !!(n.parent && this.overField(n.parent)));
      n.prio = this.dist(n) / n.size - (n.first ? 1000 : 0);
      return true;
    });
    this.queue.sort((a, b) => b.prio - a.prio);
    // While the airfield's own tiles are still coming, the others may be held to a few at a time,
    // so on a slow line they do not take the line from the tiles everyone is looking at.
    const fieldBusy = this.othersWhileField < Infinity && (this.inflightFirst > 0 || this.queue.some(n => n.first));
    for (let i = this.queue.length - 1; i >= 0 && this.inflight < max; i--) {
      const n = this.queue[i];
      if (this.imagery.slow(n.z) && this.inflightSlow >= MAX_INFLIGHT_SLOW) continue;
      if (fieldBusy && !n.first && this.inflight - this.inflightFirst >= this.othersWhileField) continue;
      this.queue.splice(i, 1);
      n.queued = false;
      this.load(n);
    }
    this.queuedFirst = this.queue.reduce((k, n) => k + (n.first ? 1 : 0), 0);
  }

  // True while the picture of the airfield itself is still coming in.
  get fieldLoading() { return this.inflightFirst + this.queuedFirst > 0; }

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
    const gk = clamp((this.cam.length() - GLOBE_FROM) / (GLOBE_FULL - GLOBE_FROM), 0, 1);
    this.globeK = this.uniforms.uGlobe.value = gk * gk * (3 - 2 * gk);
    this.globe.visible = this.globeK > 0;
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const next = new Set();
    for (const r of this.roots) this.select(r, now, next);
    for (const m of this.visible) if (!next.has(m)) m.visible = false;
    const cull = this.globeK === 0;           // a bent tile is no longer where its bounding sphere says
    for (const m of next) { m.visible = true; m.frustumCulled = cull; }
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
