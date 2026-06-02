// Affine chart projections from CP^n / RP^n to R^3. Pure functions.

import type { CPnPoint } from '../math/point';

/**
 * Complex affine chart of CP^n: divide by last coordinate, then keep
 * (Re X₀, Im X₀, Re X₁) — three of the n complex affine coordinates.
 * Returns null if the last coordinate is essentially zero.
 */
export function affineChart(p: CPnPoint): [number, number, number] | null {
  const last = p[p.length - 1];
  const zSq = last.re * last.re + last.im * last.im;
  if (zSq < 1e-30) return null;
  const inv = 1 / zSq;
  const xRe = (p[0].re * last.re + p[0].im * last.im) * inv;
  const xIm = (p[0].im * last.re - p[0].re * last.im) * inv;
  const yRe = p.length > 1 ? (p[1].re * last.re + p[1].im * last.im) * inv : 0;
  return [xRe, xIm, yRe];
}

/**
 * Real affine chart of RP^n: divide by last coordinate, keep first 3 real coords.
 * For RP^2 the third coordinate is 0. For RP^n (n ≥ 3) keeps (X₀/Xₙ, X₁/Xₙ, X₂/Xₙ).
 */
export function realAffineChart(p: CPnPoint): [number, number, number] | null {
  const last = p[p.length - 1].re;
  if (Math.abs(last) < 1e-15) return null;
  const inv = 1 / last;
  const x = p[0].re * inv;
  const y = p[1].re * inv;
  const z = p.length > 3 ? p[2].re * inv : 0;
  return [x, y, z];
}

/**
 * Full real affine coordinates of RP^n in R^n (all n affine coords).
 */
export function realAffineCoords(p: CPnPoint): number[] | null {
  const last = p[p.length - 1].re;
  if (Math.abs(last) < 1e-15) return null;
  const inv = 1 / last;
  const out: number[] = new Array(p.length - 1);
  for (let i = 0; i < p.length - 1; i++) out[i] = p[i].re * inv;
  return out;
}

/**
 * Full complex affine coordinates of CP^n flattened to R^{2n} (Re/Im interleaved).
 */
export function complexAffineCoords(p: CPnPoint): number[] | null {
  const last = p[p.length - 1];
  const lastMag2 = last.re * last.re + last.im * last.im;
  if (lastMag2 < 1e-30) return null;
  const inv = 1 / lastMag2;
  const out: number[] = new Array(2 * (p.length - 1));
  for (let i = 0; i < p.length - 1; i++) {
    out[2 * i] = (p[i].re * last.re + p[i].im * last.im) * inv;
    out[2 * i + 1] = (p[i].im * last.re - p[i].re * last.im) * inv;
  }
  return out;
}
