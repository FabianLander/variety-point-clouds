// Random orthonormal projection matrices for dimension reduction.

import { randn } from '../math/random';

/**
 * Random orthonormal targetDim × sourceDim projection matrix via Gram-Schmidt
 * on random Gaussian rows. Row-major Float64Array.
 *
 * Useful for projecting high-dimensional point clouds to R^3 for visualization,
 * Johnson-Lindenstrauss random projections, or initializing random rotations
 * (when sourceDim == targetDim).
 */
export function randomOrthoMatrix(sourceDim: number, targetDim: number): Float64Array {
  const m = new Float64Array(targetDim * sourceDim);
  for (let i = 0; i < targetDim * sourceDim; i++) m[i] = randn();
  for (let r = 0; r < targetDim; r++) {
    for (let s = 0; s < r; s++) {
      let dot = 0;
      for (let i = 0; i < sourceDim; i++) dot += m[r * sourceDim + i] * m[s * sourceDim + i];
      for (let i = 0; i < sourceDim; i++) m[r * sourceDim + i] -= dot * m[s * sourceDim + i];
    }
    let n2 = 0;
    for (let i = 0; i < sourceDim; i++) n2 += m[r * sourceDim + i] * m[r * sourceDim + i];
    const n = Math.sqrt(n2) || 1;
    for (let i = 0; i < sourceDim; i++) m[r * sourceDim + i] /= n;
  }
  return m;
}
