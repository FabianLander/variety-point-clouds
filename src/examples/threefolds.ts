// Threefolds in CP⁴ (and RP⁴ real loci).
import { vars, add, sub, mul, pow } from '../math/algebra';
import type { HypersurfaceExample } from './types';

const [X0, X1, X2, X3, X4] = vars(5);

// --- Fermat quintic 3-fold (Calabi-Yau) --------------------------------

export const FERMAT_QUINTIC_3FOLD: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quintic-3fold',
  label: 'Fermat quintic 3-fold  X⁵ + Y⁵ + Z⁵ + W⁵ + V⁵ = 0',
  note: 'Smooth quintic 3-fold in CP⁴, complex dimension 3. Calabi-Yau.',
  defaultPoints: 20000,
  F: add(pow(X0, 5), pow(X1, 5), pow(X2, 5), pow(X3, 5), pow(X4, 5)),
};

// --- Real quartic 3-fold in RP⁴ ---------------------------------------

const Q = sub(add(pow(X0, 2), pow(X1, 2), pow(X2, 2), pow(X3, 2)), mul(2, pow(X4, 2)));

export const SLICE_QUARTIC_3FOLD: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'slice-quartic-3fold',
  label: 'Real quartic 3-fold in RP⁴',
  note: '(X₀² + X₁² + X₂² + X₃² - 2X₄²)² - 3(X₀⁴ + X₁⁴ + X₂⁴ + X₃⁴).',
  defaultPoints: 300000,
  real: true,
  F: sub(pow(Q, 2), mul(3, add(pow(X0, 4), pow(X1, 4), pow(X2, 4), pow(X3, 4)))),
};

// --- Collections ------------------------------------------------------

export const THREEFOLDS: HypersurfaceExample[] = [
  FERMAT_QUINTIC_3FOLD,
  SLICE_QUARTIC_3FOLD,
];
