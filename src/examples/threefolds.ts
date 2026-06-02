// Threefolds in CP⁴ (and RP⁴ real loci).
import { poly } from '../math/polynomial';
import type { HypersurfaceExample } from './types';

// --- Fermat quintic 3-fold (Calabi-Yau) --------------------------------

export const FERMAT_QUINTIC_3FOLD: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quintic-3fold',
  label: 'Fermat quintic 3-fold  X⁵ + Y⁵ + Z⁵ + W⁵ + V⁵ = 0',
  note: 'Smooth quintic 3-fold in CP⁴, complex dimension 3. Calabi-Yau.',
  defaultPoints: 20000,
  F: poly(5, [[5,0,0,0,0,1],[0,5,0,0,0,1],[0,0,5,0,0,1],[0,0,0,5,0,1],[0,0,0,0,5,1]]),
};

// --- Real quartic 3-fold in RP⁴ ---------------------------------------
//
// F = (X₀² + X₁² + X₂² + X₃² - 2X₄²)² - 3(X₀⁴ + X₁⁴ + X₂⁴ + X₃⁴)
// expanded out (15 terms, degree 4 in 5 vars).

export const SLICE_QUARTIC_3FOLD: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'slice-quartic-3fold',
  label: 'Real quartic 3-fold in RP⁴',
  note: '(X₀² + X₁² + X₂² + X₃² - 2X₄²)² - 3(X₀⁴ + X₁⁴ + X₂⁴ + X₃⁴).',
  defaultPoints: 300000,
  real: true,
  F: poly(5, [
    [4,0,0,0,0,-2], [0,4,0,0,0,-2], [0,0,4,0,0,-2], [0,0,0,4,0,-2], [0,0,0,0,4, 4],
    [2,2,0,0,0, 2], [2,0,2,0,0, 2], [2,0,0,2,0, 2],
    [0,2,2,0,0, 2], [0,2,0,2,0, 2], [0,0,2,2,0, 2],
    [2,0,0,0,2,-4], [0,2,0,0,2,-4], [0,0,2,0,2,-4], [0,0,0,2,2,-4],
  ]),
};

// --- Collections ------------------------------------------------------

export const THREEFOLDS: HypersurfaceExample[] = [
  FERMAT_QUINTIC_3FOLD,
  SLICE_QUARTIC_3FOLD,
];
