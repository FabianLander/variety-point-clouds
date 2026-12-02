// Sphere-constrained Newton sampling of V(F) intersect S^{2n-1}_eps (link of singularity) and Milnor fibers.
//
// F is one holomorphic equation C^n -> C: a Poly (symbolic gradient) or any
// single-equation ComplexSystem (math/system.ts), e.g. a transcendental
// closure with a finite-difference Jacobian.
import type { CVec } from '../math/point';
import { randomDirection, scaleToSphere } from '../math/point';
import type { Complex } from '../math/complex';
import { cAbs2 } from '../math/complex';
import type { ComplexSystem, ComplexSystemLike } from '../math/system';
import { asComplexSystem, complexJacobianOf } from '../math/system';
import {
  ACCEPT_RESIDUAL2,
  DEGEN_GRADIENT2,
  newtonSampleLoop,
  projectedNewton,
  type NewtonStepFn,
} from './_newton';

/** Normalize to a single-equation system, with evaluate/gradient as scalars. */
function asSingleEquation(F: ComplexSystemLike): {
  sys: ComplexSystem;
  ev: (z: CVec) => Complex;
  grad: (z: CVec) => Complex[];
} {
  const sys = asComplexSystem(F);
  if (sys.numEqs !== 1) {
    throw new Error(`link/fiber sampler needs one equation, got ${sys.numEqs}`);
  }
  const jacOf = complexJacobianOf(sys);
  return { sys, ev: (z) => sys.evaluate(z)[0], grad: (z) => jacOf(z)[0] };
}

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
export function sampleLink(F: ComplexSystemLike, opts: LinkSamplerOptions = {}): CVec[] {
  const { sys, ev, grad } = asSingleEquation(F);
  const radius = opts.radius ?? 1;
  const target = opts.numPoints ?? 10000;
  const maxAttempts = opts.maxAttempts ?? target * 5;

  // Newton step for solving F=0 (one complex equation): Δz = conj(∇F)·F / |∇F|².
  const step: NewtonStepFn = (z) => {
    const fz = ev(z);
    const residual2 = cAbs2(fz);
    const g = grad(z);
    let gradNorm2 = 0;
    for (const gk of g) gradNorm2 += cAbs2(gk);
    if (gradNorm2 < DEGEN_GRADIENT2) return null;
    const s = 1 / gradNorm2;
    const delta: CVec = g.map((gk) => ({
      re: s * (gk.re * fz.re + gk.im * fz.im),
      im: s * (gk.re * fz.im - gk.im * fz.re),
    }));
    return { delta, residual2 };
  };

  const project = (z: CVec) => scaleToSphere(z, radius);

  return newtonSampleLoop(
    { target, maxAttempts },
    () => scaleToSphere(randomDirection(sys.numVars), radius),
    (start) => projectedNewton(start, step, project),
    (corrected) => cAbs2(ev(corrected)) < ACCEPT_RESIDUAL2,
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
export function sampleFiber(F: ComplexSystemLike, opts: FiberSamplerOptions = {}): CVec[] {
  const { sys, ev, grad } = asSingleEquation(F);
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
    const fz = ev(z);
    const g = cosT * fz.im - sinT * fz.re;
    const residual2 = g * g;
    const gr = grad(z);
    let gradNorm2 = 0;
    const dg: Array<{ dgRe: number; dgIm: number }> = new Array(z.length);
    for (let k = 0; k < z.length; k++) {
      const dgRe = cosT * gr[k].im - sinT * gr[k].re;
      const dgIm = cosT * gr[k].re + sinT * gr[k].im;
      gradNorm2 += dgRe * dgRe + dgIm * dgIm;
      dg[k] = { dgRe, dgIm };
    }
    if (gradNorm2 < DEGEN_GRADIENT2) return null;
    const s = g / gradNorm2;
    const delta: CVec = dg.map(({ dgRe, dgIm }) => ({ re: s * dgRe, im: s * dgIm }));
    return { delta, residual2 };
  };

  const project = (z: CVec) => scaleToSphere(z, radius);

  return newtonSampleLoop(
    { target, maxAttempts },
    () => scaleToSphere(randomDirection(sys.numVars), radius),
    (start) => projectedNewton(start, step, project),
    (corrected) => {
      const fz = ev(corrected);
      const g = cosT * fz.im - sinT * fz.re;
      if (g * g > ACCEPT_RESIDUAL2) return false;
      // Correct ray (Re(e^{-iθ}F) > 0), not the antipodal one.
      return cosT * fz.re + sinT * fz.im > 0;
    },
  );
}
