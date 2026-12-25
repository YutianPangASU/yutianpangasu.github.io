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
// colours an aircraft wears. The backend learns it for each registration from the routes the
// aircraft flies (`brand`, see server.py); failing that, the registered owner often says (the
// majors own many of the regional jets flown for them). Without either these two get house paint.
const FEEDERS = new Set(['SKW', 'RPA']);
const OWNER_HINTS = [[/\bUNITED AIR/, 'UAL'], [/\bAMERICAN AIRLINES/, 'AAL'], [/\bDELTA AIR/, 'DAL'], [/\bALASKA AIR/, 'ASA']];

function paintedAs(code, info) {
  if (PAINTED_AS[code]) return PAINTED_AS[code];
  // Hawaiian's aircraft (registered N...HA) fly under Alaska's callsign since the merger and keep
  // Hawaiian's colours, except the 787s, which went to Alaska's long-haul flying in Alaska's.
  if (code === 'ASA' && /^N\d{3}HA$/.test(regOf(info)) && (info.t || '').toUpperCase() !== 'B789') return 'HAL';
  if (!FEEDERS.has(code)) return null;
  if (info.brand) return info.brand;
  const owner = String(info.ownOp || '').toUpperCase();
  const hit = OWNER_HINTS.find(([rx]) => rx.test(owner));
  return hit ? hit[1] : null;
}

// Are all pictures of a livery loaded? With `fetch`, starts loading those that are not.
function liveryLoaded(files, fetch) {
  let ok = true;
  for (const f of Object.values(files)) if ((fetch ? wantTexture(f) : textures.get(f) || {}).state !== 2) ok = false;
  return ok;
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
  // A livery painted for this very aircraft (a heritage jet, a named one): the airline's standard
  // paint goes on first, then the aircraft's own once its pictures have come in after it.
  const reg = regOf(info);
  const own = reg && index.tails && index.tails[reg];
  if (own) {
    for (const o of options) {
      const files = own[o] && (index.airframes[o].liveries || {})[own[o]];
      if (!files) continue;
      if (!liveryLoaded(liveries[livery], false)) break; // standard paint first (and only near the camera)
      if (liveryLoaded(files, true)) return { id: o, livery: own[o], tint: null, title: null, files, own: true, key: `${o}|${own[o]}|||${reg}` };
      break;
    }
  }
  // House paint takes the colour of the airline whose brand the aircraft flies under, when that is known.
  const house = livery === 'default' ? liveryFor(brand && FEEDERS.has(code) ? { flight: `${brand}0`, hex: info.hex } : info) : null;
  const tint = house && house.name && HOUSE_PAINT ? house.tail : null;
  // ...and its name on the fuselage (the brand's, for a regional carrier flying in another's colours).
  const title = tint ? (brand ? liveryFor({ flight: `${brand}0` }).name : house.name).toUpperCase() : null;
  return { id, livery, tint, title, files: liveries[livery] || {}, key: `${id}|${livery}|${tint || ''}|${title || ''}|${regOf(info)}` };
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

// ---------------------------------------------------------------- airline name for house paint

const TITLE_PX = 128, TITLE_FONT = 96;
const titleMaterials = new Map();         // "UNITED|#1b3f8b" -> material

function titleMaterial(text, tint) {
  const c0 = new THREE.Color(tint);
  // A light tail colour (yellow, pale blue) would not read on white paint: letter in dark slate instead.
  const colour = 0.2126 * c0.r + 0.7152 * c0.g + 0.0722 * c0.b > 0.35 ? '#18202e' : tint;
  const key = `${text}|${colour}`;
  let m = titleMaterials.get(key);
  if (m) return m;
  const font = `bold ${TITLE_FONT}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  g.font = font;
  const gap = TITLE_FONT * 0.08;                                   // a little air between the letters
  const widths = [...text].map(ch => g.measureText(ch).width);
  c.width = Math.ceil(widths.reduce((a, b) => a + b + gap, 0)) + 16;
  c.height = TITLE_PX;
  g = c.getContext('2d');
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = colour;
  let x = 8;
  [...text].forEach((ch, i) => { g.fillText(ch, x, TITLE_PX / 2 + 4); x += widths[i] + gap; });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.userData.aspect = c.width / c.height;
  titleMaterials.set(key, m);
  return m;
}

// Where the name goes: on both sides of the forward fuselage, above the windows. Measured on the
// mesh like the fin: { spots: [{ p, n }], cap } with cap the height of a capital letter in metres,
// or null when the fuselage cannot be measured.
function titleRegion(parts) {
  let z0 = Infinity, z1 = -Infinity;
  const painted = parts.filter(p => p.def.tex && p.def.tex.startsWith('livery:'));
  for (const p of painted) {
    const a = p.geom.attributes.position.array;
    for (let i = 2; i < a.length; i += 3) { if (a[i] < z0) z0 = a[i]; if (a[i] > z1) z1 = a[i]; }
  }
  if (!(z1 > z0)) return null;
  const zs = z0 + (z1 - z0) * TITLE_AT;
  // The outline of the painted skin where a plane across the fuselage cuts it there. The skin of a
  // straight fuselage has few points of its own, so the triangles are cut rather than points picked.
  const cut = [];                                   // x0, y0, x1, y1 per piece of outline
  for (const p of painted) {
    const a = p.geom.attributes.position.array, ix = p.geom.index ? p.geom.index.array : null;
    const n = ix ? ix.length : a.length / 3;
    for (let t = 0; t < n; t += 3) {
      const v = [0, 1, 2].map(k => (ix ? ix[t + k] : t + k) * 3);
      const pts = [];
      for (let k = 0; k < 3; k++) {
        const i = v[k], j = v[(k + 1) % 3], da = a[i + 2] - zs, db = a[j + 2] - zs;
        if ((da < 0) === (db < 0)) continue;
        const f = da / (da - db);
        pts.push(a[i] + (a[j] - a[i]) * f, a[i + 1] + (a[j + 1] - a[i + 1]) * f);
      }
      if (pts.length === 4) cut.push(pts[0], pts[1], pts[2], pts[3]);
    }
  }
  let top = -Infinity;
  for (let i = 0; i < cut.length; i += 2) if (Math.abs(cut[i]) < 0.6 && cut[i + 1] > top) top = cut[i + 1];
  if (!(top > -Infinity)) return null;
  // Its radius, from how wide the crown is one metre (less on a small jet) below the top.
  let chord = 0;
  const depth = 0.8;
  for (let i = 0; i < cut.length; i += 4) {
    const ya = cut[i + 1], yb = cut[i + 3], line = top - depth;
    if (Math.max(ya, yb) < line) continue;
    // widest point of this piece at or above the line
    let xa = cut[i], xb = cut[i + 2];
    if (ya < line) xa += (xb - xa) * (line - ya) / (yb - ya);
    else if (yb < line) xb += (xa - xb) * (line - yb) / (ya - yb);
    chord = Math.max(chord, Math.abs(xa), Math.abs(xb));
  }
  const radius = (chord * chord + depth * depth) / (2 * depth);
  if (!(radius > 1.0 && radius < 3.8)) return null;
  // The windows of a small jet sit higher on its side, so the name goes higher there.
  const up = (TITLE_UP + (TITLE_UP_SMALL - TITLE_UP) * Math.min(1, Math.max(0, (3.0 - radius) / 1.5))) * Math.PI / 180;
  const cy = top - radius, sin = Math.sin(up), cos = Math.cos(up);
  const spots = [];
  for (const side of [1, -1]) {
    // Outward from the middle of the section at the chosen angle, to the outermost skin it meets.
    const dx = cos * side, dy = sin;
    let best = 0, nx = dx, ny = dy;
    for (let i = 0; i < cut.length; i += 4) {
      const ex = cut[i + 2] - cut[i], ey = cut[i + 3] - cut[i + 1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const px = cut[i], py = cut[i + 1] - cy;
      const t = (px * ey - py * ex) / den, u = (px * dy - py * dx) / den;
      if (u < 0 || u > 1 || t <= best || t > radius * 1.25) continue;
      best = t;
      const l = Math.hypot(ex, ey) || 1, flip = (ey * dx - ex * dy) < 0 ? -1 : 1;
      nx = ey / l * flip; ny = -ex / l * flip;
    }
    if (best < radius * 0.6) { best = radius; nx = dx; ny = dy; }
    spots.push({ p: [dx * best, cy + dy * best, zs], n: [nx, ny, 0] });
  }
  return { spots, cap: Math.min(1.25, Math.max(0.36, radius * 0.32)) };
}
const TITLE_AT = 0.24;                     // how far back from the nose, as a share of the length
const TITLE_UP = 36, TITLE_UP_SMALL = 54;  // how far up the side, in degrees from level: wide fuselage, regional jet

function addTitle(group, region, text, tint) {
  const m = titleMaterial(text, tint);
  const h = TITLE_PX * region.cap / (TITLE_FONT * 0.72);
  for (const spot of region.spots) {
    const mesh = new THREE.Mesh(regPlane, m);
    mesh.scale.set(h * m.userData.aspect, h, 1);
    const n = new THREE.Vector3(spot.n[0], spot.n[1], spot.n[2]);
    const along = new THREE.Vector3(0, 1, 0).cross(n).normalize();
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, n.clone().cross(along), n));
    mesh.position.set(spot.p[0], spot.p[1], spot.p[2]).addScaledVector(n, 0.04);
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

// Airframes are most of a megabyte each. The page lets only one or two download at once, so the
// first ones arrive soon instead of all of them crawling in together.
let airframeLoads = 0, airframeLoadsMax = Infinity;
const airframeQueue = [];
export function setAirframeLoads(n) { airframeLoadsMax = n; }
export const airframesLeft = () => airframeLoads + airframeQueue.length;

function pumpAirframes() {
  while (airframeLoads < airframeLoadsMax && airframeQueue.length) {
    const [id, a] = airframeQueue.shift();
    airframeLoads++;
    fetch(new URL(index.airframes[id].file, BASE))
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then(buf => { Object.assign(a, parse(buf)); a.fin = finRegion(a.parts); a.title = titleRegion(a.parts); a.state = 2; })
      .catch(e => { a.state = 3; console.warn(`Tarmac: detailed model ${id} unavailable (${e.message}); using the simple shape`); })
      .finally(() => { airframeLoads--; pumpAirframes(); });
  }
}

function wantAirframe(id) {
  let a = airframes.get(id);
  if (!a) {
    a = { state: 1 };
    airframes.set(id, a);
    airframeQueue.push([id, a]);
    pumpAirframes();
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
  if (h.title && a.fin && a.title) addTitle(group, a.title, h.title, h.tint);
  group.userData = { key: h.key, head: a.head, gear };
  return group;
}
