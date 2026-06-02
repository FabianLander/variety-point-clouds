// Curves in CP² (and RP² real loci): smooth and singular cubics, Fermat
// curves of various degrees, Klein quartic, and hyperelliptic curves.
import { poly } from '../math/polynomial';
import type { HypersurfaceExample } from './types';

// poly(numVars, terms): each term is [e_0, ..., e_{numVars-1}, coeff].

// --- Smooth genus-0 and genus-1 curves ------------------------------------

export const FERMAT_CONIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-conic',
  label: 'Conic  X² + Y² + Z² = 0',
  note: 'Degree 2, smooth, genus 0 (a sphere).',
  defaultPoints: 12000,
  F: poly(3, [[2,0,0,1],[0,2,0,1],[0,0,2,1]]),
};

export const WEIERSTRASS_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'weierstrass-cubic',
  label: 'Weierstrass cubic  Y²Z = X³ - XZ² + Z³',
  note: 'Smooth elliptic curve (genus 1, topological torus).',
  defaultPoints: 12000,
  F: poly(3, [[0,2,1,1],[3,0,0,-1],[1,0,2,1],[0,0,3,-1]]),
};

export const FERMAT_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-cubic',
  label: 'Fermat cubic  X³ + Y³ + Z³ = 0',
  note: 'Symmetric elliptic curve, genus 1.',
  defaultPoints: 12000,
  F: poly(3, [[3,0,0,1],[0,3,0,1],[0,0,3,1]]),
};

// --- Singular cubics ------------------------------------------------------

export const NODAL_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'nodal-cubic',
  label: 'Nodal cubic  Y²Z = X³ + X²Z',
  note: 'Singular at [0:0:1] (node). Arithmetic genus 1, geometric genus 0.',
  defaultPoints: 12000,
  F: poly(3, [[0,2,1,1],[3,0,0,-1],[2,0,1,-1]]),
};

export const CUSPIDAL_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'cuspidal-cubic',
  label: 'Cuspidal cubic  Y²Z = X³',
  note: 'Singular cusp at [0:0:1]. Geometric genus 0.',
  defaultPoints: 12000,
  F: poly(3, [[0,2,1,1],[3,0,0,-1]]),
};

// --- Higher-genus smooth curves ------------------------------------------

export const FERMAT_QUARTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quartic',
  label: 'Fermat quartic  X⁴ + Y⁴ + Z⁴ = 0',
  note: 'Smooth genus-3 curve.',
  defaultPoints: 12000,
  F: poly(3, [[4,0,0,1],[0,4,0,1],[0,0,4,1]]),
};

export const KLEIN_QUARTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'klein-quartic',
  label: 'Klein quartic  X³Y + Y³Z + Z³X = 0',
  note: 'Smooth genus-3 curve, 168-fold symmetry.',
  defaultPoints: 12000,
  F: poly(3, [[3,1,0,1],[0,3,1,1],[1,0,3,1]]),
};

export const FERMAT_QUINTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quintic',
  label: 'Fermat quintic  X⁵ + Y⁵ + Z⁵ = 0',
  note: 'Smooth genus-6 curve.',
  defaultPoints: 12000,
  F: poly(3, [[5,0,0,1],[0,5,0,1],[0,0,5,1]]),
};

export const FERMAT_SEXTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-sextic',
  label: 'Fermat sextic  X⁶ + Y⁶ + Z⁶ = 0',
  note: 'Smooth genus-10 curve.',
  defaultPoints: 12000,
  F: poly(3, [[6,0,0,1],[0,6,0,1],[0,0,6,1]]),
};

// --- Real elliptic curve in RP² (two components) ------------------------

export const REAL_ELLIPTIC_RP2: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'real-elliptic-rp2',
  label: 'Real elliptic  Y²Z = X³ - XZ²',
  note: 'Real cubic with two connected components.',
  defaultPoints: 20000,
  real: true,
  F: poly(3, [[0,2,1,1],[3,0,0,-1],[1,0,2,1]]),
};

// --- Hyperelliptic curves y² = f(x) in CP² ------------------------------
//
// In homogeneous coords y²z^{d-2} - x^d + (lower-degree x terms)·z = 0.
// All have degree d (so genus floor((d-1)/2) for smooth ones).

export const HYPERELLIPTIC_X5_MINUS_X: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x5-x',
  label: 'g=2:  y² = x⁵ - x',
  defaultPoints: 8000,
  F: poly(3, [[5,0,0,1],[1,0,4,-1],[0,2,3,-1]]),
};

export const HYPERELLIPTIC_X6_MINUS_1: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x6-1',
  label: 'g=2:  y² = x⁶ - 1',
  defaultPoints: 8000,
  F: poly(3, [[6,0,0,1],[0,0,6,-1],[0,2,4,-1]]),
};

export const HYPERELLIPTIC_X5_MINUS_1: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x5-1',
  label: 'g=2:  y² = x⁵ - 1',
  defaultPoints: 8000,
  F: poly(3, [[5,0,0,1],[0,0,5,-1],[0,2,3,-1]]),
};

export const HYPERELLIPTIC_X7_MINUS_X: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x7-x',
  label: 'g=3:  y² = x⁷ - x',
  defaultPoints: 8000,
  F: poly(3, [[7,0,0,1],[1,0,6,-1],[0,2,5,-1]]),
};

export const HYPERELLIPTIC_X8_MINUS_1: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x8-1',
  label: 'g=3:  y² = x⁸ - 1',
  defaultPoints: 8000,
  F: poly(3, [[8,0,0,1],[0,0,8,-1],[0,2,6,-1]]),
};

export const HYPERELLIPTIC_X9_MINUS_X: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x9-x',
  label: 'g=4:  y² = x⁹ - x',
  defaultPoints: 8000,
  F: poly(3, [[9,0,0,1],[1,0,8,-1],[0,2,7,-1]]),
};

export const HYPERELLIPTIC_X_X2_X4: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'hyperelliptic-x-x2-x4',
  label: 'g=2:  y² = x(x²-1)(x²-4)',
  defaultPoints: 8000,
  F: poly(3, [[5,0,0,1],[3,0,2,-5],[1,0,4,4],[0,2,3,-1]]),
};

// --- Collections ---------------------------------------------------------

export const SMOOTH_CURVES: HypersurfaceExample[] = [
  FERMAT_CONIC,
  WEIERSTRASS_CUBIC,
  FERMAT_CUBIC,
  FERMAT_QUARTIC,
  KLEIN_QUARTIC,
  FERMAT_QUINTIC,
  FERMAT_SEXTIC,
];

export const SINGULAR_CURVES: HypersurfaceExample[] = [
  NODAL_CUBIC,
  CUSPIDAL_CUBIC,
];

export const HYPERELLIPTIC_CURVES: HypersurfaceExample[] = [
  HYPERELLIPTIC_X5_MINUS_X,
  HYPERELLIPTIC_X6_MINUS_1,
  HYPERELLIPTIC_X5_MINUS_1,
  HYPERELLIPTIC_X7_MINUS_X,
  HYPERELLIPTIC_X8_MINUS_1,
  HYPERELLIPTIC_X9_MINUS_X,
  HYPERELLIPTIC_X_X2_X4,
];

export const CURVES: HypersurfaceExample[] = [
  ...SMOOTH_CURVES,
  ...SINGULAR_CURVES,
  REAL_ELLIPTIC_RP2,
  ...HYPERELLIPTIC_CURVES,
];
