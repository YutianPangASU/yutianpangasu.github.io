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

// Clouds are volumes. Each reported layer is a slab between its base and top; the fragment
// shader walks every line of sight through the slab and adds up what it meets, so clouds have
// sides, domed tops and flat bases, shade themselves, and can be flown around and through.
const TILE = 6400;               // metres covered by one repeat of the noise volume
const CLOUD_RADIUS = 34000;      // clouds are drawn out to here around the camera
const THICKNESS = { FEW: 520, SCT: 760, BKN: 880, OVC: 520, OVX: 520 };

// A repeating block of noise: red is the broad billowing shape that decides where cloud is,
// green the finer cells that eat into its edges. Built once, on first use.
let noiseVolume = null;
function cloudNoise() {
  if (noiseVolume) return noiseVolume;
  const N = 64, data = new Uint8Array(N * N * N * 2);
  let seed = 20240917;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const lattice = P => { const t = new Float32Array(P * P * P); for (let i = 0; i < t.length; i++) t[i] = rnd(); return t; };
  const points = P => { const t = new Float32Array(P * P * P * 3); for (let i = 0; i < t.length; i++) t[i] = rnd(); return t; };
  const value = (t, P, x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let fx = x - xi, fy = y - yi, fz = z - zi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const at = (a, b, c) => t[((a % P + P) % P) + P * (((b % P + P) % P) + P * ((c % P + P) % P))];
    const l = (a, b, k) => a + (b - a) * k;
    return l(l(l(at(xi, yi, zi), at(xi + 1, yi, zi), fx), l(at(xi, yi + 1, zi), at(xi + 1, yi + 1, zi), fx), fy),
      l(l(at(xi, yi, zi + 1), at(xi + 1, yi, zi + 1), fx), l(at(xi, yi + 1, zi + 1), at(xi + 1, yi + 1, zi + 1), fx), fy), fz);
  };
  const cells = (t, P, x, y, z) => {            // distance to the nearest scattered point, 0..1
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let best = 9;
    for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const i = 3 * (((xi + a) % P + P) % P + P * ((((yi + b) % P + P) % P) + P * (((zi + c) % P + P) % P)));
      const dx = xi + a + t[i] - x, dy = yi + b + t[i + 1] - y, dz = zi + c + t[i + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) best = d;
    }
    return Math.min(1, Math.sqrt(best));
  };
  const v4 = lattice(4), v8 = lattice(8), v16 = lattice(16), w5 = points(5), w10 = points(10), w20 = points(20);
  const shape = new Float32Array(N * N * N);
  let o = 0;
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const u = i / N, v = j / N, w = k / N;
    const fbm = 0.55 * value(v4, 4, u * 4, v * 4, w * 4) + 0.28 * value(v8, 8, u * 8, v * 8, w * 8) + 0.17 * value(v16, 16, u * 16, v * 16, w * 16);
    const r = clamp(fbm * 0.62 + (1 - cells(w5, 5, u * 5, v * 5, w * 5)) * 0.46 - 0.04, 0, 1);
    const g = clamp((1 - cells(w10, 10, u * 10, v * 10, w * 10)) * 0.62 + (1 - cells(w20, 20, u * 20, v * 20, w * 20)) * 0.38, 0, 1);
    shape[o] = r;
    data[o * 2] = Math.round(r * 255);
    data[o * 2 + 1] = Math.round(g * 255);
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  // The share of sky a layer covers is set by where its shape is cut off, so the cut-off for a
  // given cover is read from the noise itself: FEW really is about a fifth of the sky.
  const sorted = shape.slice().sort();
  const level = cover => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((1 - cover) * sorted.length)))];
  noiseVolume = { tex, level };
  return noiseVolume;
}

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
precision highp sampler3D;
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler3D noise;
uniform vec3 lit; uniform vec3 shade; uniform vec3 fogColor; uniform vec3 lightDir; uniform vec3 camDir;
uniform float base; uniform float thick; uniform float level; uniform float solid; uniform float opacity;
uniform float fogDensity; uniform float radius; uniform float seed; uniform float steps;
uniform vec2 drift; uniform vec2 centre;
varying vec3 vW;

// How much cloud there is at a point, 0..1. The cheap form skips the fine detail. In clear air
// the answer is negative, and says roughly how far away the nearest cloud is.
float cloud(vec3 p, bool fine) {
  float h = (p.y - base) / thick;
  if (h <= 0.0 || h >= 1.0) return -0.02;
  vec3 q = vec3(p.x + drift.x, p.y, p.z + drift.y) / ${TILE.toFixed(1)} + seed;
  float s = texture(noise, q).r;
  float core = smoothstep(level, level + 0.1, s);
  if (core <= 0.0) return s - level;
  // Tall in the middle of a cell, low at its rim: domed tops over a flat base.
  float top = mix(mix(0.32, 1.0, smoothstep(level, level + 0.2, s)), 1.0, solid);
  float d = core * smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(top * 0.55, top, h));
  if (fine && d > 0.0) {
    float e = texture(noise, q * 4.7 + 0.37).g;
    d = clamp((d - (1.0 - e) * 0.5) / 0.5, 0.0, 1.0);
  }
  return d;
}

void main() {
  vec3 ro = cameraPosition, rd = normalize(vW - ro);
  float t0 = 0.0, t1 = radius * 1.3;
  if (abs(rd.y) > 1e-5) {
    float a = (base - ro.y) / rd.y, b = (base + thick - ro.y) / rd.y;
    t0 = max(min(a, b), 0.0);
    t1 = min(max(a, b), t1);
  } else if (ro.y < base || ro.y > base + thick) discard;
  if (t1 <= t0) discard;

  // Short steps inside cloud, long strides across clear air; both lengthen with distance.
  float fineStep = thick / 24.0;
  float t = t0 + fineStep * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  float through = 1.0;                       // how much of what lies behind still shows
  for (int i = 0; i < 72; i++) {
    if (float(i) >= steps || t > t1 || through < 0.03) break;
    vec3 p = ro + rd * t;
    float dt = fineStep + t * 0.008;
    float d = cloud(p, true);
    if (d > 0.003) {
      float h = (p.y - base) / thick;
      // Shade: how much cloud lies between here and the sun.
      float towardSun = max(cloud(p + lightDir * thick * 0.14, false), 0.0) + 0.7 * max(cloud(p + lightDir * thick * 0.4, false), 0.0);
      float bright = exp(-towardSun * 2.6) * (0.42 + 0.58 * h);
      vec3 c = mix(shade, lit, clamp(bright * 1.25, 0.0, 1.0));
      float haze = fogDensity * t;
      c = mix(c, fogColor, 1.0 - exp(-haze * haze));
      float a = 1.0 - exp(-d * opacity * 0.011 * dt);
      a *= 1.0 - smoothstep(radius * 0.72, radius, length(p.xz - centre));
      sum += through * a * c;
      through *= 1.0 - a;
    } else if (d < 0.0) dt = max(dt, min(-d * 1100.0, thick * 0.9 + t * 0.03));
    t += dt;
  }
  if (through > 0.985) discard;
  gl_FragColor = vec4(sum / (1.0 - through), 1.0 - through);
  // Depth is that of the point where the line of sight enters the layer, so anything nearer
  // than the layer (an aircraft below it, seen from below) is drawn in front of the cloud.
  gl_FragDepth = t0 <= 0.0 ? 0.0 : log2(1.0 + dot(rd, camDir) * t0) * logDepthBufFC * 0.5;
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
    this.camDir = new THREE.Vector3(0, 0, -1);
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
    const shown = layers.slice(0, 3).sort((a, b) => a.base - b.base);
    shown.forEach((c, i) => {
      const vol = cloudNoise();
      const cover = COVER[c.cover], base = this.fieldElev + c.base * FT;
      // A layer stops short of the one above it.
      const room = i < shown.length - 1 ? (shown[i + 1].base - c.base) * FT - 60 : 1e9;
      const thick = clamp(Math.min(THICKNESS[c.cover] || 600, room), 180, 1200);
      const reach = cover >= 0.7 ? CLOUD_RADIUS * 2 : CLOUD_RADIUS;       // a deck runs on towards the horizon
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          noise: { value: vol.tex }, lit: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(0.5, 0.5, 0.5) },
          fogColor: { value: new THREE.Color(1, 1, 1) }, lightDir: { value: new THREE.Vector3(0, 1, 0) }, camDir: { value: new THREE.Vector3(0, 0, -1) },
          base: { value: base }, thick: { value: thick }, level: { value: cover >= 1 ? -1 : vol.level(cover) },
          solid: { value: cover >= 1 ? 1 : 0 }, opacity: { value: 1 }, fogDensity: { value: 1e-5 },
          radius: { value: reach }, seed: { value: i * 0.37 + 0.11 }, steps: { value: 56 },
          drift: { value: this.drift }, centre: { value: new THREE.Vector2() },
        },
        vertexShader: cloudVert, fragmentShader: cloudFrag, transparent: true, depthWrite: false, side: THREE.BackSide,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(reach * 2.2, thick, reach * 2.2), mat);
      mesh.position.y = base + thick / 2;
      mesh.userData = { cover, base, thick };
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
    // Sunlit cloud takes the colour of the sun (white by day, gold at a low sun); its shaded
    // side takes that of the sky. Thick decks are greyer underneath.
    const strength = clamp(k.amb * 1.25, 0.08, 1);
    const lit = new THREE.Color(1, 1, 1).lerp(k.sun, sp.el / DEG < 12 ? 0.55 : 0.12).multiplyScalar(strength * 1.05);
    const shade = new THREE.Color(1, 1, 1).multiplyScalar(strength * 0.46).lerp(k.zenith, 0.2);
    for (const l of this.layers) {
      const u = l.material.uniforms;
      u.lit.value.copy(lit);
      u.shade.value.copy(shade).multiplyScalar(l.userData.cover >= 0.7 ? 0.82 : 1);
      u.fogColor.value.copy(k.horizon);
      u.lightDir.value.copy(this.sunDir.y > 0.06 ? this.sunDir : new THREE.Vector3(0.2, 1, 0.1).normalize());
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
    // Only the direction matters for the light itself; shadows.js then places it for its shadow map.
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir.y > 0.02 ? this.sunDir : new THREE.Vector3(0, 1, 0), 6000);
    this.drift.addScaledVector(this.wind, -dt);
    // The march through the clouds is the costliest thing on screen: on a slow machine it takes
    // fewer, longer steps.
    this.frameS = this.frameS ? this.frameS * 0.95 + dt * 0.05 : dt;
    if (now - (this.tuned || 0) > 1000) {
      this.tuned = now;
      this.cloudSteps = clamp((this.cloudSteps || 56) + (this.frameS > 0.045 ? -4 : this.frameS < 0.024 ? 3 : 0), 24, 72);
    }
    camera.getWorldDirection(this.camDir);
    for (const l of this.layers) {
      const u = l.material.uniforms;
      l.position.x = camera.position.x; l.position.z = camera.position.z;
      u.centre.value.set(camera.position.x, camera.position.z);
      u.camDir.value.copy(this.camDir);
      u.fogDensity.value = this.scene.fog.density;
      u.steps.value = this.cloudSteps;
      // Seen from above, a solid deck thins out so it never hides the airfield completely.
      const above = clamp((camera.position.y - l.userData.base - l.userData.thick) / 400, 0, 1);
      u.opacity.value = (1 - (l.userData.cover >= 0.7 ? 0.6 : 0.15) * above) * clamp(1.5 - alt / 100000, 0, 1);
    }
  }
}
