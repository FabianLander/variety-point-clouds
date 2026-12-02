// Vectors in C^n, with normalize, lineAt, sphere ops.
//
// The same array of complex numbers plays two roles in this repo, and the two
// names keep the mathematics honest:
//   CVec     — an honest vector in C^n (or R^n with im = 0). Links and Milnor
//              fibers live on spheres S^{2n-1} ⊂ C^n; real systems live in R^n.
//   CPnPoint — a CVec used as homogeneous coordinates [z_0 : ... : z_{n-1}]
//              for a point of CP^{n-1} (defined up to complex scale).
import type { Complex } from './complex';
import { cAbs2, cRandn, cAdd, cMul, cScale } from './complex';
import { randn } from './random';

export type CVec = Complex[];
export type CPnPoint = CVec;

export function normalize(p: CPnPoint): CPnPoint {
  let norm2 = 0;
  for (let i = 0; i < p.length; i++) norm2 += cAbs2(p[i]);
  if (norm2 === 0) return p;
  const inv = 1 / Math.sqrt(norm2);
  return p.map((z) => cScale(z, inv));
}

export function randomDirection(dim: number): CPnPoint {
  const p: CPnPoint = new Array(dim);
  for (let i = 0; i < dim; i++) p[i] = cRandn();
  return normalize(p);
}

export function lineAt(p: CPnPoint, q: CPnPoint, t: Complex): CPnPoint {
  const out: CPnPoint = new Array(p.length);
  for (let i = 0; i < p.length; i++) out[i] = cAdd(p[i], cMul(t, q[i]));
  return out;
}

export function sphereNorm(p: CPnPoint): number {
  let norm2 = 0;
  for (const z of p) norm2 += cAbs2(z);
  return Math.sqrt(norm2);
}

export function scaleToSphere(p: CPnPoint, radius: number): CPnPoint {
  const r = sphereNorm(p);
  if (r === 0) return p;
  const s = radius / r;
  return p.map((z) => ({ re: z.re * s, im: z.im * s }));
}

export function realPoint(coords: number[]): CPnPoint {
  return coords.map((x) => ({ re: x, im: 0 }));
}

export function realDirection(dim: number): CPnPoint {
  const p: CPnPoint = new Array(dim);
  let norm2 = 0;
  for (let i = 0; i < dim; i++) {
    const x = randn();
    p[i] = { re: x, im: 0 };
    norm2 += x * x;
  }
  const inv = 1 / Math.sqrt(norm2);
  for (let i = 0; i < dim; i++) p[i] = { re: p[i].re * inv, im: 0 };
  return p;
}
