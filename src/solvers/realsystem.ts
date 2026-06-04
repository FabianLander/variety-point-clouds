// Sampling positive-dimensional solution sets of a smooth real system F: R^n -> R^k.
//
// Unlike the polynomial samplers in this folder, this one is closure-based: F is
// any JavaScript function (sines, cosines, exponentials, ...), so it is NOT tied
// to the `Poly` representation. The solution set V = F^{-1}(0) may be
// positive-dimensional and the system may be rank-deficient ("overdetermined":
// more equations than the true codimension). We cover V by random starts drawn
// from a box, each projected onto V by a regularized (Levenberg-Marquardt)
// Gauss-Newton step that is robust to rank deficiency.
//
// The minimum-norm step is  dx = J^T (J J^T + lambda I)^{-1} F : it stays well
// defined even where rank(J) < k, which is exactly where the plain (J J^T)^{-1}
// step used by the complete-intersection sampler breaks down.

import { newtonSampleLoop } from './_newton';

export type RealSystem = {
  numVars: number;
  numEqs: number;
  /** Residual F(x) in R^k. */
  residual: (x: number[]) => number[];
  /** Optional analytic Jacobian, k x n (row i = grad F_i). Finite differences if omitted. */
  jacobian?: (x: number[]) => number[][];
};

export type RealSampleOptions = {
  numPoints?: number;
  /** Per-variable start range; starts are drawn uniformly from [lo_j, hi_j]. */
  box: { lo: number[]; hi: number[] };
  maxAttempts?: number;
  /** A projected point is kept if |F(x)|^2 < tol. */
  tol?: number;
  /** Max Gauss-Newton iterations per start. */
  maxIters?: number;
  /**
   * Extra acceptance test on the corrected point, AND-ed with the residual test.
   * Use to keep only the part of V inside an inequality region (e.g. angle
   * bounds), since Newton may carry a point outside the start box.
   */
  keep?: (x: number[]) => boolean;
};

// --- Levenberg-Marquardt constants -----------------------------------------

const LM_LAMBDA0 = 1e-3;
const LM_UP = 3;
const LM_DOWN = 0.4;
const LM_MIN = 1e-12;
const LM_MAX = 1e8;
const LM_TRIES = 12;
const CONVERGED = 1e-26;
const DEFAULT_TOL = 1e-12;
const DEFAULT_ITERS = 60;
const FD_H = 1e-6;

// --- helpers ----------------------------------------------------------------

function norm2(v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return s;
}

/** Central-difference Jacobian of F at x: k x n. */
function fdJacobian(sys: RealSystem, x: number[]): number[][] {
  const n = sys.numVars;
  const k = sys.numEqs;
  const J: number[][] = Array.from({ length: k }, () => new Array(n));
  const xp = x.slice();
  for (let j = 0; j < n; j++) {
    const orig = xp[j];
    xp[j] = orig + FD_H;
    const fp = sys.residual(xp);
    xp[j] = orig - FD_H;
    const fm = sys.residual(xp);
    xp[j] = orig;
    const inv = 1 / (2 * FD_H);
    for (let i = 0; i < k; i++) J[i][j] = (fp[i] - fm[i]) * inv;
  }
  return J;
}

/**
 * Solve the k x k real system A w = b in place by Gaussian elimination with
 * partial pivoting. Returns null if A is numerically singular.
 */
function solveLinear(A: number[][], b: number[]): number[] | null {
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

/**
 * Project a single start onto V via regularized Gauss-Newton. Returns the
 * corrected point and its squared residual.
 */
function project(
  sys: RealSystem,
  start: number[],
  maxIters: number,
): { x: number[]; residual2: number } {
  const n = sys.numVars;
  const k = sys.numEqs;
  const jacOf = sys.jacobian ?? ((x: number[]) => fdJacobian(sys, x));

  let x = start.slice();
  let F = sys.residual(x);
  let r2 = norm2(F);
  let lambda = LM_LAMBDA0;

  for (let it = 0; it < maxIters && r2 >= CONVERGED; it++) {
    const J = jacOf(x);
    let moved = false;

    for (let t = 0; t < LM_TRIES; t++) {
      // A = J J^T + lambda I  (k x k).
      const A: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
      for (let i = 0; i < k; i++) {
        for (let j = i; j < k; j++) {
          let s = 0;
          for (let l = 0; l < n; l++) s += J[i][l] * J[j][l];
          A[i][j] = s;
          A[j][i] = s;
        }
        A[i][i] += lambda;
      }

      const w = solveLinear(A, F);
      if (!w) { lambda = Math.min(lambda * LM_UP, LM_MAX); continue; }

      // dx = J^T w, trial point x - dx.
      const xt = x.slice();
      for (let l = 0; l < n; l++) {
        let dx = 0;
        for (let i = 0; i < k; i++) dx += J[i][l] * w[i];
        xt[l] -= dx;
      }
      const Ft = sys.residual(xt);
      const r2t = norm2(Ft);

      if (r2t < r2) {
        x = xt; F = Ft; r2 = r2t;
        lambda = Math.max(lambda * LM_DOWN, LM_MIN);
        moved = true;
        break;
      }
      lambda = Math.min(lambda * LM_UP, LM_MAX);
      if (lambda >= LM_MAX) break;
    }

    if (!moved) break; // can't make progress from here
  }

  return { x, residual2: r2 };
}

function randomInBox(lo: number[], hi: number[]): number[] {
  const x = new Array(lo.length);
  for (let j = 0; j < lo.length; j++) x[j] = lo[j] + Math.random() * (hi[j] - lo[j]);
  return x;
}

/**
 * Sample the solution set V = F^{-1}(0) by projecting box-distributed random
 * starts. Returns accepted points as plain real vectors (length numVars).
 */
export function sampleRealSystem(sys: RealSystem, opts: RealSampleOptions): number[][] {
  const target = opts.numPoints ?? 10000;
  const maxAttempts = opts.maxAttempts ?? target * 10;
  const tol = opts.tol ?? DEFAULT_TOL;
  const maxIters = opts.maxIters ?? DEFAULT_ITERS;
  const keep = opts.keep;
  const { lo, hi } = opts.box;

  return newtonSampleLoop<number[]>(
    { target, maxAttempts },
    () => randomInBox(lo, hi),
    (start) => project(sys, start, maxIters).x,
    (x) => norm2(sys.residual(x)) < tol && (!keep || keep(x)),
  );
}
