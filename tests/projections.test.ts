import { describe, it, expect } from 'vitest';
import { displayAxesOrthogonalTo, sliceVisibility } from '../src/projections/slice';
import { randomOrthoMatrix } from '../src/projections/randomMatrix';
import { affineChart, realAffineChart } from '../src/projections/affine';
import { C } from '../src/math/complex';

describe('displayAxesOrthogonalTo', () => {
  it('returns an orthonormal frame in the orthogonal complement of the slice normals', () => {
    const normals = [
      [0, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 0, 0],
      [0, 0, 0, 0, 0, 1],
    ];
    const axes = displayAxesOrthogonalTo(normals, 6);
    expect(axes.length).toBe(3);

    for (const a of axes) {
      for (const n of normals) {
        let d = 0;
        for (let i = 0; i < 6; i++) d += a[i] * n[i];
        expect(d).toBeCloseTo(0, 12);
      }
      let nn = 0;
      for (let i = 0; i < 6; i++) nn += a[i] * a[i];
      expect(nn).toBeCloseTo(1, 12);
    }

    for (let i = 0; i < axes.length; i++) {
      for (let j = i + 1; j < axes.length; j++) {
        let d = 0;
        for (let k = 0; k < 6; k++) d += axes[i][k] * axes[j][k];
        expect(d).toBeCloseTo(0, 12);
      }
    }
  });
});

describe('sliceVisibility', () => {
  it('a point on the slice hyperplane is fully visible (rel = 0)', () => {
    const normals = [[1, 0, 0]];
    expect(sliceVisibility([0, 5, 5], normals, [0], 0.1)).toBe(0);
  });

  it('a point beyond the slab thickness is invisible (rel < 0)', () => {
    const normals = [[1, 0, 0]];
    expect(sliceVisibility([1, 0, 0], normals, [0], 0.1)).toBe(-1);
  });
});

describe('randomOrthoMatrix', () => {
  it('rows are orthonormal', () => {
    const m = randomOrthoMatrix(5, 3);
    for (let r = 0; r < 3; r++) {
      for (let s = r; s < 3; s++) {
        let dot = 0;
        for (let i = 0; i < 5; i++) dot += m[r * 5 + i] * m[s * 5 + i];
        expect(dot).toBeCloseTo(r === s ? 1 : 0, 10);
      }
    }
  });
});

describe('affine charts', () => {
  it('affineChart returns null when the last homogeneous coordinate vanishes', () => {
    expect(affineChart([C(1), C(2), C(0)])).toBeNull();
  });

  it('realAffineChart of [a, b, c, 1] = (a, b, c)', () => {
    const r = realAffineChart([C(2), C(3), C(5), C(1)]);
    expect(r).not.toBeNull();
    if (r) {
      expect(r[0]).toBeCloseTo(2, 12);
      expect(r[1]).toBeCloseTo(3, 12);
      expect(r[2]).toBeCloseTo(5, 12);
    }
  });
});
