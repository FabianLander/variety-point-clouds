// Phase-based coloring: phase01 (gauge-invariant complex phase) and hueToRgb.
import type { Complex } from './complex';

export function phase01(a: Complex, b: Complex): number {
  const re = a.re * b.re + a.im * b.im;
  const im = a.im * b.re - a.re * b.im;
  const t = Math.atan2(im, re) / (2 * Math.PI) + 0.5;
  return t - Math.floor(t);
}

export function hueToRgb(h: number, out: Float32Array, off: number): void {
  const t = h * 2 * Math.PI;
  out[off] = 0.5 + 0.5 * Math.cos(t);
  out[off + 1] = 0.5 + 0.5 * Math.cos(t - (2 * Math.PI) / 3);
  out[off + 2] = 0.5 + 0.5 * Math.cos(t - (4 * Math.PI) / 3);
}
