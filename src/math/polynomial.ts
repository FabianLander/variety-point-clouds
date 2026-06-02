// Polynomial in n variables, as a term list. Minimal: enough for solvers.
//
// The intent is that this file stays tiny — just the `Poly` representation
// and the operations that solvers consume (`evaluate`, `gradient`,
// `restrictToLine`). The richer symbolic system (parser, symbolic
// differentiation, substitution, parametric polys for homotopy
// continuation, non-polynomial fallbacks) is planned separately; see
// docs/polynomials.md.
//
// While that work is pending, examples construct polynomials via the
// `poly()` tuple-list constructor. It's terse, it's positional, and it's
// the only public way to build a Poly here.

import type { Complex } from './complex';
import { cAdd, cMul } from './complex';
import type { CPnPoint } from './point';

export type Monomial = { exponents: number[]; coeff: Complex };
export type Poly = { numVars: number; terms: Monomial[] };

/**
 * Construct a polynomial in `numVars` variables. Each term is
 * `[e_0, e_1, ..., e_{numVars-1}, coeff]` — `numVars` exponents followed
 * by a numeric or complex coefficient.
 *
 *   poly(3, [[2,0,0,1],[0,2,0,1],[0,0,2,1]])    // X² + Y² + Z²
 *   poly(2, [[2,0,1],[0,3,1]])                  // z² + w³
 */
export function poly(
  numVars: number,
  terms: Array<[...exponents: number[], coeff: number | Complex]>,
): Poly {
  return {
    numVars,
    terms: terms.map((entry, idx) => {
      if (entry.length !== numVars + 1) {
        throw new Error(
          `poly term ${idx}: expected ${numVars + 1} entries (${numVars} exponents + coeff), got ${entry.length}`,
        );
      }
      const exponents = entry.slice(0, numVars) as number[];
      const coeff = entry[numVars];
      return {
        exponents,
        coeff: typeof coeff === 'number' ? { re: coeff, im: 0 } : coeff as Complex,
      };
    }),
  };
}

export function evaluate(F: Poly, point: CPnPoint): Complex {
  let acc: Complex = { re: 0, im: 0 };
  for (const m of F.terms) {
    let term = m.coeff;
    for (let v = 0; v < F.numVars; v++) {
      for (let a = 0; a < m.exponents[v]; a++) term = cMul(term, point[v]);
    }
    acc = cAdd(acc, term);
  }
  return acc;
}

/**
 * Holomorphic gradient (∂F/∂z_0, ..., ∂F/∂z_{n-1}) at `point`.
 *
 * TODO: replace with symbolic differentiation (see docs/polynomials.md
 * Layer 4). The current "evaluate the full monomial, then divide by z_k"
 * trick silently drops the derivative term when a coordinate is zero,
 * which is a real bug for Newton iterations that visit coordinate
 * hyperplanes.
 */
export function gradient(F: Poly, point: CPnPoint): CPnPoint {
  const n = F.numVars;
  const grad: CPnPoint = new Array(n);
  for (let k = 0; k < n; k++) grad[k] = { re: 0, im: 0 };

  for (const m of F.terms) {
    let allVars: Complex = m.coeff;
    for (let v = 0; v < n; v++) {
      for (let a = 0; a < m.exponents[v]; a++) allVars = cMul(allVars, point[v]);
    }
    for (let k = 0; k < n; k++) {
      if (m.exponents[k] === 0) continue;
      const zk = point[k];
      const zk2 = zk.re * zk.re + zk.im * zk.im;
      if (zk2 < 1e-30) continue;
      const inv = 1 / zk2;
      const dkRe = (allVars.re * zk.re + allVars.im * zk.im) * inv;
      const dkIm = (allVars.im * zk.re - allVars.re * zk.im) * inv;
      const ek = m.exponents[k];
      grad[k] = { re: grad[k].re + ek * dkRe, im: grad[k].im + ek * dkIm };
    }
  }
  return grad;
}

/**
 * Restrict F to the line {p + t·q : t ∈ C}, returning the resulting
 * univariate polynomial as a coefficient array (coeffs[i] = coeff of t^i).
 *
 * TODO: special case of polynomial substitution (see docs/polynomials.md
 * Layer 4). Will become a one-liner once `substitute` exists.
 */
export function restrictToLine(F: Poly, p: CPnPoint, q: CPnPoint): Complex[] {
  const varPolys: Complex[][] = new Array(F.numVars);
  for (let v = 0; v < F.numVars; v++) varPolys[v] = [p[v], q[v]];

  const acc: Complex[] = [{ re: 0, im: 0 }];
  for (const m of F.terms) {
    let term: Complex[] = [{ re: 1, im: 0 }];
    for (let v = 0; v < F.numVars; v++) {
      if (m.exponents[v] > 0) term = polyMul(term, polyPow(varPolys[v], m.exponents[v]));
    }
    term = polyScale(term, m.coeff);
    polyAddInPlace(acc, term);
  }
  return acc;
}

// --- private univariate-poly helpers (used by restrictToLine) ---

function polyMul(a: Complex[], b: Complex[]): Complex[] {
  const out: Complex[] = new Array(a.length + b.length - 1);
  for (let i = 0; i < out.length; i++) out[i] = { re: 0, im: 0 };
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      out[i + j] = cAdd(out[i + j], cMul(a[i], b[j]));
    }
  }
  return out;
}

function polyPow(p: Complex[], n: number): Complex[] {
  let acc: Complex[] = [{ re: 1, im: 0 }];
  for (let i = 0; i < n; i++) acc = polyMul(acc, p);
  return acc;
}

function polyAddInPlace(target: Complex[], src: Complex[]): void {
  for (let i = target.length; i < src.length; i++) target.push({ re: 0, im: 0 });
  for (let i = 0; i < src.length; i++) target[i] = cAdd(target[i], src[i]);
}

function polyScale(p: Complex[], s: Complex): Complex[] {
  return p.map((c) => cMul(c, s));
}
