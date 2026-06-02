// Surfaces in CP³ (and RP³ real loci): Fermat surfaces, Steiner.
import { poly } from '../math/polynomial';
import type { HypersurfaceExample } from './types';

// --- Smooth Fermat surfaces ---------------------------------------------

export const FERMAT_CUBIC_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-cubic-surface',
  label: 'Fermat cubic surface  X³ + Y³ + Z³ + W³ = 0',
  note: 'Smooth cubic surface in CP³, complex dimension 2.',
  defaultPoints: 20000,
  F: poly(4, [[3,0,0,0,1],[0,3,0,0,1],[0,0,3,0,1],[0,0,0,3,1]]),
};

export const FERMAT_QUARTIC_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quartic-surface',
  label: 'Fermat quartic surface  X⁴ + Y⁴ + Z⁴ + W⁴ = 0',
  note: 'Smooth quartic surface in CP³ (K3 surface).',
  defaultPoints: 20000,
  F: poly(4, [[4,0,0,0,1],[0,4,0,0,1],[0,0,4,0,1],[0,0,0,4,1]]),
};

// --- Steiner surface in RP³ ---------------------------------------------

export const STEINER_SURFACE: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'steiner-surface',
  label: 'Steiner surface  X²Y² + Y²Z² + Z²X² - XYZW = 0',
  note: 'Classical real quartic with three pinch lines through the origin.',
  defaultPoints: 40000,
  real: true,
  F: poly(4, [[2,2,0,0,1],[0,2,2,0,1],[2,0,2,0,1],[1,1,1,1,-1]]),
};

// --- Collections --------------------------------------------------------

export const COMPLEX_SURFACES: HypersurfaceExample[] = [
  FERMAT_CUBIC_SURFACE,
  FERMAT_QUARTIC_SURFACE,
];

export const REAL_SURFACES: HypersurfaceExample[] = [
  STEINER_SURFACE,
];

export const SURFACES: HypersurfaceExample[] = [
  ...COMPLEX_SURFACES,
  ...REAL_SURFACES,
];
