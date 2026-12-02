// Forward-mode automatic differentiation over R, via dual numbers with an
// n-dimensional tangent: a Dual carries f(x) and ∇f(x) together, and each
// elementary operation applies the chain rule. No symbolic algebra, no
// finite-difference truncation error — derivatives are exact to machine
// precision because we differentiate the computation, not the formula.
//
// Usage: write a residual once as a formula over the abstract Scalar<S>
// interface, then build a RealSystem with `adSystem`. Evaluation instantiates
// the formula with plain numbers (fast); the Jacobian instantiates it with
// duals seeded along the coordinate directions. This is what makes
// non-polynomial systems (trig, exp, matrix words — e.g. examples/fig8.ts)
// first-class citizens of the Newton samplers next to symbolically
// differentiated polynomials.

import type { RealSystem } from './system';

/** The elementary operations a residual formula may use. */
export interface Scalar<S> {
  lit(v: number): S;
  add(a: S, b: S): S;
  sub(a: S, b: S): S;
  mul(a: S, b: S): S;
  div(a: S, b: S): S;
  neg(a: S): S;
  sin(a: S): S;
  cos(a: S): S;
  exp(a: S): S;
}

/** A system formula, polymorphic over the scalar it computes with. */
export type Formula = <S>(x: S[], k: Scalar<S>) => S[];

export const numbers: Scalar<number> = {
  lit: (v) => v,
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
  neg: (a) => -a,
  sin: Math.sin,
  cos: Math.cos,
  exp: Math.exp,
};

/** Dual number: value + gradient w.r.t. the n inputs. */
export type Dual = { v: number; d: Float64Array };

/** Dual-number ops for formulas of `n` variables. */
export function duals(n: number): Scalar<Dual> {
  const zip = (f: (a: number, b: number) => number, a: Float64Array, b: Float64Array) => {
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) out[i] = f(a[i], b[i]);
    return out;
  };
  const scale = (s: number, a: Float64Array) => {
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) out[i] = s * a[i];
    return out;
  };
  return {
    lit: (v) => ({ v, d: new Float64Array(n) }),
    add: (a, b) => ({ v: a.v + b.v, d: zip((x, y) => x + y, a.d, b.d) }),
    sub: (a, b) => ({ v: a.v - b.v, d: zip((x, y) => x - y, a.d, b.d) }),
    // (ab)' = a'b + ab'
    mul: (a, b) => ({
      v: a.v * b.v,
      d: zip((x, y) => x * b.v + a.v * y, a.d, b.d),
    }),
    // (a/b)' = (a'b - ab') / b²
    div: (a, b) => ({
      v: a.v / b.v,
      d: zip((x, y) => (x * b.v - a.v * y) / (b.v * b.v), a.d, b.d),
    }),
    neg: (a) => ({ v: -a.v, d: scale(-1, a.d) }),
    sin: (a) => ({ v: Math.sin(a.v), d: scale(Math.cos(a.v), a.d) }),
    cos: (a) => ({ v: Math.cos(a.v), d: scale(-Math.sin(a.v), a.d) }),
    exp: (a) => {
      const e = Math.exp(a.v);
      return { v: e, d: scale(e, a.d) };
    },
  };
}

/** Seed x_i as a dual with tangent e_i, so one formula pass yields the full Jacobian. */
function seed(x: number[]): Dual[] {
  const n = x.length;
  return x.map((xi, i) => {
    const d = new Float64Array(n);
    d[i] = 1;
    return { v: xi, d };
  });
}

/**
 * Build a RealSystem from a scalar-generic formula: plain-number evaluation,
 * exact dual-number Jacobian.
 */
export function adSystem(opts: {
  numVars: number;
  numEqs: number;
  formula: Formula;
}): RealSystem {
  const { numVars, numEqs, formula } = opts;
  const D = duals(numVars);
  return {
    numVars,
    numEqs,
    evaluate: (x) => formula(x, numbers),
    jacobian: (x) => formula(seed(x), D).map((row) => Array.from(row.d)),
  };
}
