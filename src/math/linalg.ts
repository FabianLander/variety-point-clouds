// Dense k×k linear solves (real and complex) by Gaussian elimination with
// partial pivoting. Used by the Newton solvers on their (damped) Gram matrices
// J J* + λI, so k = number of equations — always small. Returns null when the
// matrix is numerically singular; callers respond by increasing damping.

import type { Complex } from './complex';
import { cAbs2, cMul, cSub, cDiv } from './complex';

/** Solve the real k×k system A w = b. Returns null if A is singular. */
export function solveReal(A: number[][], b: number[]): number[] | null {
  const k = b.length;
  const aug = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < k; col++) {
    let best = col;
    let bestMag = Math.abs(aug[col][col]);
    for (let r = col + 1; r < k; r++) {
      const m = Math.abs(aug[r][col]);
      if (m > bestMag) { best = r; bestMag = m; }
    }
    if (bestMag < 1e-300) return null;
    if (best !== col) { const t = aug[col]; aug[col] = aug[best]; aug[best] = t; }
    const piv = aug[col][col];
    for (let r = col + 1; r < k; r++) {
      const f = aug[r][col] / piv;
      for (let j = col; j <= k; j++) aug[r][j] -= f * aug[col][j];
    }
  }
  const w = new Array(k);
  for (let i = k - 1; i >= 0; i--) {
    let s = aug[i][k];
    for (let j = i + 1; j < k; j++) s -= aug[i][j] * w[j];
    w[i] = s / aug[i][i];
  }
  return w;
}

/** Solve the complex k×k system A w = b. Returns null if A is singular. */
export function solveComplex(A: Complex[][], b: Complex[]): Complex[] | null {
  const k = b.length;
  const aug = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < k; col++) {
    let best = col;
    let bestMag = cAbs2(aug[col][col]);
    for (let r = col + 1; r < k; r++) {
      const m = cAbs2(aug[r][col]);
      if (m > bestMag) { best = r; bestMag = m; }
    }
    if (bestMag < 1e-300) return null;
    if (best !== col) { const t = aug[col]; aug[col] = aug[best]; aug[best] = t; }
    const piv = aug[col][col];
    for (let r = col + 1; r < k; r++) {
      const f = cDiv(aug[r][col], piv);
      for (let j = col; j <= k; j++) aug[r][j] = cSub(aug[r][j], cMul(f, aug[col][j]));
    }
  }
  const w: Complex[] = new Array(k);
  for (let i = k - 1; i >= 0; i--) {
    let s = aug[i][k];
    for (let j = i + 1; j < k; j++) s = cSub(s, cMul(aug[i][j], w[j]));
    w[i] = cDiv(s, aug[i][i]);
  }
  return w;
}
