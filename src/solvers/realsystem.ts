// Sampling positive-dimensional solution sets of a smooth real system F: R^n -> R^k.
//
// This is the real twin of intersection.ts: the same damped (Levenberg-
// Marquardt) Gauss-Newton step over R instead of C. The system is anything
// satisfying the RealSystem contract (math/system.ts) — symbolic, AD, or
// black-box closure with finite-difference Jacobian. The solution set
// V = F^{-1}(0) may be positive-dimensional and the system rank-deficient
// ("overdetermined": more equations than the true codimension); the
// minimum-norm step  dx = J^T (J J^T + lambda I)^{-1} F  stays well defined
// there, which is exactly where the undamped (J J^T)^{-1} step blows up.
// We cover V by random starts drawn from a box, each projected onto V.

import type { RealSystem } from '../math/system';
import { realJacobianOf } from '../math/system';
import { solveReal } from '../math/linalg';
import {
  ACCEPT_RESIDUAL2,
  CONVERGED_RESIDUAL2,
  LM_LAMBDA0,
  LM_UP,
  LM_DOWN,
  LM_MIN,
  LM_MAX,
  LM_TRIES,
  newtonSampleLoop,
} from './_newton';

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
   * Extra acceptance test on the corrected point, AND-ed with the residual
   * test. Use to keep only the part of V inside an inequality region (e.g.
   * angle bounds), since Newton may carry a point outside the start box.
   */
  keep?: (x: number[]) => boolean;
};

const DEFAULT_ITERS = 60;

function norm2(v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return s;
}

/**
 * Project a single start onto V via damped Gauss-Newton. Returns the
 * corrected point and its squared residual.
 */
function project(
  sys: RealSystem,
  start: number[],
  maxIters: number,
): { x: number[]; residual2: number } {
  const n = sys.numVars;
  const k = sys.numEqs;
  const jacOf = realJacobianOf(sys);

  let x = start.slice();
  let F = sys.evaluate(x);
  let r2 = norm2(F);
  let lambda = LM_LAMBDA0;

  for (let it = 0; it < maxIters && r2 >= CONVERGED_RESIDUAL2; it++) {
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

      const w = solveReal(A, F);
      if (!w) { lambda = Math.min(lambda * LM_UP, LM_MAX); continue; }

      // dx = J^T w, trial point x - dx.
      const xt = x.slice();
      for (let l = 0; l < n; l++) {
        let dx = 0;
        for (let i = 0; i < k; i++) dx += J[i][l] * w[i];
        xt[l] -= dx;
      }
      const Ft = sys.evaluate(xt);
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
  const tol = opts.tol ?? ACCEPT_RESIDUAL2;
  const maxIters = opts.maxIters ?? DEFAULT_ITERS;
  const keep = opts.keep;
  const { lo, hi } = opts.box;

  return newtonSampleLoop<number[]>(
    { target, maxAttempts },
    () => randomInBox(lo, hi),
    (start) => project(sys, start, maxIters).x,
    (x) => norm2(sys.evaluate(x)) < tol && (!keep || keep(x)),
  );
}
