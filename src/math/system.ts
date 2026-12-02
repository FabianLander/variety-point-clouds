// The numerical contract between variety definitions and the Newton-based
// samplers: a smooth system F: K^n → K^k presented by evaluation and
// (optionally) a Jacobian. The solution set is V = F⁻¹(0).
//
// Three ways to fulfill the contract, in decreasing order of structure:
//   polySystem(F)          — polynomials: exact Jacobian from cached symbolic
//                            derivatives (math/polynomial.ts).
//   adSystem({formula})    — closed-form non-polynomial systems (trig, exp,
//                            matrix words): exact Jacobian by forward-mode
//                            automatic differentiation (math/dual.ts).
//   a plain closure        — black-box residual: solvers fall back to a
//                            central-difference Jacobian automatically.
// Solvers never know which they were given.

import type { Complex } from './complex';
import type { CVec } from './point';
import type { Poly } from './polynomial';
import { evaluate, gradient } from './polynomial';

/** Smooth complex system F: C^n → C^k (holomorphic in each coordinate). */
export interface ComplexSystem {
  numVars: number;
  numEqs: number;
  evaluate(z: CVec): Complex[];
  /** Optional analytic Jacobian, row i = ∇F_i. Finite differences if omitted. */
  jacobian?(z: CVec): Complex[][];
}

/** Smooth real system F: R^n → R^k. */
export interface RealSystem {
  numVars: number;
  numEqs: number;
  evaluate(x: number[]): number[];
  /** Optional analytic Jacobian, row i = ∇F_i. Finite differences if omitted. */
  jacobian?(x: number[]): number[][];
}

// --- Polynomials as systems --------------------------------------------------

/** Present one polynomial or a list of them as a ComplexSystem (symbolic Jacobian). */
export function polySystem(F: Poly | Poly[]): ComplexSystem {
  const polys = Array.isArray(F) ? F : [F];
  return {
    numVars: polys[0].numVars,
    numEqs: polys.length,
    evaluate: (z) => polys.map((Fi) => evaluate(Fi, z)),
    jacobian: (z) => polys.map((Fi) => gradient(Fi, z)),
  };
}

/** Anything the complex solvers accept: a system, one Poly, or a Poly list. */
export type ComplexSystemLike = ComplexSystem | Poly | Poly[];

/** Normalize a ComplexSystemLike: polynomials get the symbolic treatment. */
export function asComplexSystem(like: ComplexSystemLike): ComplexSystem {
  if (Array.isArray(like) || 'terms' in like) return polySystem(like);
  return like;
}

// --- Finite-difference fallbacks ---------------------------------------------

const FD_H = 1e-6;

/** Central-difference Jacobian of a real system at x: k × n. */
export function realFdJacobian(sys: RealSystem, x: number[]): number[][] {
  const n = sys.numVars;
  const k = sys.numEqs;
  const J: number[][] = Array.from({ length: k }, () => new Array(n));
  const xp = x.slice();
  for (let j = 0; j < n; j++) {
    const orig = xp[j];
    xp[j] = orig + FD_H;
    const fp = sys.evaluate(xp);
    xp[j] = orig - FD_H;
    const fm = sys.evaluate(xp);
    xp[j] = orig;
    const inv = 1 / (2 * FD_H);
    for (let i = 0; i < k; i++) J[i][j] = (fp[i] - fm[i]) * inv;
  }
  return J;
}

/**
 * Central-difference Jacobian of a complex system at z: k × n. A real step h
 * in each coordinate suffices: for holomorphic F, (F(z+h) − F(z−h))/2h
 * converges to the holomorphic derivative ∂F/∂z_j.
 */
export function complexFdJacobian(sys: ComplexSystem, z: CVec): Complex[][] {
  const n = sys.numVars;
  const k = sys.numEqs;
  const J: Complex[][] = Array.from({ length: k }, () => new Array(n));
  const zp = z.map((c) => ({ ...c }));
  for (let j = 0; j < n; j++) {
    const orig = zp[j].re;
    zp[j] = { re: orig + FD_H, im: z[j].im };
    const fp = sys.evaluate(zp);
    zp[j] = { re: orig - FD_H, im: z[j].im };
    const fm = sys.evaluate(zp);
    zp[j] = { re: orig, im: z[j].im };
    const inv = 1 / (2 * FD_H);
    for (let i = 0; i < k; i++) {
      J[i][j] = { re: (fp[i].re - fm[i].re) * inv, im: (fp[i].im - fm[i].im) * inv };
    }
  }
  return J;
}

/** The system's Jacobian function: analytic if provided, finite differences otherwise. */
export function realJacobianOf(sys: RealSystem): (x: number[]) => number[][] {
  return sys.jacobian ? sys.jacobian.bind(sys) : (x) => realFdJacobian(sys, x);
}

/** The system's Jacobian function: analytic if provided, finite differences otherwise. */
export function complexJacobianOf(sys: ComplexSystem): (z: CVec) => Complex[][] {
  return sys.jacobian ? sys.jacobian.bind(sys) : (z) => complexFdJacobian(sys, z);
}
