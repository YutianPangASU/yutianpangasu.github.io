// Sky, sun, fog and cloud layers. Lighting follows the real sun for the airport's
// position and the current time; haze and cloud come from the live METAR.
import * as THREE from 'three';
import { sunPosition, clamp, DEG, FT, EARTH_R } from './geo.js';

// Keyframes by sun elevation (degrees): zenith, horizon, sunlight colour, sun strength,
// ambient strength, and the multiplier applied to the aerial imagery.
const KEYS = [
  [-18, '#04060b', '#070b14', '#000000', 0.0, 0.10, '#161b2a'],
  [-8, '#0a1226', '#1b2440', '#000000', 0.0, 0.14, '#20283c'],
  [-3, '#1c2f5c', '#7d6a78', '#ff8a4a', 0.15, 0.30, '#4d4a5c'],
  [0, '#2c4a7c', '#e39a6e', '#ff9a55', 0.9, 0.45, '#9a8478'],
  [5, '#3a69ad', '#e8c9a6', '#ffc48a', 1.8, 0.62, '#d8c4b0'],
  [14, '#3b7bd0', '#cfe0ee', '#fff0dc', 2.6, 0.78, '#f4efe8'],
  [40, '#2f74d0', '#c3d9ee', '#ffffff', 3.0, 0.85, '#ffffff'],
];
const PRESETS = { day: { az: 150 * DEG, el: 48 * DEG }, dusk: { az: 262 * DEG, el: 1.5 * DEG }, night: { az: 300 * DEG, el: -25 * DEG } };
const COVER = { FEW: 0.2, SCT: 0.42, BKN: 0.72, OVC: 1.0, OVX: 1.0 };

const skyVert = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const skyFrag = `
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir;
uniform float starAmount; uniform float sunAmount; uniform float space;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(mix(horizon, zenith, pow(h, 0.45)), vec3(0.004, 0.006, 0.012), space);
  float s = max(dot(d, sunDir), 0.0);
  col += sunColor * sunAmount * (pow(s, 6.0) * 0.18 + pow(s, 90.0) * 0.5 + smoothstep(0.99985, 0.99995, s) * 3.0);
  float stars = max(starAmount, space);
  if (stars > 0.01 && (d.y > 0.0 || space > 0.0)) {
    vec3 q = d * 260.0, g = floor(q);
    float st = step(0.9975, hash(g)) * (0.4 + 0.6 * hash(g + 7.0)) * smoothstep(0.42, 0.08, length(fract(q) - 0.5));
    col += vec3(st) * stars * max(smoothstep(0.0, 0.25, d.y), space);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const cloudVert = `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;
const cloudFrag = `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 color; uniform vec3 fogColor; uniform float cover; uniform float radius; uniform vec2 drift; uniform vec2 centre; uniform float seed; uniform float opacity;
varying vec3 vW;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = (vW.xz + drift) / 4200.0;
  float n = fbm(p);
  float th = mix(0.66, 0.24, cover);
  float a = smoothstep(th, th + 0.14, n);
  float r = length(vW.xz - centre) / radius;
  float edge = 1.0 - smoothstep(0.45, 1.0, r);
  vec3 c = mix(color * (0.78 + 0.3 * n), fogColor, smoothstep(0.2, 0.95, r));
  gl_FragColor = vec4(c, a * edge * opacity);
  if (gl_FragColor.a < 0.01) discard;
  #include <colorspace_fragment>
}`;

function sampleKeys(elDeg) {
  let i = 0;
  while (i < KEYS.length - 2 && elDeg > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((elDeg - a[0]) / (b[0] - a[0]), 0, 1);
  const mix = k => new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t);
  return { zenith: mix(1), horizon: mix(2), sun: mix(3), sunI: a[4] + (b[4] - a[4]) * t, amb: a[5] + (b[5] - a[5]) * t, ground: mix(6) };
}

export class Sky {
  constructor({ scene, lat, lon, fieldElev }) {
    this.scene = scene;
    this.lat = lat; this.lon = lon; this.fieldElev = fieldElev;
    this.mode = 'live';
    this.cover = 0;           // 0 clear .. 1 overcast
    this.visM = 16000;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.night = 0;
    this.ground = new THREE.Color(1, 1, 1);
    this.wind = new THREE.Vector2(0, 0);
    this.drift = new THREE.Vector2(0, 0);

    this.uniforms = {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, starAmount: { value: 0 }, sunAmount: { value: 1 }, space: { value: 0 },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: skyVert, fragmentShader: skyFrag,
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
    }));
    this.dome.renderOrder = -100;
    this.localUp = new THREE.Vector3(0, 1, 0); this.yAxis = new THREE.Vector3(0, 1, 0); this.domeInv = new THREE.Quaternion();
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.hemi = new THREE.HemisphereLight(0xbfd6ff, 0x6a6258, 0.8);
    this.apron = new THREE.AmbientLight(0xcfd8ff, 0);     // stands in for floodlighting after dark
    scene.add(this.sun, this.sun.target, this.hemi, this.apron);
    scene.fog = new THREE.FogExp2(0xc5dbee, 1.2e-5);

    this.clouds = new THREE.Group();
    this.clouds.name = 'clouds';
    scene.add(this.clouds);
    this.layers = [];
    this.listeners = [];
    this.lastCalc = 0;
    this.recalc();
  }

  onChange(fn) { this.listeners.push(fn); fn(this); }

  setMode(mode) { this.mode = mode; this.recalc(); }

  // METAR fields from the Aviation Weather Center JSON.
  setWeather(m) {
    if (!m) return;
    let vis = m.visib;
    if (typeof vis === 'string') vis = parseFloat(vis) + (vis.includes('+') ? 5 : 0);
    this.visM = isFinite(vis) ? vis * 1609.34 : 16000;
    const layers = (m.clouds || []).filter(c => COVER[c.cover] && c.base != null);
    this.cover = layers.reduce((mx, c) => Math.max(mx, COVER[c.cover]), 0);
    if (m.wdir != null && m.wspd != null && isFinite(+m.wdir)) {
      const to = (+m.wdir + 180) * DEG, sp = m.wspd * 0.5144;
      this.wind.set(Math.sin(to) * sp, -Math.cos(to) * sp);
    }
    for (const l of this.layers) { this.clouds.remove(l); l.material.dispose(); }
    this.layers = [];
    layers.slice(0, 3).forEach((c, i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          color: { value: new THREE.Color(1, 1, 1) }, fogColor: { value: new THREE.Color(1, 1, 1) },
          cover: { value: COVER[c.cover] }, radius: { value: 70000 }, drift: { value: this.drift },
          centre: { value: new THREE.Vector2() }, seed: { value: i * 13.7 + 1.3 }, opacity: { value: 0.92 },
        },
        vertexShader: cloudVert, fragmentShader: cloudFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(140000, 140000).rotateX(-Math.PI / 2), mat);
      mesh.position.y = this.fieldElev + c.base * FT;
      mesh.renderOrder = 6 + i;
      mesh.frustumCulled = false;
      this.clouds.add(mesh);
      this.layers.push(mesh);
    });
    this.recalc();
  }

  recalc() {
    const sp = this.mode === 'live' ? sunPosition(Date.now(), this.lat, this.lon) : PRESETS[this.mode];
    this.sunEl = sp.el; this.sunAz = sp.az;
    this.sunDir.set(Math.cos(sp.el) * Math.sin(sp.az), Math.sin(sp.el), -Math.cos(sp.el) * Math.cos(sp.az));
    const k = sampleKeys(sp.el / DEG);
    // Cloud cover greys the sky and softens the sun; low visibility pulls everything toward haze.
    const grey = new THREE.Color().copy(k.horizon).lerp(new THREE.Color(k.amb * 0.75, k.amb * 0.77, k.amb * 0.8), 0.7);
    const c = this.cover * 0.85;
    const haze = clamp(1 - this.visM / 9000, 0, 0.9);
    k.zenith.lerp(grey, Math.max(c * 0.8, haze));
    k.horizon.lerp(grey, Math.max(c * 0.6, haze));
    this.uniforms.zenith.value.copy(k.zenith);
    this.uniforms.horizon.value.copy(k.horizon);
    this.uniforms.sunColor.value.copy(k.sun);
    this.uniforms.sunAmount.value = (1 - c) * (1 - haze);
    this.night = clamp((2 - sp.el / DEG) / 8, 0, 1);
    this.uniforms.starAmount.value = clamp((-4 - sp.el / DEG) / 8, 0, 1) * (1 - c);
    this.sun.color.copy(k.sun);
    this.sun.intensity = k.sunI * (1 - c * 0.75);
    this.hemi.intensity = k.amb * (1 + c * 0.25) * 1.25;
    this.hemi.color.copy(k.zenith).lerp(new THREE.Color(1, 1, 1), 0.55);
    this.apron.intensity = this.night * 0.6;
    this.ground.copy(k.ground).multiplyScalar(1 - c * 0.22);
    this.scene.fog.color.copy(k.horizon);
    const d50 = this.visM >= 16000 ? 75000 : clamp(this.visM * 2.5, 1500, 60000);
    this.fogBase = 0.83 / d50;
    const cloudCol = new THREE.Color(1, 1, 1).multiplyScalar(clamp(k.amb * 1.25, 0.08, 1)).lerp(k.horizon, 0.25);
    for (const l of this.layers) {
      l.material.uniforms.color.value.copy(cloudCol);
      l.material.uniforms.fogColor.value.copy(k.horizon);
    }
    for (const fn of this.listeners) fn(this);
  }

  update(dt, camera) {
    const now = performance.now();
    if (this.mode === 'live' && now - this.lastCalc > 20000) { this.lastCalc = now; this.recalc(); }
    this.dome.position.copy(camera.position);
    // Haze is a shallow layer: the higher the camera, the less of it there is to look through.
    // Far enough up the sky turns to space.
    const p = camera.position;
    const alt = Math.hypot(p.x, p.y + EARTH_R, p.z) - EARTH_R;
    const up = Math.max(alt - this.fieldElev, 1), layer = 4000;
    this.scene.fog.density = (this.fogBase || 1.1e-5) * layer * (1 - Math.exp(-up / layer)) / up;
    // Over another part of the globe "up" points elsewhere: the sky turns with it.
    this.localUp.set(p.x, p.y + EARTH_R, p.z).normalize();
    this.dome.quaternion.setFromUnitVectors(this.yAxis, this.localUp);
    this.uniforms.sunDir.value.copy(this.sunDir).applyQuaternion(this.domeInv.copy(this.dome.quaternion).invert());
    const space = clamp((alt - 40000) / 260000, 0, 1);
    this.uniforms.space.value = space * space * (3 - 2 * space);
    this.clouds.visible = alt < 150000 && p.length() < 250000 && this.cloudsOn !== false;
    this.dome.scale.setScalar(camera.far * 0.5);
    this.sun.position.copy(camera.position).addScaledVector(this.sunDir.y > 0.02 ? this.sunDir : new THREE.Vector3(0, 1, 0), 1000);
    this.sun.target.position.copy(camera.position);
    this.drift.addScaledVector(this.wind, -dt);
    for (const l of this.layers) {
      l.position.x = camera.position.x; l.position.z = camera.position.z;
      l.material.uniforms.centre.value.set(camera.position.x, camera.position.z);
      // Seen from above, a cloud deck thins out so it never hides the airfield completely.
      const above = clamp((camera.position.y - l.position.y) / 400, 0, 1);
      l.material.uniforms.opacity.value = (0.92 - 0.62 * above) * clamp(1.5 - alt / 100000, 0, 1);
    }
  }
}
