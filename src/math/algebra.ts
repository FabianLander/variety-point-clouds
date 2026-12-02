// Polynomial algebra on the canonical term list: construction and manipulation
// for hand-authoring and programmatic generation. See docs/polynomials.md.
//
// The representation is the existing Poly (math/polynomial.ts) — there is no
// second representation. Every operation returns a canonical term list: like
// monomials collected, exact-zero coefficients dropped, terms sorted in
// descending lexicographic order by exponent vector. Canonical form makes
// `equals(F, G)` structural and regression tests deterministic.
//
// All of this runs once, at variety-definition time; solver hot loops consume
// the same term lists they always did.

import type { Complex } from './complex';
import { cAdd, cMul, cAbs } from './complex';
import type { Poly, Monomial } from './polynomial';

/** Scalars promote to constant polynomials in the inferred variable count. */
export type PolyLike = Poly | number | Complex;

// --- canonical form ----------------------------------------------------------

function compareExponents(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return b[i] - a[i];
  }
  return 0;
}

/** Collect like monomials, drop exact zeros, sort descending-lex. */
export function canonical(F: Poly): Poly {
  const byExp = new Map<string, Monomial>();
  for (const t of F.terms) {
    const key = t.exponents.join(',');
    const seen = byExp.get(key);
    if (seen) seen.coeff = cAdd(seen.coeff, t.coeff);
    else byExp.set(key, { exponents: t.exponents.slice(), coeff: { ...t.coeff } });
  }
  const terms = [...byExp.values()]
    .filter((t) => t.coeff.re !== 0 || t.coeff.im !== 0)
    .sort((s, t) => compareExponents(s.exponents, t.exponents));
  return { numVars: F.numVars, terms };
}

// --- promotion and inference --------------------------------------------------

function isPoly(p: PolyLike): p is Poly {
  return typeof p === 'object' && 'terms' in p;
}

function toComplex(c: number | Complex): Complex {
  return typeof c === 'number' ? { re: c, im: 0 } : { ...c };
}

/** The constant polynomial c in `numVars` variables. */
export function constant(c: number | Complex, numVars: number): Poly {
  const coeff = toComplex(c);
  if (coeff.re === 0 && coeff.im === 0) return { numVars, terms: [] };
  return { numVars, terms: [{ exponents: new Array(numVars).fill(0), coeff }] };
}

function inferNumVars(op: string, args: PolyLike[]): number {
  let numVars: number | undefined;
  for (const a of args) {
    if (!isPoly(a)) continue;
    if (numVars === undefined) numVars = a.numVars;
    else if (a.numVars !== numVars) {
      throw new Error(`${op}: mixed variable counts (${numVars} and ${a.numVars})`);
    }
  }
  if (numVars === undefined) {
    throw new Error(`${op}: needs at least one polynomial argument (got only scalars)`);
  }
  return numVars;
}

function promote(p: PolyLike, numVars: number): Poly {
  return isPoly(p) ? p : constant(p, numVars);
}

// --- generators ----------------------------------------------------------------

/** The generators z_0, ..., z_{n-1} as degree-1 polynomials. */
export function vars(numVars: number): Poly[] {
  return Array.from({ length: numVars }, (_, i) => {
    const exponents = new Array(numVars).fill(0);
    exponents[i] = 1;
    return { numVars, terms: [{ exponents, coeff: { re: 1, im: 0 } }] };
  });
}

// --- ring operations -------------------------------------------------------------

export function add(...terms: PolyLike[]): Poly {
  const numVars = inferNumVars('add', terms);
  const all: Monomial[] = [];
  for (const t of terms) all.push(...promote(t, numVars).terms);
  return canonical({ numVars, terms: all });
}

function mul2(a: Poly, b: Poly): Poly {
  const terms: Monomial[] = [];
  for (const s of a.terms) {
    for (const t of b.terms) {
      terms.push({
        exponents: s.exponents.map((e, i) => e + t.exponents[i]),
        coeff: cMul(s.coeff, t.coeff),
      });
    }
  }
  return canonical({ numVars: a.numVars, terms });
}

export function mul(...factors: PolyLike[]): Poly {
  const numVars = inferNumVars('mul', factors);
  return factors.map((f) => promote(f, numVars)).reduce(mul2);
}

export function neg(p: Poly): Poly {
  return mul(-1, p);
}

/** a − b. */
export function sub(a: PolyLike, b: PolyLike): Poly {
  const numVars = inferNumVars('sub', [a, b]);
  return add(promote(a, numVars), mul(-1, promote(b, numVars)));
}

/** lhs − rhs, named so a definition reads the way the equation is written. */
export const eq = sub;

export function pow(p: Poly, e: number): Poly {
  if (!Number.isInteger(e) || e < 0) {
    throw new Error(`pow: exponent must be a non-negative integer, got ${e}`);
  }
  let acc = constant(1, p.numVars);
  for (let i = 0; i < e; i++) acc = mul2(acc, p);
  return acc;
}

// --- manipulation ------------------------------------------------------------------

/**
 * Substitute z_i ↦ sigma[i]: the polynomial F(σ_0, ..., σ_{n-1}) in the
 * σ's common variables. Subsumes line restriction, Veronese pull-backs,
 * and coordinate changes.
 */
export function substitute(F: Poly, sigma: Poly[]): Poly {
  if (sigma.length !== F.numVars) {
    throw new Error(`substitute: F has ${F.numVars} variables but got ${sigma.length} substitutions`);
  }
  const m = inferNumVars('substitute', sigma);
  const terms: Monomial[] = [];
  for (const t of F.terms) {
    let prod = constant(t.coeff, m);
    for (let i = 0; i < F.numVars; i++) {
      if (t.exponents[i] > 0) prod = mul2(prod, pow(promote(sigma[i], m), t.exponents[i]));
    }
    terms.push(...prod.terms);
  }
  return canonical({ numVars: m, terms });
}

/** Maximum total degree (0 for constants; 0 for the zero polynomial too). */
export function degree(F: Poly): number {
  let d = 0;
  for (const t of F.terms) {
    let s = 0;
    for (const e of t.exponents) s += e;
    if (s > d) d = s;
  }
  return d;
}

/** Structural equality of canonical forms, coefficient-wise within tol. */
export function equals(F: Poly, G: Poly, tol = 0): boolean {
  if (F.numVars !== G.numVars) return false;
  const a = canonical(F).terms;
  const b = canonical(G).terms;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (compareExponents(a[i].exponents, b[i].exponents) !== 0) return false;
    const d = { re: a[i].coeff.re - b[i].coeff.re, im: a[i].coeff.im - b[i].coeff.im };
    if (cAbs(d) > tol) return false;
  }
  return true;
}

// --- display ---------------------------------------------------------------------------

function formatCoeff(c: Complex): string {
  if (c.im === 0) return String(c.re);
  if (c.re === 0) return `${c.im}i`;
  return `(${c.re}${c.im < 0 ? '-' : '+'}${Math.abs(c.im)}i)`;
}

/**
 * ASCII rendering in canonical term order, e.g. "Y^2*Z - X^3 + X*Z^2 - Z^3".
 * Default names are z0, ..., z_{n-1}.
 */
export function format(F: Poly, names?: string[]): string {
  const C = canonical(F);
  if (C.terms.length === 0) return '0';
  const name = (i: number) => names?.[i] ?? `z${i}`;

  const parts = C.terms.map((t) => {
    const factors = t.exponents
      .map((e, i) => (e === 0 ? '' : e === 1 ? name(i) : `${name(i)}^${e}`))
      .filter(Boolean);
    const c = t.coeff;
    const isOne = c.im === 0 && Math.abs(c.re) === 1 && factors.length > 0;
    const coeff = isOne ? (c.re < 0 ? '-' : '') : formatCoeff(c);
    const sep = coeff !== '' && coeff !== '-' && factors.length > 0 ? '*' : '';
    return `${coeff}${sep}${factors.join('*')}` || '0';
  });

  return parts
    .map((p, i) => (i === 0 ? p : p.startsWith('-') ? ` - ${p.slice(1)}` : ` + ${p}`))
    .join('');
}
