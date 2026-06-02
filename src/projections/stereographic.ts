// Stereographic projection S^3 ⊂ C^2 → R^3 from the north pole (0,0,0,1).

import type { CPnPoint } from '../math/point';

/**
 * For a point z = (z₁, z₂) ∈ S^3 ⊂ C^2 with z_k = x_k + i y_k,
 * projects from the north pole (0,0,0,1) to R^3: (x₁, y₁, x₂) / (1 - y₂).
 * Returns null if the point is too close to the north pole.
 */
export function stereographic(p: CPnPoint): [number, number, number] | null {
  if (p.length !== 2) return null;
  const x1 = p[0].re, y1 = p[0].im;
  const x2 = p[1].re, y2 = p[1].im;
  const denom = 1 - y2;
  if (Math.abs(denom) < 1e-6) return null;
  const s = 1 / denom;
  return [x1 * s, y1 * s, x2 * s];
}
