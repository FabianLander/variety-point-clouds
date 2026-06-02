// Sphere-constrained Newton sampling of V(F) intersect S^{2n-1}_eps (link of singularity) and Milnor fibers.
import type { Poly } from '../math/polynomial';
import { evaluate, gradient } from '../math/polynomial';
import type { CPnPoint } from '../math/point';
import { randomDirection, scaleToSphere } from '../math/point';
import { cAbs2 } from '../math/complex';
import {
  ACCEPT_RESIDUAL2,
  DEGEN_GRADIENT2,
  newtonSampleLoop,
  projectedNewton,
  type NewtonStepFn,
} from './_newton';

// --- Link sampler: V(F) ∩ S^{2n-1}_radius ----------------------------------

export type LinkSamplerOptions = {
  numPoints?: number;
  radius?: number;
  maxAttempts?: number;
};

/**
 * Sample the link V(F) ∩ S^{2n-1}_radius. Random points on the sphere are
 * Newton-corrected onto V(F) while being re-projected to the sphere each step.
 */
export function sampleLink(F: Poly, opts: LinkSamplerOptions = {}): CPnPoint[] {
  const radius = opts.radius ?? 1;
  const target = opts.numPoints ?? 10000;
  const maxAttempts = opts.maxAttempts ?? target * 5;

  // Newton step for solving F=0 (one complex equation): Δz = conj(∇F)·F / |∇F|².
  const step: NewtonStepFn = (z) => {
    const fz = evaluate(F, z);
    const residual2 = cAbs2(fz);
    const grad = gradient(F, z);
    let gradNorm2 = 0;
    for (const g of grad) gradNorm2 += cAbs2(g);
    if (gradNorm2 < DEGEN_GRADIENT2) return null;
    const s = 1 / gradNorm2;
    const delta: CPnPoint = grad.map((gk) => ({
      re: s * (gk.re * fz.re + gk.im * fz.im),
      im: s * (gk.re * fz.im - gk.im * fz.re),
    }));
    return { delta, residual2 };
  };

  const project = (z: CPnPoint) => scaleToSphere(z, radius);

  return newtonSampleLoop(
    { target, maxAttempts },
    () => scaleToSphere(randomDirection(F.numVars), radius),
    (start) => projectedNewton(start, step, project),
    (corrected) => cAbs2(evaluate(F, corrected)) < ACCEPT_RESIDUAL2,
  );
}

// --- Milnor fiber sampler: {z ∈ S_radius : arg(F(z)) = θ} ------------------

export type FiberSamplerOptions = {
  numPoints?: number;
  radius?: number;
  theta?: number;
  maxAttempts?: number;
};

/**
 * Sample the Milnor fiber arg(F(z)) = θ on the sphere of given radius.
 * Enforces one real equation g := Im(e^{-iθ}F) = 0 via projected Newton,
 * and filters to keep only the correct ray (Re(e^{-iθ}F) > 0).
 */
export function sampleFiber(F: Poly, opts: FiberSamplerOptions = {}): CPnPoint[] {
  const radius = opts.radius ?? 1;
  const theta = opts.theta ?? 0;
  const target = opts.numPoints ?? 10000;
  const maxAttempts = opts.maxAttempts ?? target * 5;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Newton step for solving g = Im(e^{-iθ}F) = 0 (one real equation).
  // ∂g/∂(re zₖ) = cosθ · Im(∂F/∂zₖ) − sinθ · Re(∂F/∂zₖ)
  // ∂g/∂(im zₖ) = cosθ · Re(∂F/∂zₖ) + sinθ · Im(∂F/∂zₖ)
  const step: NewtonStepFn = (z) => {
    const fz = evaluate(F, z);
    const g = cosT * fz.im - sinT * fz.re;
    const residual2 = g * g;
    const grad = gradient(F, z);
    let gradNorm2 = 0;
    const dg: Array<{ dgRe: number; dgIm: number }> = new Array(z.length);
    for (let k = 0; k < z.length; k++) {
      const dgRe = cosT * grad[k].im - sinT * grad[k].re;
      const dgIm = cosT * grad[k].re + sinT * grad[k].im;
      gradNorm2 += dgRe * dgRe + dgIm * dgIm;
      dg[k] = { dgRe, dgIm };
    }
    if (gradNorm2 < DEGEN_GRADIENT2) return null;
    const s = g / gradNorm2;
    const delta: CPnPoint = dg.map(({ dgRe, dgIm }) => ({ re: s * dgRe, im: s * dgIm }));
    return { delta, residual2 };
  };

  const project = (z: CPnPoint) => scaleToSphere(z, radius);

  return newtonSampleLoop(
    { target, maxAttempts },
    () => scaleToSphere(randomDirection(F.numVars), radius),
    (start) => projectedNewton(start, step, project),
    (corrected) => {
      const fz = evaluate(F, corrected);
      const g = cosT * fz.im - sinT * fz.re;
      if (g * g > ACCEPT_RESIDUAL2) return false;
      // Correct ray (Re(e^{-iθ}F) > 0), not the antipodal one.
      return cosT * fz.re + sinT * fz.im > 0;
    },
  );
}
