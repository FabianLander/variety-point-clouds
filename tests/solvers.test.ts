import { describe, it, expect } from 'vitest';
import { findRoots, findRealRoots } from '../src/solvers/rootfind';
import { sampleHypersurface } from '../src/solvers/hypersurface';
import { sampleCompleteIntersection } from '../src/solvers/intersection';
import { sampleLink, sampleFiber } from '../src/solvers/link';
import { C, cAbs2 } from '../src/math/complex';
import { poly, evaluate } from '../src/math/polynomial';

describe('Durand-Kerner root finder', () => {
  it('t^2 + 1 has roots {+i, -i}', () => {
    const roots = findRoots([C(1), C(0), C(1)]);
    expect(roots).toHaveLength(2);
    const ims = roots.map((r) => r.im).sort((a, b) => a - b);
    expect(ims[0]).toBeCloseTo(-1, 6);
    expect(ims[1]).toBeCloseTo(1, 6);
    for (const r of roots) expect(Math.abs(r.re)).toBeLessThan(1e-6);
  });

  it('(t-1)(t-2)(t-3) has real roots {1, 2, 3}', () => {
    // t^3 - 6 t^2 + 11 t - 6
    const real = findRealRoots([C(-6), C(11), C(-6), C(1)]).sort((a, b) => a - b);
    expect(real).toHaveLength(3);
    expect(real[0]).toBeCloseTo(1, 6);
    expect(real[1]).toBeCloseTo(2, 6);
    expect(real[2]).toBeCloseTo(3, 6);
  });
});

describe('sampleHypersurface', () => {
  it('every sample on V(X^2 + Y^2 + Z^2) satisfies |F|^2 ~ 0', () => {
    const F = poly(3, [[2, 0, 0, 1], [0, 2, 0, 1], [0, 0, 2, 1]]);
    const samples = sampleHypersurface(F, { numPoints: 200 });
    expect(samples.length).toBeGreaterThan(100);
    for (const p of samples) {
      expect(cAbs2(evaluate(F, p))).toBeLessThan(1e-10);
    }
  });
});

describe('sampleCompleteIntersection', () => {
  it('samples on V(F_1, F_2) satisfy both equations', () => {
    // Two quadrics in CP^3 intersect generically in a smooth genus-1 curve.
    const F1 = poly(4, [[2,0,0,0,1],[0,2,0,0,1],[0,0,2,0,1],[0,0,0,2,-3]]);
    const F2 = poly(4, [[2,0,0,0,1],[0,2,0,0,-1],[0,0,2,0,2],[0,0,0,2,-2]]);
    const samples = sampleCompleteIntersection([F1, F2], { numPoints: 100 });
    expect(samples.length).toBeGreaterThan(20);
    for (const p of samples) {
      expect(cAbs2(evaluate(F1, p))).toBeLessThan(1e-10);
      expect(cAbs2(evaluate(F2, p))).toBeLessThan(1e-10);
    }
  });
});

describe('sampleCompleteIntersection: overdetermined / rank-deficient', () => {
  it('samples the twisted cubic in CP^3 (codim 2 cut by 3 quadrics)', () => {
    // V(XZ - Y², YW - Z², XW - YZ): three equations, codimension two, so
    // JJ* is singular everywhere on V. Needs the Levenberg-Marquardt damping.
    const F1 = poly(4, [[1,0,1,0,1],[0,2,0,0,-1]]);
    const F2 = poly(4, [[0,1,0,1,1],[0,0,2,0,-1]]);
    const F3 = poly(4, [[1,0,0,1,1],[0,1,1,0,-1]]);
    const samples = sampleCompleteIntersection([F1, F2, F3], { numPoints: 50 });
    expect(samples.length).toBeGreaterThan(10);
    for (const p of samples) {
      for (const F of [F1, F2, F3]) {
        expect(cAbs2(evaluate(F, p))).toBeLessThan(1e-10);
      }
    }
  });
});

describe('sampleLink', () => {
  it('samples on V(z^2 + w^2) intersect S^3: on sphere and on V(F)', () => {
    const F = poly(2, [[2, 0, 1], [0, 2, 1]]);
    const samples = sampleLink(F, { numPoints: 200, radius: 1 });
    expect(samples.length).toBeGreaterThan(50);
    for (const p of samples) {
      const r = Math.sqrt(p.reduce((s, z) => s + cAbs2(z), 0));
      expect(r).toBeCloseTo(1, 8);
      expect(cAbs2(evaluate(F, p))).toBeLessThan(1e-10);
    }
  });
});

describe('sampleFiber', () => {
  it('samples on arg(F) = theta have correct argument and lie on sphere', () => {
    const F = poly(2, [[2, 0, 1], [0, 3, 1]]);
    const theta = 0.7;
    const samples = sampleFiber(F, { numPoints: 100, radius: 1, theta });
    expect(samples.length).toBeGreaterThan(20);
    for (const p of samples) {
      const r = Math.sqrt(p.reduce((s, z) => s + cAbs2(z), 0));
      expect(r).toBeCloseTo(1, 8);
      const fz = evaluate(F, p);
      // arg(F(p)) should equal theta (mod 2π): so e^{-iθ}F should be a positive real.
      const re = Math.cos(theta) * fz.re + Math.sin(theta) * fz.im;
      const im = Math.cos(theta) * fz.im - Math.sin(theta) * fz.re;
      expect(im * im).toBeLessThan(1e-10);
      expect(re).toBeGreaterThan(0);
    }
  });
});
