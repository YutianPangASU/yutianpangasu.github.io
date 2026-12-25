// Shadows of buildings and trees from the real sun. One shadow map lies over the ground in view and
// is redrawn only when the view, the sun or the scenery changes, so a still picture costs nothing
// (after Living Boston, MIT, see lib/LICENSE-living-boston.txt). The ground is an unlit photograph,
// so its shadows are drawn by a sheet of their own, laid over photo, pavement and paint.
import * as THREE from 'three';

const SHEET_R = 5200, CELL = 65, MAX_R = 4200;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class SunShadows {
  constructor({ renderer, scene, sky, terrain, size = 4096 }) {
    this.renderer = renderer; this.sky = sky; this.terrain = terrain;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const l = sky.sun;
    l.castShadow = true;
    l.shadow.mapSize.set(size, size);
    this.size = size;
    this.key = ''; this.drawnAt = 0; this.stamp = 0;
    this.dir = new THREE.Vector3(); this.focus = new THREE.Vector3(); this.on = true;
    this.right = new THREE.Vector3(); this.up = new THREE.Vector3(); this.snapped = new THREE.Vector3();
    this.sheet = null; this.scene = scene;
  }

  // The scenery changed: lay the sheet (once the ground heights are in) and draw the map again.
  refresh() {
    this.stamp++;
    if (!this.sheet) this.lay(SHEET_R, () => null);
  }

  // Lay the sheet out to R metres from the airport, in place of a smaller one. pause: see loader.js.
  async lay(R, pause) {
    const n = Math.round(2 * R / CELL), w = n + 1, pos = new Float32Array(w * w * 3), idx = new Uint32Array(n * n * 6), nor = new Float32Array(w * w * 3);
    for (let j = 0, k = 0; j < w; j++) {
      const rest = pause();
      if (rest) await rest;
      for (let i = 0; i < w; i++, k += 3) {
        const x = -R + i * CELL, z = -R + j * CELL;
        pos[k] = x; pos[k + 1] = this.terrain.heightAt(x, z) + 0.15; pos[k + 2] = z; nor[k + 1] = 1;
      }
    }
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * w + i, b = a + w;
      idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.ShadowMaterial({ color: 0x05070c, opacity: 0, transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false });
    if (this.sheet) { this.scene.remove(this.sheet); this.sheet.geometry.dispose(); this.sheet.material.dispose(); }
    this.sheet = new THREE.Mesh(g, m);
    this.sheet.name = 'shadows';
    this.sheet.receiveShadow = true;
    this.sheet.renderOrder = 1.46;            // over the paint (1.45), under the aircraft's own shadows (1.5)
    this.scene.add(this.sheet);
  }

  update(now, camera, slow) {
    if (!this.sheet) return;
    const l = this.sky.sun, el = this.sky.sunEl * 180 / Math.PI, far = camera.position.length();
    const strength = this.on && far < 30000 ? smooth(2, 9, el) * (1 - 0.92 * this.sky.cover) * (1 - smooth(14000, 28000, far)) : 0;
    this.sheet.visible = strength > 0.02;
    // The photographs carry faint shadows of their own from the day they were taken, so these stay short of black.
    this.sheet.material.opacity = 0.5 * strength;
    l.shadow.intensity = strength;
    if (!this.sheet.visible) return;
    // The ground looked at, and how much of it.
    camera.getWorldDirection(this.dir);
    const ground = this.terrain.heightAt(camera.position.x, camera.position.z), high = Math.max(camera.position.y - ground, 2);
    const reach = Math.min(this.dir.y < -0.02 ? high / -this.dir.y : Infinity, Math.max(high * 5, 1600), 9000);
    this.focus.copy(camera.position).addScaledVector(this.dir, reach);
    this.focus.y = ground;
    // A tilted view sees more ground beyond the centre than before it.
    const flat = Math.hypot(this.dir.x, this.dir.z), ahead = Math.min(reach * 0.45, 1500) * flat;
    if (flat > 0.05) { this.focus.x += this.dir.x / flat * ahead; this.focus.z += this.dir.z / flat * ahead; }
    const R = Math.min(Math.max(reach * 1.15, 420) * Math.max(1, camera.aspect * 0.62), MAX_R), s = this.sky.sunDir;
    const step = R * 0.06;
    const key = `${Math.round(this.focus.x / step)},${Math.round(this.focus.z / step)},${Math.round(Math.log(R) * 14)},${s.x.toFixed(3)},${s.y.toFixed(3)},${this.stamp}`;
    if (key === this.key || now - this.drawnAt < (slow ? 600 : 60)) return;
    this.key = key; this.drawnAt = now;
    // Move in whole texels, so edges do not crawl while the camera glides.
    const texel = 2 * R / this.size, D = 6000;
    this.right.set(s.z, 0, -s.x).normalize();
    this.up.crossVectors(s, this.right);
    const u = this.focus.dot(this.right), v = this.focus.dot(this.up);
    this.snapped.copy(this.focus).addScaledVector(this.right, Math.round(u / texel) * texel - u).addScaledVector(this.up, Math.round(v / texel) * texel - v);
    l.target.position.copy(this.snapped);
    l.position.copy(this.snapped).addScaledVector(s, D);
    const c = l.shadow.camera;
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 10; c.far = 2 * D;
    c.updateProjectionMatrix();
    l.shadow.normalBias = texel * 1.2;
    l.shadow.bias = -0.00012;
    this.renderer.shadowMap.needsUpdate = true;
  }
}
