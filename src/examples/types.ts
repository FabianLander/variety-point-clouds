// Discriminated union of the example varieties shipped in this repo.
import type { Poly } from '../math/polynomial';
import type { RealSystem } from '../math/system';

export interface HypersurfaceExample {
  kind: 'hypersurface';
  id: string;
  label: string;
  note?: string;
  F: Poly;
  defaultPoints: number;
  /** Sample the real locus V(F) ⊂ RP^n instead of V(F) ⊂ CP^n. */
  real?: boolean;
}

export interface IntersectionExample {
  kind: 'intersection';
  id: string;
  label: string;
  note?: string;
  system: Poly[];
  defaultPoints: number;
  real?: boolean;
}

/**
 * F : C^n → C with an isolated singularity at the origin. Used by the link
 * and Milnor fiber samplers (V(F) ∩ S^{2n-1}_ε and arg(F) = θ on S^{2n-1}).
 */
export interface SingularityExample {
  kind: 'singularity';
  id: string;
  label: string;
  note?: string;
  F: Poly;
}

/**
 * A smooth real system F: R^n → R^k — possibly non-polynomial (trig, exp,
 * matrix words) — whose solution set V = F⁻¹(0) lives in affine R^n, not
 * projective space. A RealSystemExample IS a RealSystem (math/system.ts),
 * so it can be handed to sampleRealSystem directly. Sampled by the
 * precompute CLI / live demos rather than the projective export pipeline.
 */
export interface RealSystemExample extends RealSystem {
  kind: 'real-system';
  /** Stable id; used as the precomputed-cloud filename (data/<id>.f32). */
  id: string;
  label: string;
  note?: string;
  /** Variable names, length numVars (used for axis labels). */
  varNames: string[];
  /** Per-variable start range for the sampler. */
  box: { lo: number[]; hi: number[] };
  /** Optional extra acceptance test (e.g. inequality region) AND-ed with the residual test. */
  keep?: (x: number[]) => boolean;
  defaultPoints: number;
}

export type Example =
  | HypersurfaceExample
  | IntersectionExample
  | SingularityExample
  | RealSystemExample;
