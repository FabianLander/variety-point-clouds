// Rank-1 Hermitian projector embedding: CP^{k-1} -> R^{k^2} via P = v v†.
import type { Complex } from '../math/complex';

export function projectorDim(k: number): number {
  return k * k;
}

export function projectorEmbed(
  v: Complex[],
  out: Float64Array,
  off: number,
): void {
  const k = v.length;
  const S = Math.SQRT2;
  let idx = off;

  for (let i = 0; i < k; i++) {
    out[idx++] = v[i].re * v[i].re + v[i].im * v[i].im;
  }

  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      out[idx++] = S * (v[i].re * v[j].re + v[i].im * v[j].im);
    }
  }

  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      out[idx++] = S * (v[i].im * v[j].re - v[i].re * v[j].im);
    }
  }
}

export function projectorEmbedNormalized(
  v: Complex[],
  out: Float64Array,
  off: number,
): void {
  let norm2 = 0;
  for (let i = 0; i < v.length; i++) {
    norm2 += v[i].re * v[i].re + v[i].im * v[i].im;
  }
  if (norm2 === 0) {
    for (let i = 0; i < v.length * v.length; i++) out[off + i] = 0;
    return;
  }
  const inv = 1 / Math.sqrt(norm2);
  const normalized: Complex[] = v.map((z) => ({
    re: z.re * inv,
    im: z.im * inv,
  }));
  projectorEmbed(normalized, out, off);
}
