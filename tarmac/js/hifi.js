// Detailed airframes converted from FlightGear community aircraft (GPL, see models/README.md) by
// tools/fg_models.py. Each airframe and each texture is downloaded once, on first use. Everything
// here is optional: when a type has no model, or a file is missing or still loading, the caller keeps
// the code-drawn shape from aircraft.js.
import * as THREE from 'three';
import { airlineOf } from './aircraft.js';

const BASE = new URL('../models/', import.meta.url);
const MAGIC = 0x4c444d54;                 // "TMDL"

let index = null;
let indexState = 0;                       // 0 not asked, 1 loading, 2 ready, 3 unavailable
const airframes = new Map();              // id -> { state, head, parts }
const textures = new Map();               // file -> { state, tex }
const materials = new Map();
const loader = new THREE.TextureLoader();

// Operators flying under a larger airline's colours.
const PAINTED_AS = { ENY: 'AAL', JIA: 'AAL', PDT: 'AAL', EDV: 'DAL', ASH: 'UAL', GJS: 'UAL', QXE: 'ASA', ROU: 'ACA', JZA: 'ACA' };

function loadIndex() {
  indexState = 1;
  fetch(new URL('index.json', BASE)).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then(j => { index = j; indexState = 2; })
    .catch(() => { indexState = 3; });
}

// Which model and livery an aircraft would get: { id, livery, files } or null.
export function hifiFor(info) {
  if (indexState === 0) loadIndex();
  if (indexState !== 2 || !info) return null;
  const id = index.types[(info.t || '').toUpperCase()];
  const af = id && index.airframes[id];
  if (!af) return null;
  const code = airlineOf(info.flight);
  const liveries = af.liveries || {};
  const livery = liveries[code] ? code : liveries[PAINTED_AS[code]] ? PAINTED_AS[code] : 'default';
  return { id, livery, files: liveries[livery] || {}, key: `${id}|${livery}` };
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
      .then(buf => { Object.assign(a, parse(buf)); a.state = 2; })
      .catch(e => { a.state = 3; console.warn(`Tarmac: detailed model ${id} unavailable (${e.message}); using the simple shape`); });
  }
  return a;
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

function material(def, file) {
  const key = `${file || ''}|${def.color ? def.color.join(',') : 'v'}|${def.glass ? 'g' : ''}${def.two ? '2' : ''}`;
  let m = materials.get(key);
  if (!m) {
    // Same lighting model as the code-drawn airframes (aircraft.js lambert()), so day, dusk and night match.
    m = new THREE.MeshLambertMaterial({ side: def.two ? THREE.DoubleSide : THREE.FrontSide, vertexColors: !def.color });
    if (def.color) m.color.setRGB(def.color[0], def.color[1], def.color[2], THREE.SRGBColorSpace);
    if (file) m.map = textures.get(file).tex;
    // Window panes lie flush with the skin around them; draw them a hair behind so the two do not flicker.
    if (def.glass) { m.polygonOffset = true; m.polygonOffsetFactor = 2; m.polygonOffsetUnits = 4; }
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
    const mesh = new THREE.Mesh(p.geom, material(p.def, fileOf(p.def)));
    mesh.renderOrder = 2;
    if (p.def.gear) gear.push(mesh);
    group.add(mesh);
  }
  group.userData = { key: h.key, head: a.head, gear };
  return group;
}
