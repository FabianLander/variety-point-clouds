// k-NN graph triangulation (local tangent-plane Delaunay with voting).
//
// For each point we take its k nearest neighbours, project them onto the local
// tangent plane, and 2D-Delaunay-triangulate that little neighbourhood. Every
// point thus *proposes* the triangles of its "star". A triangle is kept only if
// at least two of its three vertices proposed it — this fuses the local patches
// into one consistent surface and drops spurious connections.
//
// Unlike ball pivoting this is driven purely by nearest neighbours, so it only
// ever connects nearby points (no large bridging triangles) and adapts to
// varying point density automatically.

import { SpatialGrid } from './spatialGrid';
import type { TriMesh } from './types';

// --- minimal 2D Delaunay (Bowyer-Watson) over a small point set ---
// Returns triangles as index triples into the input coordinate array.
function delaunay2D(xy: number[], m: number): Array<[number, number, number]> {
  if (m < 3) return [];
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (let i = 0; i < m; i++) {
    const x = xy[i * 2], y = xy[i * 2 + 1];
    if (x < minx) minx = x; if (y < miny) miny = y;
    if (x > maxx) maxx = x; if (y > maxy) maxy = y;
  }
  const dmax = Math.max(maxx - minx, maxy - miny) || 1;
  const midx = (minx + maxx) / 2, midy = (miny + maxy) / 2;

  // Super-triangle vertices appended at indices m, m+1, m+2.
  const X = (i: number) => (i < m ? xy[i * 2] : superX[i - m]);
  const Y = (i: number) => (i < m ? xy[i * 2 + 1] : superY[i - m]);
  const superX = [midx - 20 * dmax, midx, midx + 20 * dmax];
  const superY = [midy - dmax, midy + 20 * dmax, midy - dmax];

  const inCircle = (a: number, b: number, c: number, p: number): boolean => {
    const ax = X(a) - X(p), ay = Y(a) - Y(p);
    const bx = X(b) - X(p), by = Y(b) - Y(p);
    const cx = X(c) - X(p), cy = Y(c) - Y(p);
    const det = (ax * ax + ay * ay) * (bx * cy - cx * by)
              - (bx * bx + by * by) * (ax * cy - cx * ay)
              + (cx * cx + cy * cy) * (ax * by - bx * ay);
    const orient = (X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a));
    return orient > 0 ? det > 0 : det < 0;
  };

  let tris: Array<[number, number, number]> = [[m, m + 1, m + 2]];
  for (let p = 0; p < m; p++) {
    const bad: Array<[number, number, number]> = [];
    const keep: Array<[number, number, number]> = [];
    for (const t of tris) {
      if (inCircle(t[0], t[1], t[2], p)) bad.push(t);
      else keep.push(t);
    }
    // Boundary of the cavity: edges used by exactly one bad triangle.
    const edgeUse = new Map<string, [number, number, number]>(); // key -> [a,b,count]
    const add = (a: number, b: number) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      const e = edgeUse.get(k);
      if (e) e[2]++; else edgeUse.set(k, [a, b, 1]);
    };
    for (const t of bad) { add(t[0], t[1]); add(t[1], t[2]); add(t[2], t[0]); }
    for (const [, e] of edgeUse) if (e[2] === 1) keep.push([e[0], e[1], p]);
    tris = keep;
  }

  // Drop triangles touching the super-triangle.
  return tris.filter((t) => t[0] < m && t[1] < m && t[2] < m);
}

export interface KnnTriangulateOptions {
  /** Neighbours per point used to build each local triangulation. */
  k?: number;
  /** Min votes (1..3) to keep a triangle. 2 = consensus (default). */
  minVotes?: number;
  /** Reject triangles with any edge longer than this (caps bridging). */
  maxEdge?: number;
}

/**
 * Triangulate a point cloud via per-point local Delaunay + voting.
 * `normals` are used only to orient triangles consistently.
 */
export function knnTriangulate(
  points: Float32Array,
  count: number,
  normals: Float32Array,
  grid: SpatialGrid,
  opts: KnnTriangulateOptions = {},
): TriMesh {
  const k = opts.k ?? 18;
  const minVotes = opts.minVotes ?? 2;
  const maxEdge2 = opts.maxEdge !== undefined ? opts.maxEdge * opts.maxEdge : Infinity;
  const votes = new Map<number, number>(); // sorted triple key -> vote count

  const triKey = (a: number, b: number, c: number): number => {
    let s0 = a, s1 = b, s2 = c;
    if (s0 > s1) { const t = s0; s0 = s1; s1 = t; }
    if (s1 > s2) { const t = s1; s1 = s2; s2 = t; }
    if (s0 > s1) { const t = s0; s0 = s1; s1 = t; }
    return (s0 * count + s1) * count + s2;
  };

  const xy: number[] = new Array(2 * (k + 1));
  for (let i = 0; i < count; i++) {
    const nn = grid.kNearest(i, k);
    if (nn.length < 2) continue;

    // Tangent basis from the point normal.
    let nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
    const nlen = Math.hypot(nx, ny, nz) || 1;
    nx /= nlen; ny /= nlen; nz /= nlen;
    // u = any unit vector perpendicular to n; v = n x u.
    let ux = 1, uy = 0, uz = 0;
    if (Math.abs(nx) > 0.9) { ux = 0; uy = 1; uz = 0; }
    let dot = ux * nx + uy * ny + uz * nz;
    ux -= dot * nx; uy -= dot * ny; uz -= dot * nz;
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;

    // Local array: index 0 = center i, then neighbours. Project to (u,v).
    const m = nn.length + 1;
    const cx = points[i * 3], cy = points[i * 3 + 1], cz = points[i * 3 + 2];
    xy[0] = 0; xy[1] = 0;
    for (let j = 0; j < nn.length; j++) {
      const g = nn[j];
      const dx = points[g * 3] - cx, dy = points[g * 3 + 1] - cy, dz = points[g * 3 + 2] - cz;
      xy[(j + 1) * 2] = dx * ux + dy * uy + dz * uz;
      xy[(j + 1) * 2 + 1] = dx * vx + dy * vy + dz * vz;
    }

    const local = delaunay2D(xy.slice(0, m * 2), m);
    for (const t of local) {
      // Keep only triangles in the star of the center (local index 0).
      if (t[0] !== 0 && t[1] !== 0 && t[2] !== 0) continue;
      const ga = t[0] === 0 ? i : nn[t[0] - 1];
      const gb = t[1] === 0 ? i : nn[t[1] - 1];
      const gc = t[2] === 0 ? i : nn[t[2] - 1];
      const key = triKey(ga, gb, gc);
      votes.set(key, (votes.get(key) ?? 0) + 1);
    }
  }

  const d2 = (a: number, b: number): number => {
    const dx = points[a * 3] - points[b * 3];
    const dy = points[a * 3 + 1] - points[b * 3 + 1];
    const dz = points[a * 3 + 2] - points[b * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  };

  // Gather candidates passing the vote threshold and the edge-length cap.
  const cands: Array<{ a: number; b: number; c: number; v: number }> = [];
  for (const [key, v] of votes) {
    if (v < minVotes) continue;
    const c = key % count;
    const b = Math.floor(key / count) % count;
    const a = Math.floor(key / (count * count));
    if (d2(a, b) > maxEdge2 || d2(b, c) > maxEdge2 || d2(c, a) > maxEdge2) continue;
    cands.push({ a, b, c, v });
  }
  // Prefer well-agreed triangles, and greedily keep the result manifold:
  // an edge may bound at most two accepted triangles.
  cands.sort((p, q) => (q.v - p.v) || (p.a - q.a) || (p.b - q.b) || (p.c - q.c));
  const edgeCount = new Map<number, number>();
  const ekey = (u: number, w: number) => (u < w ? u * count + w : w * count + u);
  const ec = (u: number, w: number) => edgeCount.get(ekey(u, w)) ?? 0;

  const triangles: number[] = [];
  for (const { a, b, c } of cands) {
    if (ec(a, b) >= 2 || ec(b, c) >= 2 || ec(c, a) >= 2) continue;
    edgeCount.set(ekey(a, b), ec(a, b) + 1);
    edgeCount.set(ekey(b, c), ec(b, c) + 1);
    edgeCount.set(ekey(c, a), ec(c, a) + 1);
    // Orient so the face normal agrees with the averaged vertex normals.
    const ax = points[a * 3], ay = points[a * 3 + 1], az = points[a * 3 + 2];
    const e1x = points[b * 3] - ax, e1y = points[b * 3 + 1] - ay, e1z = points[b * 3 + 2] - az;
    const e2x = points[c * 3] - ax, e2y = points[c * 3 + 1] - ay, e2z = points[c * 3 + 2] - az;
    const fnx = e1y * e2z - e1z * e2y, fny = e1z * e2x - e1x * e2z, fnz = e1x * e2y - e1y * e2x;
    const rnx = normals[a * 3] + normals[b * 3] + normals[c * 3];
    const rny = normals[a * 3 + 1] + normals[b * 3 + 1] + normals[c * 3 + 1];
    const rnz = normals[a * 3 + 2] + normals[b * 3 + 2] + normals[c * 3 + 2];
    if (fnx * rnx + fny * rny + fnz * rnz >= 0) triangles.push(a, b, c);
    else triangles.push(a, c, b);
  }

  // Compact to referenced vertices only.
  const remap = new Int32Array(count).fill(-1);
  const positions: number[] = [];
  const outNormals: number[] = [];
  const indices = new Uint32Array(triangles.length);
  let next = 0;
  for (let t = 0; t < triangles.length; t++) {
    const vtx = triangles[t];
    let r = remap[vtx];
    if (r === -1) {
      r = next++;
      remap[vtx] = r;
      positions.push(points[vtx * 3], points[vtx * 3 + 1], points[vtx * 3 + 2]);
      outNormals.push(normals[vtx * 3], normals[vtx * 3 + 1], normals[vtx * 3 + 2]);
    }
    indices[t] = r;
  }

  return {
    positions: new Float32Array(positions),
    indices,
    normals: new Float32Array(outNormals),
  };
}
