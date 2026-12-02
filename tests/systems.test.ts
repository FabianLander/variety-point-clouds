import { describe, it, expect } from 'vitest';
import { C, cAbs2 } from '../src/math/complex';
import { poly, evaluate } from '../src/math/polynomial';
import { polySystem, realFdJacobian, type ComplexSystem } from '../src/math/system';
import { adSystem, type Scalar } from '../src/math/dual';
import { sampleLink } from '../src/solvers/link';
import { sampleRealSystem } from '../src/solvers/realsystem';
import { FIG8 } from '../src/examples/fig8';

describe('polySystem', () => {
  it('evaluate and jacobian match the underlying polynomials', () => {
    // F1 = X² + YZ, F2 = XY - Z²
    const F1 = poly(3, [[2, 0, 0, 1], [0, 1, 1, 1]]);
    const F2 = poly(3, [[1, 1, 0, 1], [0, 0, 2, -1]]);
    const sys = polySystem([F1, F2]);
    const z = [C(2), C(3), C(5)];

    expect(sys.numVars).toBe(3);
    expect(sys.numEqs).toBe(2);
    const v = sys.evaluate(z);
    expect(v[0].re).toBeCloseTo(19, 12);  // 4 + 15
    expect(v[1].re).toBeCloseTo(-19, 12); // 6 - 25

    // J row 1 = (2X, Z, Y) = (4, 5, 3); row 2 = (Y, X, -2Z) = (3, 2, -10)
    const J = sys.jacobian!(z);
    expect(J[0].map((c) => c.re)).toEqual([4, 5, 3]);
    expect(J[1].map((c) => c.re)).toEqual([3, 2, -10]);
  });
});

describe('forward-mode AD (dual numbers)', () => {
  it('Jacobian of [sin(x)cos(y), y·exp(x)] is exact', () => {
    const sys = adSystem({
      numVars: 2,
      numEqs: 2,
      formula: <S,>(x: S[], k: Scalar<S>) => [
        k.mul(k.sin(x[0]), k.cos(x[1])),
        k.mul(x[1], k.exp(x[0])),
      ],
    });
    const [x, y] = [0.7, -1.3];
    const J = sys.jacobian!([x, y]);
    // Analytic: [[cos x cos y, -sin x sin y], [y e^x, e^x]] — exact, not FD-approximate.
    expect(J[0][0]).toBeCloseTo(Math.cos(x) * Math.cos(y), 14);
    expect(J[0][1]).toBeCloseTo(-Math.sin(x) * Math.sin(y), 14);
    expect(J[1][0]).toBeCloseTo(y * Math.exp(x), 14);
    expect(J[1][1]).toBeCloseTo(Math.exp(x), 14);
  });

  it('fig8: AD Jacobian agrees with finite differences (12-letter matrix words)', () => {
    const x = [0.5, -0.3, 1.1, 0.9, 1.2, 0.7];
    const Jad = FIG8.jacobian!(x);
    const Jfd = realFdJacobian({ ...FIG8, jacobian: undefined }, x);
    for (let i = 0; i < FIG8.numEqs; i++) {
      for (let j = 0; j < FIG8.numVars; j++) {
        expect(Jad[i][j]).toBeCloseTo(Jfd[i][j], 5);
      }
    }
  });

  it('fig8 samples satisfy the relations (end-to-end through the AD Jacobian)', () => {
    const pts = sampleRealSystem(FIG8, {
      numPoints: 20,
      box: FIG8.box,
      keep: FIG8.keep,
      tol: 1e-9,
      maxAttempts: 2000,
    });
    expect(pts.length).toBeGreaterThan(5);
    for (const x of pts) {
      let r2 = 0;
      for (const f of FIG8.evaluate(x)) r2 += f * f;
      expect(r2).toBeLessThan(1e-9);
    }
  });
});

describe('solvers accept closure-based complex systems', () => {
  it('sampleLink works on a black-box closure (finite-difference Jacobian)', () => {
    // Same variety as the Poly-based link test, but presented as an opaque
    // closure: F(z, w) = z² + w², no jacobian supplied.
    const sys: ComplexSystem = {
      numVars: 2,
      numEqs: 1,
      evaluate: (z) => {
        const sq = (a: { re: number; im: number }) => ({
          re: a.re * a.re - a.im * a.im,
          im: 2 * a.re * a.im,
        });
        const [a, b] = [sq(z[0]), sq(z[1])];
        return [{ re: a.re + b.re, im: a.im + b.im }];
      },
    };
    const F = poly(2, [[2, 0, 1], [0, 2, 1]]); // for checking only
    const samples = sampleLink(sys, { numPoints: 100, radius: 1 });
    expect(samples.length).toBeGreaterThan(30);
    for (const p of samples) {
      const r = Math.sqrt(p.reduce((s, z) => s + cAbs2(z), 0));
      expect(r).toBeCloseTo(1, 8);
      expect(cAbs2(evaluate(F, p))).toBeLessThan(1e-10);
    }
  });

  it('rejects multi-equation systems', () => {
    const F = poly(2, [[2, 0, 1], [0, 2, 1]]);
    expect(() => sampleLink([F, F])).toThrow(/one equation/);
  });
});
