// Per-point normal estimation for a noise-free surface sample:
//   1. For each point, fit a plane to its k nearest neighbours (PCA); the
//      smallest-eigenvalue eigenvector of the covariance is the normal.
//   2. Orient consistently by propagating sign across the k-NN graph (BFS),
//      flipping so neighbouring normals agree. Seeded outward from the
//      extreme-z point.

import { SpatialGrid } from './spatialGrid';

/** Smallest-eigenvalue eigenvector of a symmetric 3x3 matrix via Jacobi rotations. */
function smallestEigenvector(
  a00: number, a01: number, a02: number,
  a11: number, a12: number, a22: number,
): [number, number, number] {
  // Working copy of the symmetric matrix.
  let m00 = a00, m01 = a01, m02 = a02, m11 = a11, m12 = a12, m22 = a22;
  // Accumulated eigenvectors (columns of v).
  const v = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let iter = 0; iter < 24; iter++) {
    // Largest off-diagonal magnitude.
    const o01 = Math.abs(m01), o02 = Math.abs(m02), o12 = Math.abs(m12);
    let p = 0, q = 1;
    let max = o01;
    if (o02 > max) { max = o02; p = 0; q = 2; }
    if (o12 > max) { max = o12; p = 1; q = 2; }
    if (max < 1e-12) break;

    const app = p === 0 ? m00 : m11;
    const aqq = q === 1 ? m11 : m22;
    const apq = p === 0 ? (q === 1 ? m01 : m02) : m12;
    const phi = 0.5 * Math.atan2(2 * apq, aqq - app);
    const c = Math.cos(phi), s = Math.sin(phi);

    // Apply rotation J^T M J for the (p,q) plane.
    const get = (i: number, j: number): number => {
      if (i > j) [i, j] = [j, i];
      if (i === 0 && j === 0) return m00;
      if (i === 0 && j === 1) return m01;
      if (i === 0 && j === 2) return m02;
      if (i === 1 && j === 1) return m11;
      if (i === 1 && j === 2) return m12;
      return m22;
    };
    const r = 3 - p - q; // the untouched index
    const npp = c * c * get(p, p) - 2 * s * c * get(p, q) + s * s * get(q, q);
    const nqq = s * s * get(p, p) + 2 * s * c * get(p, q) + c * c * get(q, q);
    const npr = c * get(p, r) - s * get(q, r);
    const nqr = s * get(p, r) + c * get(q, r);
    const set = (i: number, j: number, val: number) => {
      if (i > j) [i, j] = [j, i];
      if (i === 0 && j === 0) m00 = val;
      else if (i === 0 && j === 1) m01 = val;
      else if (i === 0 && j === 2) m02 = val;
      else if (i === 1 && j === 1) m11 = val;
      else if (i === 1 && j === 2) m12 = val;
      else m22 = val;
    };
    set(p, p, npp); set(q, q, nqq); set(p, q, 0);
    set(p, r, npr); set(q, r, nqr);

    // Update eigenvector columns p and q.
    for (let row = 0; row < 3; row++) {
      const vp = v[row * 3 + p], vq = v[row * 3 + q];
      v[row * 3 + p] = c * vp - s * vq;
      v[row * 3 + q] = s * vp + c * vq;
    }
  }

  const eig = [m00, m11, m22];
  let mi = 0;
  if (eig[1] < eig[mi]) mi = 1;
  if (eig[2] < eig[mi]) mi = 2;
  return [v[mi], v[3 + mi], v[6 + mi]];
}

export interface NormalOptions {
  /** Neighbours used for the local plane fit. */
  k?: number;
}

/**
 * Returns a Float32Array of consistently-oriented unit normals (3 per point).
 * `grid` is reused for neighbour queries (pass one built over the same points).
 */
export function estimateNormals(
  points: Float32Array,
  count: number,
  grid: SpatialGrid,
  opts: NormalOptions = {},
): Float32Array {
  const k = opts.k ?? 16;
  const normals = new Float32Array(count * 3);
  const neighbors: number[][] = new Array(count);

  for (let i = 0; i < count; i++) {
    const nn = grid.kNearest(i, k);
    neighbors[i] = nn;
    // Covariance of the neighbourhood (include i itself).
    let cx = points[i * 3], cy = points[i * 3 + 1], cz = points[i * 3 + 2];
    let n = 1;
    for (const j of nn) { cx += points[j * 3]; cy += points[j * 3 + 1]; cz += points[j * 3 + 2]; n++; }
    cx /= n; cy /= n; cz /= n;
    let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    const accum = (px: number, py: number, pz: number) => {
      const dx = px - cx, dy = py - cy, dz = pz - cz;
      c00 += dx * dx; c01 += dx * dy; c02 += dx * dz;
      c11 += dy * dy; c12 += dy * dz; c22 += dz * dz;
    };
    accum(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
    for (const j of nn) accum(points[j * 3], points[j * 3 + 1], points[j * 3 + 2]);
    const nrm = smallestEigenvector(c00, c01, c02, c11, c12, c22);
    normals[i * 3] = nrm[0]; normals[i * 3 + 1] = nrm[1]; normals[i * 3 + 2] = nrm[2];
  }

  orientNormals(points, count, normals, neighbors);
  return normals;
}

/** BFS over the k-NN graph, flipping normals so adjacent ones agree in sign. */
function orientNormals(points: Float32Array, count: number, normals: Float32Array, neighbors: number[][]): void {
  const visited = new Uint8Array(count);
  // Seed: extreme-z point, normal pointing +z (outward for a closed surface).
  let seed = 0;
  for (let i = 1; i < count; i++) if (points[i * 3 + 2] > points[seed * 3 + 2]) seed = i;
  if (normals[seed * 3 + 2] < 0) {
    normals[seed * 3] *= -1; normals[seed * 3 + 1] *= -1; normals[seed * 3 + 2] *= -1;
  }

  // Process each connected component (the cloud may be disconnected).
  for (let start = 0; start < count; start++) {
    if (visited[start]) continue;
    visited[start] = 1;
    const queue = [start];
    while (queue.length) {
      const a = queue.pop()!;
      const nax = normals[a * 3], nay = normals[a * 3 + 1], naz = normals[a * 3 + 2];
      for (const b of neighbors[a]) {
        if (visited[b]) continue;
        visited[b] = 1;
        const dot = nax * normals[b * 3] + nay * normals[b * 3 + 1] + naz * normals[b * 3 + 2];
        if (dot < 0) {
          normals[b * 3] *= -1; normals[b * 3 + 1] *= -1; normals[b * 3 + 2] *= -1;
        }
        queue.push(b);
      }
    }
  }
}
