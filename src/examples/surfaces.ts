// Surfaces in CP³ (and RP³ real loci): Fermat surfaces, Steiner.
import { vars, add, sub, mul, pow } from '../math/algebra';
import type { HypersurfaceExample } from './types';

const [X, Y, Z, W] = vars(4);

// --- Smooth Fermat surfaces ---------------------------------------------

export const FERMAT_CUBIC_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-cubic-surface',
  label: 'Fermat cubic surface  X³ + Y³ + Z³ + W³ = 0',
  note: 'Smooth cubic surface in CP³, complex dimension 2.',
  defaultPoints: 20000,
  F: add(pow(X, 3), pow(Y, 3), pow(Z, 3), pow(W, 3)),
};

export const FERMAT_QUARTIC_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quartic-surface',
  label: 'Fermat quartic surface  X⁴ + Y⁴ + Z⁴ + W⁴ = 0',
  note: 'Smooth quartic surface in CP³ (K3 surface).',
  defaultPoints: 20000,
  F: add(pow(X, 4), pow(Y, 4), pow(Z, 4), pow(W, 4)),
};

// --- Steiner surface in RP³ ---------------------------------------------

export const STEINER_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'steiner-surface',
  label: 'Steiner surface  X²Y² + Y²Z² + Z²X² - XYZW = 0',
  note: 'Classical real quartic with three pinch lines through the origin.',
  defaultPoints: 40000,
  real: true,
  F: sub(
    add(mul(pow(X, 2), pow(Y, 2)), mul(pow(Y, 2), pow(Z, 2)), mul(pow(Z, 2), pow(X, 2))),
    mul(X, Y, Z, W),
  ),
};

export const CUBIC_XYZ_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'cubic-xyz-surface',
  label: 'Cubic surface  x² + y² + z² − xyz = 0',
  note: 'Real affine cubic in R³ (chart W=1). Homogenized in RP³: X²W + Y²W + Z²W − XYZ = 0.',
  defaultPoints: 40000,
  real: true,
  F: sub(mul(add(pow(X, 2), pow(Y, 2), pow(Z, 2)), W), mul(X, Y, Z)),
};

// --- Collections --------------------------------------------------------

export const COMPLEX_SURFACES: HypersurfaceExample[] = [
  FERMAT_CUBIC_SURFACE,
  FERMAT_QUARTIC_SURFACE,
];

export const REAL_SURFACES: HypersurfaceExample[] = [
  STEINER_SURFACE,
  CUBIC_XYZ_SURFACE,
];

export const SURFACES: HypersurfaceExample[] = [
  ...COMPLEX_SURFACES,
  ...REAL_SURFACES,
];
