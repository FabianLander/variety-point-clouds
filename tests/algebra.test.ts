import { describe, it, expect } from 'vitest';
import { C } from '../src/math/complex';
import { poly, evaluate, derivative, restrictToLine } from '../src/math/polynomial';
import {
  vars, constant, add, mul, neg, sub, eq, pow,
  substitute, degree, equals, format, canonical,
} from '../src/math/algebra';

const randPoly = (numVars: number, maxDeg = 3, terms = 4) => {
  const gens = vars(numVars);
  let acc = constant(Math.random() - 0.5, numVars);
  for (let t = 0; t < terms; t++) {
    let term = constant(C(Math.random() - 0.5, Math.random() - 0.5), numVars);
    for (let v = 0; v < numVars; v++) {
      term = mul(term, pow(gens[v], Math.floor(Math.random() * (maxDeg + 1))));
    }
    acc = add(acc, term);
  }
  return acc;
};

describe('construction matches poly()', () => {
  it('Fermat cubic', () => {
    const [X, Y, Z] = vars(3);
    const F = add(pow(X, 3), pow(Y, 3), pow(Z, 3));
    expect(equals(F, poly(3, [[3,0,0,1],[0,3,0,1],[0,0,3,1]]))).toBe(true);
  });

  it('Weierstrass cubic via eq(lhs, rhs)', () => {
    const [X, Y, Z] = vars(3);
    const F = eq(mul(pow(Y, 2), Z), add(pow(X, 3), mul(-1, X, pow(Z, 2)), pow(Z, 3)));
    expect(equals(F, poly(3, [[0,2,1,1],[3,0,0,-1],[1,0,2,1],[0,0,3,-1]]))).toBe(true);
  });

  it('equals canonicalizes: duplicate monomials in poly() collapse', () => {
    // X^2 + X^2 should equal 2X^2
    expect(equals(poly(1, [[2, 1], [2, 1]]), poly(1, [[2, 2]]))).toBe(true);
    // X - X is the zero polynomial
    const [X] = vars(1);
    expect(canonical(sub(X, X)).terms).toHaveLength(0);
  });
});

describe('ring identities (random polynomials)', () => {
  it('distributivity: (F+G)·H = F·H + G·H', () => {
    for (let trial = 0; trial < 5; trial++) {
      const F = randPoly(3), G = randPoly(3), H = randPoly(3);
      expect(equals(mul(add(F, G), H), add(mul(F, H), mul(G, H)), 1e-12)).toBe(true);
    }
  });

  it('product rule: d(F·G) = dF·G + F·dG', () => {
    for (let trial = 0; trial < 5; trial++) {
      const F = randPoly(2), G = randPoly(2);
      for (let k = 0; k < 2; k++) {
        expect(equals(
          derivative(mul(F, G), k),
          add(mul(derivative(F, k), G), mul(F, derivative(G, k))),
          1e-12,
        )).toBe(true);
      }
    }
  });

  it('binomial: (X+Y)^4 expands correctly', () => {
    const [X, Y] = vars(2);
    const F = pow(add(X, Y), 4);
    expect(equals(F, poly(2, [[4,0,1],[3,1,4],[2,2,6],[1,3,4],[0,4,1]]))).toBe(true);
  });
});

describe('substitute', () => {
  it('evaluation commutes with substitution', () => {
    for (let trial = 0; trial < 5; trial++) {
      const F = randPoly(2);
      const s0 = randPoly(3, 2, 3);
      const s1 = randPoly(3, 2, 3);
      const G = substitute(F, [s0, s1]);
      const z = [C(0.3, -0.2), C(-0.5, 0.1), C(0.7, 0.4)];
      const direct = evaluate(F, [evaluate(s0, z), evaluate(s1, z)]);
      const composed = evaluate(G, z);
      expect(composed.re).toBeCloseTo(direct.re, 10);
      expect(composed.im).toBeCloseTo(direct.im, 10);
    }
  });

  it('agrees with restrictToLine (the optimized special case)', () => {
    const F = randPoly(3);
    const p = [C(0.2, 0.1), C(-0.4, 0.3), C(0.6, -0.5)];
    const q = [C(0.9, -0.2), C(0.3, 0.8), C(-0.1, 0.4)];
    // σ_i = p_i + t·q_i as degree-1 polys in the single variable t.
    const [t] = vars(1);
    const sigma = p.map((pi, i) => add(constant(pi, 1), mul(constant(q[i], 1), t)));
    const G = substitute(F, sigma);
    const coeffs = restrictToLine(F, p, q);
    // G's terms are sorted descending by t-exponent; compare against coeffs[i].
    for (const term of canonical(G).terms) {
      const e = term.exponents[0];
      expect(term.coeff.re).toBeCloseTo(coeffs[e].re, 10);
      expect(term.coeff.im).toBeCloseTo(coeffs[e].im, 10);
    }
  });
});

describe('degree, errors, format', () => {
  it('degree', () => {
    const [X, Y] = vars(2);
    expect(degree(add(mul(pow(X, 2), pow(Y, 3)), X))).toBe(5);
    expect(degree(constant(7, 2))).toBe(0);
  });

  it('mixed variable counts throw', () => {
    const [X] = vars(1);
    const [Y] = vars(2);
    expect(() => add(X, Y)).toThrow(/mixed variable counts/);
    expect(() => mul(2, 3)).toThrow(/at least one polynomial/);
    expect(() => pow(X, -1)).toThrow(/non-negative integer/);
    expect(() => substitute(X, [])).toThrow(/1 variables but got 0/);
  });

  it('format renders canonical ASCII', () => {
    const [X, Y, Z] = vars(3);
    const F = eq(mul(pow(Y, 2), Z), add(pow(X, 3), mul(-1, X, pow(Z, 2)), pow(Z, 3)));
    expect(format(F, ['X', 'Y', 'Z'])).toBe('-X^3 + X*Z^2 + Y^2*Z - Z^3');
    expect(format(neg(X), ['X', 'Y', 'Z'])).toBe('-X');
    expect(format(sub(X, X))).toBe('0');
    expect(format(mul(C(0, 2), X, Y), ['X', 'Y', 'Z'])).toBe('2i*X*Y');
  });
});
