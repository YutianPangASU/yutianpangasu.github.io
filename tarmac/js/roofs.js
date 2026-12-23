// Pitched roofs and house colours. Technique and palettes after Living Boston (MIT, see
// lib/LICENSE-living-boston.txt), rewritten for this viewer's building mesh.

const lin = c => c.map(v => Math.pow(v, 1.45));              // palette -> this mesh's colours, which are lit brighter
const HOUSE_WALL = [[.72, .69, .60], [.62, .64, .60], [.76, .72, .65], [.60, .63, .64], [.66, .56, .47], [.68, .63, .50], [.80, .79, .75], [.56, .40, .33]].map(lin);
const HOUSE_ROOF = [[.30, .28, .27], [.37, .33, .30], [.34, .35, .36], [.42, .34, .29], [.27, .27, .29], [.45, .42, .38]].map(lin);
const BLOCK_WALL = [[.60, .58, .54], [.66, .63, .57], [.54, .53, .51], [.70, .66, .58], [.58, .42, .34], [.62, .60, .57]].map(lin);
const BLOCK_ROOF = [[.60, .60, .59], [.70, .70, .69], [.50, .50, .50], [.52, .50, .47]].map(lin);
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

export const PITCHED = 200;            // added to the facade code of a pitched roof

export function colours(kind, r1, r2) {
  if (kind === 'house') return { wall: pick(HOUSE_WALL, r1), roof: pick(HOUSE_ROOF, r2) };
  return { wall: pick(BLOCK_WALL, r1), roof: pick(BLOCK_ROOF, r2) };
}

// The smallest rectangle around an outline: corners (long side first, same winding as the outline),
// long and short side, area.
export function rectangle(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.5) continue;
    const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) {
      const u = p[0] * tx + p[1] * tz, v = -p[0] * tz + p[1] * tx;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, tx, tz, u0, u1, v0, v1 };
  }
  if (!best) return null;
  const { tx, tz, u0, u1, v0, v1, area } = best;
  const at = (u, v) => [u * tx - v * tz, u * tz + v * tx];
  let c = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], a = u1 - u0, b = v1 - v0;
  if (a < b) { c = [c[1], c[2], c[3], c[0]]; [a, b] = [b, a]; }
  return { c, a, b, area };
}

// Which roof a building gets: null for a flat one, else { rise, hip, rect, inset }.
export function pitchOf(b, ring, area, small, r1, r2) {
  if (b.mh || b.part || b.rs === 'flat' || area < 40 || area > 500 || b.h < 3.2 || b.h > 13) return null;
  const mapped = b.rs === 'gabled' || b.rs === 'hipped' || b.rs === 'pyramidal';
  if (!mapped && !small) return null;
  const rect = rectangle(ring);
  if (!rect || rect.b < 3.8) return null;
  const fill = area / rect.area;
  if (fill < 0.45) return null;
  let rise = Math.min(rect.b * 0.38, b.h * 0.38, 3.6) * (0.65 + r1 * 0.35);
  rise = Math.min(rise, Math.max(0.9, b.h - 2.4));
  const hip = b.rs === 'gabled' ? 0 : b.rs === 'hipped' || r2 > 0.6 ? Math.min(0.3, rect.b / rect.a * 0.42) : b.rs === 'pyramidal' ? 0.5 : 0;
  return { rise, hip, rect, whole: fill > 0.84 };
}

function slope(sh, pts, y, rgb, code, seed) {
  // pts: three or four [x, z] with heights y; wound so that the outside is up.
  const v = pts.map((p, i) => [p[0], y[i], p[1]]);
  const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
  let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const l = Math.hypot(...n) || 1, flip = n[1] < 0;
  n = n.map(k => (flip ? -k : k) / l);
  const f = q => [q[0] + q[2], q[1], 0, code + PITCHED];
  for (let i = 1; i < v.length - 1; i++) {
    const [p, q, r] = flip ? [v[0], v[i + 1], v[i]] : [v[0], v[i], v[i + 1]];
    sh.tri(p, q, r, n, rgb, f(p), f(q), f(r), seed);
  }
}

// Draws the roof above the eaves of a building whose walls end at `eave`.
export function drawPitched(sh, pitch, ring, eave, code, wall, roof, seed, base) {
  const { rise, hip, rect } = pitch, ridge = eave + rise;
  if (pitch.whole) {
    const over = 0.35, { c, a, b } = rect;
    const ux = (c[1][0] - c[0][0]) / a, uz = (c[1][1] - c[0][1]) / a, vx = (c[2][0] - c[1][0]) / b, vz = (c[2][1] - c[1][1]) / b;
    const at = (p, du, dv) => [p[0] + ux * du + vx * dv, p[1] + uz * du + vz * dv];
    const e = [at(c[0], -over, -over), at(c[1], over, -over), at(c[2], over, over), at(c[3], -over, over)];
    const low = eave - over * rise / (b / 2);
    const m0 = [(e[0][0] + e[3][0]) / 2, (e[0][1] + e[3][1]) / 2], m1 = [(e[1][0] + e[2][0]) / 2, (e[1][1] + e[2][1]) / 2];
    const dx = m1[0] - m0[0], dz = m1[1] - m0[1];
    const r0 = [m0[0] + dx * hip, m0[1] + dz * hip], r1 = [m1[0] - dx * hip, m1[1] - dz * hip];
    slope(sh, [e[0], e[1], r1, r0], [low, low, ridge, ridge], roof, code, seed);
    slope(sh, [e[2], e[3], r0, r1], [low, low, ridge, ridge], roof, code, seed);
    if (hip > 0) {
      slope(sh, [e[1], e[2], r1], [low, low, ridge], roof, code, seed);
      slope(sh, [e[3], e[0], r0], [low, low, ridge], roof, code, seed);
    } else {
      // The wall carries on up into the gable.
      for (const [p, q, n] of [[c[1], c[2], [ux, 0, uz]], [c[3], c[0], [-ux, 0, -uz]]]) {
        const t = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const A = [p[0], eave, p[1]], B = [q[0], eave, q[1]], T = [t[0], ridge, t[1]];
        const up = (B[2] - A[2]) * n[0] - (B[0] - A[0]) * n[2] > 0;      // counter-clockwise seen from outside?
        const f = [0, 8, 0, 0];                                            // plain wall: no window cut by the slope
        sh.tri(A, up ? T : B, up ? B : T, n, wall, f, f, f, seed);
      }
    }
    return;
  }
  // An L or a T: the slope runs round the outline and meets a flat top.
  const n = ring.length, d = Math.min(rect.b * 0.24, 2.2), top = [];
  let ok = true;
  for (let i = 0; i < n; i++) {
    const p = ring[(i + n - 1) % n], q = ring[i], r = ring[(i + 1) % n];
    const l1 = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, l2 = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
    // inward normals of the two walls that meet here
    const ax = -(q[1] - p[1]) / l1, az = (q[0] - p[0]) / l1, bx = -(r[1] - q[1]) / l2, bz = (r[0] - q[0]) / l2;
    const k = 1 + ax * bx + az * bz;
    if (k < 0.35 || l1 < 0.6) ok = ok && l1 >= 0.6;
    const m = d / Math.max(k, 0.5);
    top.push([q[0] + (ax + bx) * m, q[1] + (az + bz) * m]);
  }
  // Walls shorter than the inset would cross over: then the roof stays flat.
  for (let i = 0; ok && i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], c = top[i], e = top[(i + 1) % n];
    if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) < 0) ok = false;
  }
  const y = ok ? eave + Math.min(rise, d * 0.55) : eave;
  if (ok) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    slope(sh, [ring[i], ring[j], top[j], top[i]], [eave, eave, y, y], roof, code, seed);
  }
  sh.cap(ok ? top : ring, y, y - base, code + 100, roof, seed, false);     // cap() adds 100 itself: PITCHED in all
}
