// Discriminated union of the example varieties shipped in this repo.
import type { Poly } from '../math/polynomial';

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

export type Example = HypersurfaceExample | IntersectionExample | SingularityExample;
