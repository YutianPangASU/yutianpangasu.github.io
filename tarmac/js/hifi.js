// Detailed airframes converted from FlightGear community aircraft (GPL, see models/README.md) by
// tools/fg_models.py. Each airframe and each texture is downloaded once, on first use. Everything
// here is optional: when a type has no model, or a file is missing or still loading, the caller keeps
// the code-drawn shape from aircraft.js.
import * as THREE from 'three';
import { airlineOf, liveryFor } from './aircraft.js';

const BASE = new URL('../models/', import.meta.url);
const MAGIC = 0x4c444d54;                 // "TMDL"

let index = null;
let indexState = 0;                       // 0 not asked, 1 loading, 2 ready, 3 unavailable
const airframes = new Map();              // id -> { state, head, parts }
const textures = new Map();               // file -> { state, tex }
const materials = new Map();
const loader = new THREE.TextureLoader();

// What to show when an airline has no livery for an airframe: the neutral white paint with the fin
// in the airline's colour (the same colours aircraft.js gives the code-drawn shapes), so every
// detailed aircraft still says who is flying it. Operators aircraft.js does not know stay white.
const HOUSE_PAINT = true;

// Operators flying under a larger airline's colours.
const PAINTED_AS = { ENY: 'AAL', JIA: 'AAL', PDT: 'AAL', EDV: 'DAL', ASH: 'UAL', GJS: 'UAL', QXE: 'ASA', ROU: 'ACA', JZA: 'ACA' };

// SkyWest and Republic fly for several majors under one callsign, so the callsign cannot say whose
// colours an aircraft wears. The registered owner in the feed often can: the majors own many of the
// regional jets flown for them. Without such a hint these two get house paint.
const FEEDERS = new Set(['SKW', 'RPA']);
const OWNER_HINTS = [[/\bUNITED AIR/, 'UAL'], [/\bAMERICAN AIRLINES/, 'AAL'], [/\bDELTA AIR/, 'DAL'], [/\bALASKA AIR/, 'ASA']];

function paintedAs(code, info) {
  if (PAINTED_AS[code]) return PAINTED_AS[code];
  if (!FEEDERS.has(code)) return null;
  const owner = String(info.ownOp || '').toUpperCase();
  const hit = OWNER_HINTS.find(([rx]) => rx.test(owner));
  return hit ? hit[1] : null;
}

function loadIndex() {
  indexState = 1;
  fetch(new URL('index.json', BASE)).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then(j => { index = j; indexState = 2; })
    .catch(() => { indexState = 3; });
}

// Which model and livery an aircraft would get: { id, livery, files }, or null when there is no
// model for the type or the airframe has no neutral paint to fall back on.
export function hifiFor(info) {
  if (indexState === 0) loadIndex();
  if (indexState !== 2 || !info) return null;
  const t = (info.t || '').toUpperCase();
  const options = (index.typeOptions && index.typeOptions[t]) || (index.types[t] ? [index.types[t]] : []);
  if (!options.length) return null;
  const code = airlineOf(info.flight);
  const brand = paintedAs(code, info);
  // Several airframes can stand for one type (engine makes): take the first that has this airline's paint.
  let id = options[0], livery = 'default';
  for (const o of options) {
    const lv = index.airframes[o].liveries || {};
    const hit = lv[brand] ? brand : lv[code] ? code : null;
    if (hit) { id = o; livery = hit; break; }
  }
  const liveries = index.airframes[id].liveries || {};
  if (!liveries[livery]) return null;                    // some airframes have no neutral paint at all
  // House paint takes the colour of the airline whose brand the aircraft flies under, when that is known.
  const house = livery === 'default' ? liveryFor(brand && FEEDERS.has(code) ? { flight: `${brand}0`, hex: info.hex } : info) : null;
  const tint = house && house.name && HOUSE_PAINT ? house.tail : null;
  return { id, livery, tint, files: liveries[livery] || {}, key: `${id}|${livery}|${tint || ''}|${regOf(info)}` };
}

// ---------------------------------------------------------------- registration decals
// The liveries come with one registration painted in, which the converter blanks; each aircraft's own
// (from the feed) is written on both sides of the rear fuselage instead, at the spots the converter
// measured on the mesh (header.reg).

const REG_PX = 64, REG_FONT = 52, REG_M_PER_PX = 0.30 / (REG_FONT * 0.72);   // capital letters 30 cm tall
const REG_CACHE_MAX = 64;
const regMaterials = new Map();           // "N123AB|dark" -> material, oldest first
const paintCache = new Map();             // "file|u|v" -> true when the paint there is light
const regPlane = new THREE.PlaneGeometry(1, 1);

function regOf(info) {
  const r = String(info.r || '').toUpperCase().trim();
  return /^[A-Z0-9][A-Z0-9-]{2,9}$/.test(r) ? r : '';
}

function regMaterial(reg, dark) {
  const key = `${reg}|${dark ? 'dark' : 'light'}`;
  let m = regMaterials.get(key);
  if (m) { regMaterials.delete(key); regMaterials.set(key, m); return m; }      // keep recently used ones
  const font = `bold ${REG_FONT}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  g.font = font;
  c.width = Math.ceil(g.measureText(reg).width) + 12;
  c.height = REG_PX;
  g = c.getContext('2d');
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = dark ? '#18202e' : '#f5f6f7';
  g.fillText(reg, 6, REG_PX / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.userData.aspect = c.width / c.height;
  regMaterials.set(key, m);
  if (regMaterials.size > REG_CACHE_MAX) {
    const [old, om] = regMaterials.entries().next().value;
    regMaterials.delete(old);
    om.map.dispose(); om.dispose();       // if an aircraft still wears it, three.js uploads it again
  }
  return m;
}

// Is the paint light at this point of a livery picture? Decides between dark and light lettering.
function paintIsLight(file, uv) {
  const t = file && textures.get(file);
  if (!t || !t.tex) return true;
  const key = `${file}|${uv[0]}|${uv[1]}`;
  let light = paintCache.get(key);
  if (light === undefined) {
    light = true;
    try {
      const img = t.tex.image, c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d', { willReadFrequently: true });
      const u = ((uv[0] % 1) + 1) % 1, v = ((uv[1] % 1) + 1) % 1, n = Math.max(4, Math.round(img.width / 128));
      g.drawImage(img, u * img.width - n / 2, (1 - v) * img.height - n / 2, n, n, 0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      light = 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2] > 125;
    } catch { /* keep the default */ }
    paintCache.set(key, light);
  }
  return light;
}

function addRegistration(group, head, livery, reg, fileOf) {
  // Where this livery had a registration painted, or else the general spot on the rear fuselage. An empty
  // list means the livery still wears a painted one that could not be removed: add none, never two.
  for (const spot of (head.regBy && head.regBy[livery]) || head.reg || []) {
    const m = regMaterial(reg, paintIsLight(fileOf({ tex: spot.tex }), spot.uv));
    const mesh = new THREE.Mesh(regPlane, m);
    const h = REG_PX * REG_M_PER_PX;
    mesh.scale.set(h * m.userData.aspect, h, 1);
    const n = new THREE.Vector3(spot.n[0], spot.n[1], spot.n[2]);
    const along = new THREE.Vector3(0, 1, 0).cross(n).normalize();       // level, and reading left to right from outside
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, n.clone().cross(along), n));
    mesh.position.set(spot.p[0], spot.p[1], spot.p[2]).addScaledVector(n, 0.03);
    mesh.renderOrder = 3;
    group.add(mesh);
  }
}

const lin = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

function parse(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== MAGIC) throw new Error('not a Tarmac model');
  const n = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  const at = 8 + n;
  const parts = head.meshes.map(m => {
    const g = new THREE.BufferGeometry();
    const q = new Uint16Array(buf.slice(at + m.pos, at + m.pos + m.nv * 6));
    const pos = new Float32Array(m.nv * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = q[i] * head.step + head.min[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf.slice(at + m.nor, at + m.nor + m.nv * 3)), 3, true));
    if (m.uv != null) {
      const u = new Uint16Array(buf.slice(at + m.uv, at + m.uv + m.nv * 4));
      const uv = new Float32Array(m.nv * 2);
      for (let i = 0; i < uv.length; i++) uv[i] = u[i] / 65535 * m.uvRange[i % 2] + m.uvMin[i % 2];
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    if (m.col != null) {
      const c = new Uint8Array(buf, at + m.col, m.nv * 3);
      const col = new Float32Array(m.nv * 3);
      for (let i = 0; i < col.length; i++) col[i] = lin[c[i]];
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const bytes = m.ni * (m.idx32 ? 4 : 2);
    const raw = buf.slice(at + m.idx, at + m.idx + bytes);
    g.setIndex(new THREE.BufferAttribute(m.idx32 ? new Uint32Array(raw) : new Uint16Array(raw), 1));
    g.computeBoundingSphere();
    return { geom: g, def: m };
  });
  return { head, parts };
}

function wantAirframe(id) {
  let a = airframes.get(id);
  if (!a) {
    a = { state: 1 };
    airframes.set(id, a);
    fetch(new URL(index.airframes[id].file, BASE))
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then(buf => { Object.assign(a, parse(buf)); a.fin = finRegion(a.parts); a.state = 2; })
      .catch(e => { a.state = 3; console.warn(`Tarmac: detailed model ${id} unavailable (${e.message}); using the simple shape`); });
  }
  return a;
}

// Where the fin is, for house paint: above the top of the forward fuselage, in the rear part of
// the airframe, on the centreline. Returns [min height, min z, max |x|] in model coordinates
// (nose toward -z), or null when the painted parts cannot be measured.
function finRegion(parts) {
  let z0 = Infinity, z1 = -Infinity;
  const painted = parts.filter(p => p.def.tex && p.def.tex.startsWith('livery:'));
  for (const p of painted) {
    const a = p.geom.attributes.position.array;
    for (let i = 2; i < a.length; i += 3) { if (a[i] < z0) z0 = a[i]; if (a[i] > z1) z1 = a[i]; }
  }
  if (!(z1 > z0)) return null;
  const len = z1 - z0;
  let top = -Infinity;
  for (const p of painted) {
    const a = p.geom.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      if (a[i + 2] > z0 + len * 0.15 && a[i + 2] < z0 + len * 0.45 && Math.abs(a[i]) < 0.6 && a[i + 1] > top) top = a[i + 1];
    }
  }
  return top > -Infinity ? [top + 0.25, z0 + len * 0.62, 1.1] : null;
}

function wantTexture(file) {
  let t = textures.get(file);
  if (!t) {
    t = { state: 1, tex: null };
    textures.set(file, t);
    loader.load(new URL(file, BASE).href, tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      t.tex = tex; t.state = 2;
    }, undefined, () => { t.state = 3; });
  }
  return t;
}

function material(def, file, tint, fin) {
  const key = `${file || ''}|${def.color ? def.color.join(',') : 'v'}|${def.glass ? 'g' : ''}${def.two ? '2' : ''}|${tint ? tint + fin.join(',') : ''}`;
  let m = materials.get(key);
  if (!m) {
    // Same lighting model as the code-drawn airframes (aircraft.js lambert()), so day, dusk and night match.
    m = new THREE.MeshLambertMaterial({ side: def.two ? THREE.DoubleSide : THREE.FrontSide, vertexColors: !def.color });
    if (def.color) m.color.setRGB(def.color[0], def.color[1], def.color[2], THREE.SRGBColorSpace);
    if (file) m.map = textures.get(file).tex;
    // Window panes lie flush with the skin around them; draw them a hair behind so the two do not flicker.
    if (def.glass) { m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; }
    if (tint) {
      // House paint: colour the fin, fading in over the first 40 cm above the fuselage.
      const uniforms = { uTint: { value: new THREE.Color(tint) }, uFin: { value: new THREE.Vector3(fin[0], fin[1], fin[2]) } };
      m.customProgramCacheKey = () => 'tarmac-house-paint';
      m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vModelPos;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvModelPos = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uTint;\nuniform vec3 uFin;\nvarying vec3 vModelPos;')
          .replace('#include <map_fragment>', `#include <map_fragment>
  if (vModelPos.z > uFin.y && abs(vModelPos.x) < uFin.z) {
    diffuseColor.rgb = mix(diffuseColor.rgb, uTint, 0.94 * smoothstep(uFin.x, uFin.x + 0.4, vModelPos.y));
  }`);
      };
    }
    materials.set(key, m);
  }
  return m;
}

// A new Group for this aircraft, or null while its files are loading or if they failed to load.
// Geometry, textures and materials are shared between aircraft, so the group itself is cheap.
export function hifiObject(info) {
  const h = hifiFor(info);
  if (!h) return null;
  const a = wantAirframe(h.id);
  const fallback = (index.airframes[h.id].liveries || {}).default || {};
  const fileOf = def => {
    if (!def.tex) return null;
    if (!def.tex.startsWith('livery:')) return def.tex;
    const slot = def.tex.slice(7);
    const f = h.files[slot] || fallback[slot];
    // A livery picture that fails to load falls back to the neutral one.
    return f && textures.get(f)?.state === 3 ? fallback[slot] : f;
  };
  if (a.state !== 2) return null;
  let ready = true;
  for (const p of a.parts) {
    const f = fileOf(p.def);
    if (!f) { if (p.def.tex) return null; continue; }
    const t = wantTexture(f);
    if (t.state === 3) return null;
    if (t.state !== 2) ready = false;
  }
  if (!ready) return null;
  const group = new THREE.Group();
  group.name = 'hifi';
  const gear = [];
  for (const p of a.parts) {
    const painted = h.tint && a.fin && p.def.tex && p.def.tex.startsWith('livery:');
    const mesh = new THREE.Mesh(p.geom, painted ? material(p.def, fileOf(p.def), h.tint, a.fin) : material(p.def, fileOf(p.def)));
    mesh.renderOrder = 2;
    if (p.def.gear) gear.push(mesh);
    group.add(mesh);
  }
  const reg = regOf(info);
  if (reg) addRegistration(group, a.head, h.livery, reg, fileOf);
  group.userData = { key: h.key, head: a.head, gear };
  return group;
}
