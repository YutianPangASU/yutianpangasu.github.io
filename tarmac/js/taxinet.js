// The airport's runway and taxiway centrelines as a network, so that aircraft on the ground can be
// placed on the line they are following and carried along it between position reports.
import { clamp } from './geo.js';

const CELL = 50;
const cellKey = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);

export class TaxiNet {
  constructor(osm) {
    this.nodes = [];          // { x, z, adj: [edge index, ...] }
    this.edges = [];          // { a, b, x0, z0, dx, dz, len, tol }  (dx, dz: unit direction a -> b)
    this.grid = new Map();    // cell -> [edge index, ...] of every edge that passes within reach of the cell
    const ids = new Map();
    const node = p => {
      const k = p[0].toFixed(1) + ',' + p[1].toFixed(1);     // ways that meet share a point exactly
      let i = ids.get(k);
      if (i == null) { i = this.nodes.length; ids.set(k, i); this.nodes.push({ x: p[0], z: p[1], adj: [] }); }
      return i;
    };
    const add = (pts, width) => {
      // How far from the line a report may be and still belong to it: a little under half the pavement.
      const tol = clamp(width * 0.45, 5, 16);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = node(pts[i]), b = node(pts[i + 1]);
        if (a === b) continue;
        const A = this.nodes[a], B = this.nodes[b];
        const len = Math.hypot(B.x - A.x, B.z - A.z);
        const e = this.edges.length;
        this.edges.push({ a, b, x0: A.x, z0: A.z, dx: (B.x - A.x) / len, dz: (B.z - A.z) / len, len, tol });
        A.adj.push(e); B.adj.push(e);
        const c0 = Math.floor((Math.min(A.x, B.x) - tol) / CELL), c1 = Math.floor((Math.max(A.x, B.x) + tol) / CELL);
        const r0 = Math.floor((Math.min(A.z, B.z) - tol) / CELL), r1 = Math.floor((Math.max(A.z, B.z) + tol) / CELL);
        for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) {
          // a long diagonal edge covers many cells with its bounding box; keep only those it comes near
          const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
          const t = clamp((mx - A.x) * (B.x - A.x) / len + (mz - A.z) * (B.z - A.z) / len, 0, len);
          if (Math.hypot(A.x + (B.x - A.x) / len * t - mx, A.z + (B.z - A.z) / len * t - mz) > CELL * 0.71 + tol) continue;
          const k = cellKey(cx, cz);
          let list = this.grid.get(k);
          if (!list) this.grid.set(k, list = []);
          list.push(e);
        }
      }
    };
    for (const r of osm.runways || []) if (r.p && r.p.length > 1) add(r.p, r.w || 45);
    for (const t of osm.taxiways || []) if (t.p && t.p.length > 1) add(t.p, t.w || 23);
  }

  // The point on the network that a report at (x, z) belongs to, or null if it is on no line.
  // trk is the direction of travel (radians from north); a line across the direction of travel is
  // one being crossed, not followed, unless the aircraft is barely moving and the direction unknown.
  snap(x, z, trk, gs, aligned = 0.85) {
    const list = this.grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    const ux = Math.sin(trk), uz = -Math.cos(trk);
    let best = null, bestScore = Infinity;
    for (const e of list) {
      const E = this.edges[e];
      const t = clamp((x - E.x0) * E.dx + (z - E.z0) * E.dz, 0, E.len);
      const px = E.x0 + E.dx * t, pz = E.z0 + E.dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d > E.tol) continue;
      const along = Math.abs(ux * E.dx + uz * E.dz);
      if (gs > 2 && along < aligned) continue;
      const score = d + (gs > 2 ? (1 - along) * 40 : 0);
      if (score < bestScore) { bestScore = score; best = { x: px, z: pz, e, t, d, tol: E.tol, dx: E.dx, dz: E.dz }; }
    }
    return best;
  }

  // Distance from (x, z) to the nearest centreline, or Infinity if none is near.
  distance(x, z) {
    const list = this.grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    let best = Infinity;
    for (const e of list || []) {
      const E = this.edges[e];
      const t = clamp((x - E.x0) * E.dx + (z - E.z0) * E.dz, 0, E.len);
      best = Math.min(best, Math.hypot(x - E.x0 - E.dx * t, z - E.z0 - E.dz * t));
    }
    return best;
  }

  // The shortest way along the network between two snapped points, no longer than maxLen:
  // { pts: [[x, z, distance from the start], ...], len } or null.
  route(m0, m1, maxLen) {
    if (m0.e === m1.e) {
      const len = Math.abs(m1.t - m0.t);
      return len <= maxLen ? { pts: [[m0.x, m0.z, 0], [m1.x, m1.z, len]], len } : null;
    }
    const E0 = this.edges[m0.e], E1 = this.edges[m1.e];
    const cost = new Map([[E0.a, m0.t], [E0.b, E0.len - m0.t]]), from = new Map(), done = new Set();
    let best = Infinity, bestNode = -1;
    for (;;) {
      let n = -1, c = Infinity;
      for (const [k, v] of cost) if (v < c && !done.has(k)) { c = v; n = k; }
      if (n < 0 || c >= best || c > maxLen) break;
      done.add(n);
      if (n === E1.a || n === E1.b) {
        const total = c + (n === E1.a ? m1.t : E1.len - m1.t);
        if (total < best) { best = total; bestNode = n; }
      }
      for (const e of this.nodes[n].adj) {
        const E = this.edges[e], o = E.a === n ? E.b : E.a, v = c + E.len;
        if (v < (cost.get(o) ?? Infinity)) { cost.set(o, v); from.set(o, n); }
      }
    }
    if (bestNode < 0 || best > maxLen) return null;
    const chain = [];
    for (let n = bestNode; n != null; n = from.get(n)) chain.push(n);
    const pts = [[m0.x, m0.z, 0]];
    let d = 0;
    const push = (x, z) => {
      const p = pts[pts.length - 1], step = Math.hypot(x - p[0], z - p[1]);
      if (step < 0.05) return;
      d += step;
      pts.push([x, z, d]);
    };
    for (let i = chain.length - 1; i >= 0; i--) push(this.nodes[chain[i]].x, this.nodes[chain[i]].z);
    push(m1.x, m1.z);
    return pts.length > 1 ? { pts, len: d } : null;
  }
}
