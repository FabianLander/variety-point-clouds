// Shared Newton scaffolding for the solvers in this folder.
// Not exported outside src/solvers.

import type { CVec } from '../math/point';

// --- Tolerances and iteration limits ---

/** A point is kept in the output cloud if Σ |residual|² is below this. */
export const ACCEPT_RESIDUAL2 = 1e-12;
/** Newton inner loop breaks early if residual² is below this (machine precision). */
export const CONVERGED_RESIDUAL2 = 1e-26;
/** Newton aborts if the gradient norm² is below this (degenerate point). */
export const DEGEN_GRADIENT2 = 1e-30;
/** Default Newton iterations per sample. */
export const DEFAULT_NEWTON_ITERS = 25;

// --- Levenberg–Marquardt damping --------------------------------------------
// Shared by the damped Gauss–Newton solvers (intersection.ts over C,
// realsystem.ts over R): solve (J J* + λI) w = F, accept the step only if the
// residual decreased, and adapt λ — down when steps succeed (toward pure
// Newton), up when they fail (toward gradient descent).

/** Initial damping λ. */
export const LM_LAMBDA0 = 1e-3;
/** Multiply λ by this after a rejected step. */
export const LM_UP = 3;
/** Multiply λ by this after an accepted step. */
export const LM_DOWN = 0.4;
export const LM_MIN = 1e-12;
export const LM_MAX = 1e8;
/** Max damping adjustments per outer iteration before giving up. */
export const LM_TRIES = 12;

// --- Sample loop: random starts + Newton-correct + accept/reject -----------

/**
 * Generic Newton-from-random-starts sample loop. Generates starting points,
 * Newton-corrects each, keeps those that satisfy the acceptance predicate,
 * until `target` accepted points are collected or `maxAttempts` is reached.
 */
export function newtonSampleLoop<T>(
  opts: { target: number; maxAttempts: number },
  generate: () => T,
  correct: (start: T) => T,
  accept: (corrected: T) => boolean,
): T[] {
  const out: T[] = [];
  for (let i = 0; i < opts.maxAttempts && out.length < opts.target; i++) {
    const corrected = correct(generate());
    if (accept(corrected)) out.push(corrected);
  }
  return out;
}

// --- Projected Newton scaffold ---------------------------------------------

/**
 * One Newton step. Returns the displacement Δz to subtract from the current
 * point, along with the current squared residual. Return null if the step
 * couldn't be computed (e.g., degenerate gradient).
 */
export type NewtonStepFn = (z: CVec) => { delta: CVec; residual2: number } | null;

/**
 * Run a Newton loop with an optional projection back onto a constraint manifold
 * (e.g., the sphere) after each step. The step function does the per-iteration
 * math; this scaffold just runs the loop, checks convergence, and projects.
 */
export function projectedNewton(
  start: CVec,
  step: NewtonStepFn,
  project: (z: CVec) => CVec,
  iters: number = DEFAULT_NEWTON_ITERS,
): CVec {
  let z = start.map((c) => ({ ...c }));
  for (let it = 0; it < iters; it++) {
    const s = step(z);
    if (!s) break;
    if (s.residual2 < CONVERGED_RESIDUAL2) break;
    for (let k = 0; k < z.length; k++) {
      z[k] = { re: z[k].re - s.delta[k].re, im: z[k].im - s.delta[k].im };
    }
    z = project(z);
  }
  return z;
}

/** Identity projection (no constraint manifold). */
export const noProject = (z: CVec): CVec => z;
