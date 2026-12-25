// Trees of the city's squares (city.js): mapped trees where they stand, and others wherever the
// satellite map sees tree cover (tools/overture.py). Kinds and leaf colours vary by position. After
// Living Boston (MIT, see lib/LICENSE-living-boston.txt).
import * as THREE from 'three';

const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

// The shapes are one unit tall and one across. Normals belong to a rounded crown, pulled upward so
// the shaded side is not black; colour darkens under the crown and tells crown from trunk.
class Shape {
  constructor() { this.pos = []; this.nor = []; this.col = []; }

  add(geo, rgb, centre) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.getAttribute('position'), n = g.getAttribute('normal'), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      this.pos.push(p.getX(i), y, p.getZ(i));
      if (centre) v.set((p.getX(i) - centre[0]) * 1.6, (y - centre[1]) * 1.3 + 0.25, (p.getZ(i) - centre[2]) * 1.6).normalize(); else v.set(n.getX(i), n.getY(i), n.getZ(i));
      this.nor.push(v.x, v.y, v.z);
      const s = centre ? 0.5 + 0.5 * Math.min(1, Math.max(0, (y - 0.12) / 0.7)) : 1;
      this.col.push(rgb[0] * s, rgb[1] * s, rgb[2] * s);
    }
    return this;
  }

  // Vertices that coincide are stored once: there are many copies to draw.
  geometry() {
    const seen = new Map(), index = [], pos = [], nor = [], col = [];
    for (let i = 0; i < this.pos.length; i += 3) {
      const v = [this.pos, this.nor, this.col].map(a => a.slice(i, i + 3)), k = v.flat().map(n => Math.round(n * 500)).join();
      if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(...v[0]); nor.push(...v[1]); col.push(...v[2]); }
      index.push(seen.get(k));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(index);
    return g;
  }
}

function crown(geo) {                       // a slightly lumpy ball
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 0.86 + 0.28 * hash(Math.round(x * 50) + Math.round(z * 50) * 3, Math.round(y * 50));
    p.setXYZ(i, x * w, y * w, z * w);
  }
  return geo;
}

const trunk = s => s.add(new THREE.CylinderGeometry(0.03, 0.045, 0.32, 3, 1, true).translate(0, 0.14, 0), [0.9, 0.62, 0.5]);
const FIRS = [[-0.26, -0.22, 1, 1], [0.24, -0.26, 0.82, 0.9], [0.27, 0.22, 0.95, 1.06], [-0.2, 0.27, 0.78, 0.94], [0.01, 0.01, 0.9, 1]];      // x, z, height, shade
const SHAPES = [
  () => trunk(new Shape().add(crown(new THREE.SphereGeometry(0.5, 7, 4)).scale(1, 0.76, 1).translate(0, 0.62, 0), [1, 1, 1], [0, 0.45, 0])).geometry(),
  () => trunk(new Shape().add(new THREE.ConeGeometry(0.42, 0.9, 6, 1, true).translate(0, 0.55, 0), [1, 1, 1], [0, 0.45, 0])).geometry(),
  // Part of a wood: crowns of different height side by side, down to the ground, no trunks.
  () => {
    const s = new Shape();
    for (const [x, z, r, h, c] of [[-0.24, -0.2, 0.36, 0.92, 1], [0.25, -0.25, 0.33, 0.78, 0.86], [0.2, 0.24, 0.37, 1, 1.12], [-0.26, 0.25, 0.32, 0.84, 0.94]]) {
      s.add(crown(new THREE.SphereGeometry(1, 6, 2, x * 9, Math.PI * 2, 0, Math.PI * 0.5)).scale(r, h, r).translate(x, 0, z), [c, c, c * 0.95], [x, h * 0.3, z]);
    }
    return s.geometry();
  },
  () => {                                   // the same with conifers
    const s = new Shape();
    for (const [x, z, h, c] of FIRS) s.add(new THREE.ConeGeometry(0.25, h, 6, 1, true).translate(x, h / 2, z), [c, c, c], [x, h * 0.4, z]);
    return s.geometry();
  },
];

// The same from some way off, with about half the triangles.
const MID = [
  () => new Shape().add(new THREE.OctahedronGeometry(0.5).scale(0.95, 0.8, 0.95).translate(0, 0.56, 0), [1, 1, 1], [0, 0.4, 0]).geometry(),
  () => new Shape().add(new THREE.ConeGeometry(0.42, 0.95, 4, 1, true).translate(0, 0.5, 0), [1, 1, 1], [0, 0.45, 0]).geometry(),
  () => {
    const s = new Shape();
    for (const [x, z, r, h, c] of [[-0.22, -0.16, 0.42, 0.92, 1], [0.24, -0.2, 0.4, 0.8, 0.9], [0.02, 0.24, 0.44, 1, 1.08]]) {
      s.add(new THREE.CylinderGeometry(r * 0.45, r, h * 0.9, 5, 1, true).translate(x, h * 0.45, z), [c, c, c * 0.95], [x, h * 0.3, z]);
      s.add(new THREE.CircleGeometry(r * 0.45, 5).rotateX(-Math.PI / 2).translate(x, h * 0.9, z), [c, c, c * 0.95], [x, h * 0.3, z]);
    }
    return s.geometry();
  },
  () => {
    const s = new Shape();
    for (const [x, z, h, c] of FIRS) s.add(new THREE.ConeGeometry(0.27, h, 4, 1, true).translate(x, h / 2, z), [c, c, c], [x, h * 0.4, z]);
    return s.geometry();
  },
];

// And from afar: a wood is one lumpy dome for each clump.
const dome = (seg, lump) => {
  const g = crown(new THREE.SphereGeometry(1, seg, 2, 0.4, Math.PI * 2, 0, Math.PI * 0.5)).scale(0.5, 0.95, 0.5);
  return new Shape().add(g, [lump, lump, lump * 0.97], [0, 0.3, 0]).geometry();
};
const FAR = [MID[0], MID[1], () => dome(5, 0.97),
  () => new Shape().add(new THREE.ConeGeometry(0.5, 1, 5, 1, true).translate(0, 0.45, 0), [0.95, 0.95, 0.95], [0, 0.35, 0]).geometry()];

export const treeMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true });
let shapes = null;

// The trees of one square of the city: one mesh for each shape. `share` below 1 plants fewer.
export async function plant(d, tile, terrain, mat, conifers, share, rest) {
  shapes = shapes || [SHAPES, MID, FAR].map(set => set.map(make => make()));
  const sets = [[], [], [], []], out = [];
  for (let i = 0; i < d.tx.length; i++) {
    const x = tile.x + d.tx[i], z = tile.z + d.tz[i];
    if (share < 1 && hash(z, x) > share) continue;
    // Conifers stand together: the choice follows patches of some 200 m as well as the tree itself.
    const fir = 0.5 * hash(x, z) + 0.5 * hash(Math.round(x / 200), Math.round(z / 200)) < conifers * 0.9;
    sets[(d.tw[i] ? 2 : 0) + (fir ? 1 : 0)].push(i);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  for (const [kind, list] of sets.entries()) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(shapes[2][kind], mat, list.length), rgb = new Uint8Array(list.length * 4);
    for (let k = 0; k < list.length; k++) {
      if (k % 150 === 0) await rest();
      const i = list[k], x = tile.x + d.tx[i], z = tile.z + d.tz[i], r1 = hash(x + 0.3, z), r2 = hash(z, x + 0.7), fir = kind & 1;
      const h = d.th[i] / 10 * (fir ? 1.2 : 1) * (0.88 + 0.24 * r1);
      const across = d.tw[i] ? d.tw[i] * (1.14 + 0.22 * r2) : fir ? h * (0.34 + 0.12 * r2) : Math.min(h * (0.62 + 0.3 * r2), 14);
      m.compose(at.set(x, terrain.heightAt(x, z) - 0.4, z), q.setFromAxisAngle(up, r1 * 6.283), size.set(across, h, across * (0.9 + 0.2 * r1)));
      m.toArray(mesh.instanceMatrix.array, k * 16);
      // Kept close to how trees look in the aerial photographs.
      const c = fir ? [0.045 + 0.020 * r2, 0.095 + 0.030 * r2, 0.055 + 0.015 * r1] : [0.062 + 0.034 * r2, 0.112 + 0.045 * r1, 0.052 + 0.022 * r2];
      for (let j = 0; j < 3; j++) rgb[k * 4 + j] = Math.round(c[j] * 255);
    }
    mesh.instanceColor = new THREE.InstancedBufferAttribute(rgb, 4, true);
    mesh.userData.shapes = shapes.map(set => set[kind]);          // near, further, far
    out.push(mesh);
  }
  return out;
}
