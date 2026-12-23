// Trees from data/trees: mapped trees where they stand, and an even scatter over mapped woods and
// parks (tools/overture.py). Kinds, sizes and leaf colours vary by a hash of the position. After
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

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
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
];

// `share` below 1 plants fewer: the list is in random order, so any first part is an even sample.
export function buildTrees(data, terrain, share = 1) {
  const group = new THREE.Group();
  group.name = 'trees';
  const t = data.t, n = Math.floor(t.length / 3 * share), BLOCK = 3300;
  // One mesh for each shape in each block of ground, so blocks out of view are not drawn.
  const sets = new Map();
  for (let i = 0; i < n; i++) {
    const x = t[i * 3], z = t[i * 3 + 1], kind = t[i * 3 + 2] > 100 ? 2 : hash(x, z) > 0.8 ? 1 : 0;
    const k = `${kind},${Math.round(x / BLOCK)},${Math.round(z / BLOCK)}`;
    if (!sets.has(k)) sets.set(k, { kind, list: [] });
    sets.get(k).list.push(i);
  }
  const shapes = SHAPES.map(make => make()), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), c = new THREE.Color();
  for (const { kind, list } of sets.values()) {
    const mesh = new THREE.InstancedMesh(shapes[kind], mat, list.length);
    list.forEach((i, k) => {
      const x = t[i * 3], z = t[i * 3 + 1], r1 = hash(x + 0.3, z), r2 = hash(z, x + 0.7);
      const h = (t[i * 3 + 2] % 100) * (0.88 + 0.24 * r1);
      const across = kind === 2 ? 25 + 5 * r2 : kind === 1 ? h * (0.34 + 0.12 * r2) : Math.min(h * (0.62 + 0.3 * r2), 12);
      m.compose(at.set(x, terrain.heightAt(x, z) - 0.3, z), q.setFromAxisAngle(up, r1 * 6.283), size.set(across, h, across * (0.9 + 0.2 * r1)));
      mesh.setMatrixAt(k, m);
      // Kept close to how trees look in the aerial photographs.
      if (kind === 1) c.setRGB(0.045 + 0.020 * r2, 0.095 + 0.030 * r2, 0.055 + 0.015 * r1);
      else c.setRGB(0.062 + 0.034 * r2, 0.112 + 0.045 * r1, 0.052 + 0.022 * r2);
      mesh.setColorAt(k, c);
    });
    mesh.castShadow = true;
    mesh.renderOrder = 2;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  // A machine that cannot keep up draws fewer: the same trees every time, thinned evenly.
  group.userData.thin = part => { for (const m of group.children) m.count = Math.ceil(m.instanceMatrix.count * part); };
  return group;
}
