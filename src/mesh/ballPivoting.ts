// Ball-Pivoting Algorithm (Bernardini et al. 1999). A ball of radius r rolls
// over the points; resting on three points (with no fourth inside) emits a
// triangle, then pivots around each boundary edge to the next point. Keeps the
// original sample points as mesh vertices. Surface-only (no curves). Needs
// oriented per-point normals (see estimateNormals) and roughly uniform density.

import { SpatialGrid } from './spatialGrid';
import type { TriMesh, Vec3 } from './types';

interface Edge {
  a: number;
  b: number;
  opp: number;        // third vertex of the triangle this edge bounds
  center: Vec3;       // ball center of that triangle
  active: boolean;    // still on the processing stack
  removed: boolean;   // glued shut (interior) — ignore if popped
}

export interface BpaOptions {
  /** Ball radii, tried in ascending order. A single value is fine. */
  radii: number[];
}

const EPS = 1e-7;

export function ballPivoting(
  points: Float32Array,
  count: number,
  normals: Float32Array,
  opts: BpaOptions,
): TriMesh {
  const radii = [...opts.radii].sort((p, q) => p - q);
  const maxR = radii[radii.length - 1];
  // One grid sized to the largest ball; cell = maxR keeps neighbour scans tight.
  const grid = new SpatialGrid(points, count, Math.max(maxR, 1e-6));

  const triangles: number[] = [];
  const used = new Uint8Array(count);
  const frontDegree = new Int32Array(count);
  const frontMap = new Map<number, Edge>();
  const stack: Edge[] = [];

  // Manifold/termination guards: each triangle is emitted at most once, and an
  // undirected edge bounds at most two triangles. Without these the front can
  // re-create glued-shut edges and loop forever on non-uniform surfaces.
  const triSet = new Set<number>();
  const edgeCount = new Map<number, number>();
  const MAX_TRI = count * 10; // backstop against any remaining pathology

  const ekey = (u: number, v: number) => (u < v ? u * count + v : v * count + u);
  const ecount = (u: number, v: number) => edgeCount.get(ekey(u, v)) ?? 0;
  const triKey = (a: number, b: number, c: number): number => {
    let s0 = a, s1 = b, s2 = c;
    if (s0 > s1) { const t = s0; s0 = s1; s1 = t; }
    if (s1 > s2) { const t = s1; s1 = s2; s2 = t; }
    if (s0 > s1) { const t = s0; s0 = s1; s1 = t; }
    return (s0 * count + s1) * count + s2;
  };
  function canAddTriangle(a: number, b: number, c: number): boolean {
    if (triangles.length >= MAX_TRI * 3) return false;
    if (triSet.has(triKey(a, b, c))) return false;
    return ecount(a, b) < 2 && ecount(b, c) < 2 && ecount(c, a) < 2;
  }

  // --- small vector helpers (read points/normals by index) ---
  const px = (i: number) => points[i * 3];
  const py = (i: number) => points[i * 3 + 1];
  const pz = (i: number) => points[i * 3 + 2];

  function refNormal(i: number, j: number, k: number): Vec3 {
    let nx = normals[i * 3] + normals[j * 3] + normals[k * 3];
    let ny = normals[i * 3 + 1] + normals[j * 3 + 1] + normals[k * 3 + 1];
    let nz = normals[i * 3 + 2] + normals[j * 3 + 2] + normals[k * 3 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  /**
   * Center of a radius-r ball touching points i, j, k, on the side that
   * `ref` points to. Returns null if the circumradius exceeds r (degenerate).
   */
  function ballCenter(i: number, j: number, k: number, r: number, ref: Vec3): Vec3 | null {
    const ax = px(j) - px(i), ay = py(j) - py(i), az = pz(j) - pz(i);
    const bx = px(k) - px(i), by = py(k) - py(i), bz = pz(k) - pz(i);
    // n = a x b
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const n2 = nx * nx + ny * ny + nz * nz;
    if (n2 < EPS * EPS) return null; // collinear

    const aa = ax * ax + ay * ay + az * az;
    const bb = bx * bx + by * by + bz * bz;
    // b x n and n x a
    const bnx = by * nz - bz * ny, bny = bz * nx - bx * nz, bnz = bx * ny - by * nx;
    const nax = ny * az - nz * ay, nay = nz * ax - nx * az, naz = nx * ay - ny * ax;
    const inv = 1 / (2 * n2);
    // circumcenter relative to point i
    const ox = (aa * bnx + bb * nax) * inv;
    const oy = (aa * bny + bb * nay) * inv;
    const oz = (aa * bnz + bb * naz) * inv;
    const rc2 = ox * ox + oy * oy + oz * oz;
    if (rc2 > r * r) return null; // ball can't reach all three

    const ccx = px(i) + ox, ccy = py(i) + oy, ccz = pz(i) + oz;
    const h = Math.sqrt(Math.max(0, r * r - rc2));
    const nlen = Math.sqrt(n2);
    let nhx = nx / nlen, nhy = ny / nlen, nhz = nz / nlen;
    if (nhx * ref[0] + nhy * ref[1] + nhz * ref[2] < 0) { nhx = -nhx; nhy = -nhy; nhz = -nhz; }
    return [ccx + h * nhx, ccy + h * nhy, ccz + h * nhz];
  }

  function ballIsEmpty(c: Vec3, r: number, i: number, j: number, k: number): boolean {
    let empty = true;
    grid.forEachInRadius(c[0], c[1], c[2], r - r * 1e-4, (p) => {
      if (p !== i && p !== j && p !== k) empty = false;
    });
    return empty;
  }

  function addEdge(u: number, v: number, opp: number, center: Vec3): void {
    const oppKey = v * count + u;
    const twin = frontMap.get(oppKey);
    if (twin && !twin.removed) {
      // Glue: the opposite directed edge already exists — this edge is interior.
      twin.removed = true;
      twin.active = false;
      frontMap.delete(oppKey);
      frontDegree[twin.a]--; frontDegree[twin.b]--;
      return;
    }
    const key = u * count + v;
    if (frontMap.has(key)) return; // already present (avoid non-manifold dup)
    const e: Edge = { a: u, b: v, opp, center, active: true, removed: false };
    frontMap.set(key, e);
    frontDegree[u]++; frontDegree[v]++;
    stack.push(e);
  }

  function addTriangle(a: number, b: number, c: number, center: Vec3): void {
    triSet.add(triKey(a, b, c));
    edgeCount.set(ekey(a, b), ecount(a, b) + 1);
    edgeCount.set(ekey(b, c), ecount(b, c) + 1);
    edgeCount.set(ekey(c, a), ecount(c, a) + 1);
    triangles.push(a, b, c);
    used[a] = 1; used[b] = 1; used[c] = 1;
    addEdge(a, b, c, center);
    addEdge(b, c, a, center);
    addEdge(c, a, b, center);
  }

  /** Pivot the ball around edge e to the next point. Returns it + new ball center. */
  function pivot(e: Edge, r: number): { x: number; center: Vec3 } | null {
    const a = e.a, b = e.b;
    const mx = (px(a) + px(b)) / 2, my = (py(a) + py(b)) / 2, mz = (pz(a) + pz(b)) / 2;
    let ex = px(b) - px(a), ey = py(b) - py(a), ez = pz(b) - pz(a);
    const elen = Math.hypot(ex, ey, ez) || 1;
    ex /= elen; ey /= elen; ez /= elen;
    // Circle of valid centers: basis u (toward current center), w (pivot dir).
    let ux = e.center[0] - mx, uy = e.center[1] - my, uz = e.center[2] - mz;
    const ulen = Math.hypot(ux, uy, uz) || 1;
    ux /= ulen; uy /= ulen; uz /= ulen;
    const wx = ey * uz - ez * uy, wy = ez * ux - ex * uz, wz = ex * uy - ey * ux;

    let bestAngle = Infinity;
    let bestX = -1;
    let bestCenter: Vec3 | null = null;
    grid.forEachInRadius(mx, my, mz, 2 * r, (x) => {
      if (x === a || x === b || x === e.opp) return;
      const c = ballCenter(a, b, x, r, refNormal(a, b, x));
      if (!c) return;
      const dx = c[0] - mx, dy = c[1] - my, dz = c[2] - mz;
      const du = dx * ux + dy * uy + dz * uz;
      const dw = dx * wx + dy * wy + dz * wz;
      let ang = Math.atan2(dw, du);
      if (ang < EPS) ang += 2 * Math.PI;
      if (ang < bestAngle) { bestAngle = ang; bestX = x; bestCenter = c; }
    });
    if (bestX < 0 || !bestCenter) return null;
    return { x: bestX, center: bestCenter };
  }

  function expandFront(r: number): void {
    while (stack.length) {
      const e = stack.pop()!;
      if (e.removed || !e.active) { e.active = false; continue; }
      e.active = false; // processing now
      const hit = pivot(e, r);
      if (!hit) continue; // boundary edge for this radius
      const x = hit.x;
      // Accept a fresh point, or one still on the front (stitching). Reject
      // interior points (would create non-manifold geometry).
      if (used[x] && frontDegree[x] === 0) continue;
      // New triangle across edge (a,b) is (b, a, x): its (b,a) edge glues e shut.
      if (!canAddTriangle(e.b, e.a, x)) continue; // duplicate / would over-use an edge
      addTriangle(e.b, e.a, x, hit.center);
    }
  }

  function findSeed(r: number, from: number): number {
    for (let i = from; i < count; i++) {
      if (used[i]) continue;
      let seeded = false;
      const neigh: number[] = [];
      grid.forEachInRadius(px(i), py(i), pz(i), 2 * r, (j) => { if (j !== i) neigh.push(j); });
      for (let a = 0; a < neigh.length && !seeded; a++) {
        for (let b = a + 1; b < neigh.length && !seeded; b++) {
          const j = neigh[a], k = neigh[b];
          const ref = refNormal(i, j, k);
          if (!canAddTriangle(i, j, k)) continue;
          const c = ballCenter(i, j, k, r, ref);
          if (!c) continue;
          if (!ballIsEmpty(c, r, i, j, k)) continue;
          // Order so the winding normal agrees with ref.
          const nx = (py(j) - py(i)) * (pz(k) - pz(i)) - (pz(j) - pz(i)) * (py(k) - py(i));
          const ny = (pz(j) - pz(i)) * (px(k) - px(i)) - (px(j) - px(i)) * (pz(k) - pz(i));
          const nz = (px(j) - px(i)) * (py(k) - py(i)) - (py(j) - py(i)) * (px(k) - px(i));
          if (nx * ref[0] + ny * ref[1] + nz * ref[2] >= 0) addTriangle(i, j, k, c);
          else addTriangle(i, k, j, c);
          seeded = true;
        }
      }
      if (seeded) return i + 1;
    }
    return -1;
  }

  for (const r of radii) {
    // Re-activate surviving front edges for the (possibly larger) ball.
    for (const e of frontMap.values()) {
      if (!e.removed && !e.active) { e.active = true; stack.push(e); }
    }
    expandFront(r);
    let from = 0;
    for (;;) {
      from = findSeed(r, from);
      if (from < 0) break;
      expandFront(r);
    }
  }

  // Rebuild a compact vertex array containing only referenced points, so the
  // OBJ isn't padded with thousands of unused samples.
  const remap = new Int32Array(count).fill(-1);
  const positions: number[] = [];
  const outNormals: number[] = [];
  const indices = new Uint32Array(triangles.length);
  let next = 0;
  for (let t = 0; t < triangles.length; t++) {
    const v = triangles[t];
    let r = remap[v];
    if (r === -1) {
      r = next++;
      remap[v] = r;
      positions.push(px(v), py(v), pz(v));
      outNormals.push(normals[v * 3], normals[v * 3 + 1], normals[v * 3 + 2]);
    }
    indices[t] = r;
  }

  return {
    positions: new Float32Array(positions),
    indices,
    normals: new Float32Array(outNormals),
  };
}
