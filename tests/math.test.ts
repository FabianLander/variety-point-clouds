import { describe, it, expect } from 'vitest';
import { C, cMul, cDiv, cAbs2 } from '../src/math/complex';
import { poly, evaluate, gradient, restrictToLine } from '../src/math/polynomial';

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
