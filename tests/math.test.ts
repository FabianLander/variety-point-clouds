import { describe, it, expect } from 'vitest';
import { C, cMul, cDiv, cAbs2, cAdd } from '../src/math/complex';
import { solveReal, solveComplex } from '../src/math/linalg';
import { poly, evaluate, gradient, derivative, restrictToLine } from '../src/math/polynomial';

describe('complex arithmetic', () => {
  it('(1+i)(1-i) = 2', () => {
    const r = cMul(C(1, 1), C(1, -1));
    expect(r.re).toBeCloseTo(2, 12);
    expect(r.im).toBeCloseTo(0, 12);
  });

  it('1/i = -i', () => {
    const r = cDiv(C(1), C(0, 1));
    expect(r.re).toBeCloseTo(0, 12);
    expect(r.im).toBeCloseTo(-1, 12);
  });

  it('|3 + 4i|^2 = 25', () => {
    expect(cAbs2(C(3, 4))).toBe(25);
  });
});

describe('polynomial evaluation', () => {
  it('F = X^2 + Y^2 + Z^2 at (1,2,3) = 14', () => {
    const F = poly(3, [[2, 0, 0, 1], [0, 2, 0, 1], [0, 0, 2, 1]]);
    const r = evaluate(F, [C(1), C(2), C(3)]);
    expect(r.re).toBeCloseTo(14, 12);
    expect(r.im).toBeCloseTo(0, 12);
  });

  it('gradient of X^2 Y at (2,3,5) = (12, 4, 0)', () => {
    const F = poly(3, [[2, 1, 0, 1]]);
    const g = gradient(F, [C(2), C(3), C(5)]);
    expect(g[0].re).toBeCloseTo(12, 10);
    expect(g[1].re).toBeCloseTo(4, 10);
    expect(g[2].re).toBeCloseTo(0, 10);
  });
});

describe('symbolic differentiation', () => {
  it('d/dX of X^3 + X Y^2 is 3X^2 + Y^2', () => {
    const F = poly(2, [[3, 0, 1], [1, 2, 1]]);
    const dF = derivative(F, 0);
    // at (2, 3): 3·4 + 9 = 21
    const v = evaluate(dF, [C(2), C(3)]);
    expect(v.re).toBeCloseTo(21, 12);
    expect(v.im).toBeCloseTo(0, 12);
  });

  it('derivative of a constant (in z_k) is the zero polynomial', () => {
    const F = poly(2, [[0, 3, 1]]); // Y^3
    expect(derivative(F, 0).terms).toHaveLength(0);
  });

  it('gradient is exact on coordinate hyperplanes: grad(ZW) at (0, 5) = (5, 0)', () => {
    // The old divide-by-z_k gradient silently dropped this term at z=0.
    const F = poly(2, [[1, 1, 1]]); // Z·W
    const g = gradient(F, [C(0), C(5)]);
    expect(g[0].re).toBeCloseTo(5, 12);
    expect(g[1].re).toBeCloseTo(0, 12);
  });

  it('gradient agrees with central finite differences at random points', () => {
    // F = X^3 W + 2i X Y^2 - Y W^2 in 3 vars (X, Y, W)
    const F = poly(3, [[3, 0, 1, 1], [1, 2, 0, C(0, 2)], [0, 1, 2, -1]]);
    const h = 1e-5;
    for (let trial = 0; trial < 5; trial++) {
      const p = [C(Math.random() - 0.5, Math.random() - 0.5),
                 C(Math.random() - 0.5, Math.random() - 0.5),
                 C(Math.random() - 0.5, Math.random() - 0.5)];
      const g = gradient(F, p);
      for (let k = 0; k < 3; k++) {
        // Holomorphic derivative via real-direction central difference.
        const pp = p.map((z, i) => (i === k ? C(z.re + h, z.im) : z));
        const pm = p.map((z, i) => (i === k ? C(z.re - h, z.im) : z));
        const fp = evaluate(F, pp);
        const fm = evaluate(F, pm);
        expect(g[k].re).toBeCloseTo((fp.re - fm.re) / (2 * h), 6);
        expect(g[k].im).toBeCloseTo((fp.im - fm.im) / (2 * h), 6);
      }
    }
  });
});

describe('restrictToLine', () => {
  it('F = X^2 + Y^2 restricted to p=(1,0), q=(0,1) gives 1 + t^2', () => {
    const F = poly(2, [[2, 0, 1], [0, 2, 1]]);
    const c = restrictToLine(F, [C(1), C(0)], [C(0), C(1)]);
    expect(c.length).toBe(3);
    expect(c[0].re).toBeCloseTo(1, 12);
    expect(c[1].re).toBeCloseTo(0, 12);
    expect(c[2].re).toBeCloseTo(1, 12);
  });
});

describe('linear solves', () => {
  it('solveReal recovers a known solution', () => {
    // A = [[2,1],[1,3]], w = (1, -2) => b = (0, -5)
    const w = solveReal([[2, 1], [1, 3]], [0, -5]);
    expect(w).not.toBeNull();
    expect(w![0]).toBeCloseTo(1, 12);
    expect(w![1]).toBeCloseTo(-2, 12);
  });

  it('solveReal returns null on a singular matrix', () => {
    expect(solveReal([[1, 2], [2, 4]], [1, 2])).toBeNull();
  });

  it('solveComplex satisfies A w = b on a random well-conditioned system', () => {
    const k = 3;
    for (let trial = 0; trial < 5; trial++) {
      const A = Array.from({ length: k }, (_, i) =>
        Array.from({ length: k }, (_, j) =>
          C(Math.random() - 0.5 + (i === j ? 2 : 0), Math.random() - 0.5)));
      const b = Array.from({ length: k }, () => C(Math.random() - 0.5, Math.random() - 0.5));
      const w = solveComplex(A, b);
      expect(w).not.toBeNull();
      for (let i = 0; i < k; i++) {
        let s = C(0);
        for (let j = 0; j < k; j++) s = cAdd(s, cMul(A[i][j], w![j]));
        expect(s.re).toBeCloseTo(b[i].re, 10);
        expect(s.im).toBeCloseTo(b[i].im, 10);
      }
    }
  });

  it('solveComplex returns null on a singular matrix', () => {
    const row = [C(1, 1), C(2, -1)];
    expect(solveComplex([row, [cMul(row[0], C(3)), cMul(row[1], C(3))]], [C(1), C(2)])).toBeNull();
  });
});
