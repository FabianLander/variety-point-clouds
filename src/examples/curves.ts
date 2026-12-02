// Curves in CP² (and RP² real loci): smooth and singular cubics, Fermat
// curves of various degrees, Klein quartic, and hyperelliptic curves.
import type { Poly } from '../math/polynomial';
import { vars, constant, add, sub, eq, mul, pow, degree } from '../math/algebra';
import type { HypersurfaceExample } from './types';

const [X, Y, Z] = vars(3);

// --- Smooth genus-0 and genus-1 curves ------------------------------------

export const FERMAT_CONIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-conic',
  label: 'Conic  X² + Y² + Z² = 0',
  note: 'Degree 2, smooth, genus 0 (a sphere).',
  defaultPoints: 12000,
  F: add(pow(X, 2), pow(Y, 2), pow(Z, 2)),
};

export const WEIERSTRASS_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'weierstrass-cubic',
  label: 'Weierstrass cubic  Y²Z = X³ - XZ² + Z³',
  note: 'Smooth elliptic curve (genus 1, topological torus).',
  defaultPoints: 12000,
  F: eq(mul(pow(Y, 2), Z), add(pow(X, 3), mul(-1, X, pow(Z, 2)), pow(Z, 3))),
};

export const FERMAT_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-cubic',
  label: 'Fermat cubic  X³ + Y³ + Z³ = 0',
  note: 'Symmetric elliptic curve, genus 1.',
  defaultPoints: 12000,
  F: add(pow(X, 3), pow(Y, 3), pow(Z, 3)),
};

// --- Singular cubics ------------------------------------------------------

export const NODAL_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'nodal-cubic',
  label: 'Nodal cubic  Y²Z = X³ + X²Z',
  note: 'Singular at [0:0:1] (node). Arithmetic genus 1, geometric genus 0.',
  defaultPoints: 12000,
  F: eq(mul(pow(Y, 2), Z), add(pow(X, 3), mul(pow(X, 2), Z))),
};

export const CUSPIDAL_CUBIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'cuspidal-cubic',
  label: 'Cuspidal cubic  Y²Z = X³',
  note: 'Singular cusp at [0:0:1]. Geometric genus 0.',
  defaultPoints: 12000,
  F: eq(mul(pow(Y, 2), Z), pow(X, 3)),
};

// --- Higher-genus smooth curves ------------------------------------------

export const FERMAT_QUARTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quartic',
  label: 'Fermat quartic  X⁴ + Y⁴ + Z⁴ = 0',
  note: 'Smooth genus-3 curve.',
  defaultPoints: 12000,
  F: add(pow(X, 4), pow(Y, 4), pow(Z, 4)),
};

export const KLEIN_QUARTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'klein-quartic',
  label: 'Klein quartic  X³Y + Y³Z + Z³X = 0',
  note: 'Smooth genus-3 curve, 168-fold symmetry.',
  defaultPoints: 12000,
  F: add(mul(pow(X, 3), Y), mul(pow(Y, 3), Z), mul(pow(Z, 3), X)),
};

export const FERMAT_QUINTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-quintic',
  label: 'Fermat quintic  X⁵ + Y⁵ + Z⁵ = 0',
  note: 'Smooth genus-6 curve.',
  defaultPoints: 12000,
  F: add(pow(X, 5), pow(Y, 5), pow(Z, 5)),
};

export const FERMAT_SEXTIC: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'fermat-sextic',
  label: 'Fermat sextic  X⁶ + Y⁶ + Z⁶ = 0',
  note: 'Smooth genus-10 curve.',
  defaultPoints: 12000,
  F: add(pow(X, 6), pow(Y, 6), pow(Z, 6)),
};

// --- Real elliptic curve in RP² (two components) ------------------------

export const REAL_ELLIPTIC_RP2: HypersurfaceExample = {
  kind: 'hypersurface',
  id: 'real-elliptic-rp2',
  label: 'Real elliptic  Y²Z = X³ - XZ²',
  note: 'Real cubic with two connected components.',
  defaultPoints: 20000,
  real: true,
  F: eq(mul(pow(Y, 2), Z), sub(pow(X, 3), mul(X, pow(Z, 2)))),
};

// --- Hyperelliptic curves y² = f(x) in CP² ------------------------------

// The generator of the univariate world the affine equation lives in.
const [x] = vars(1);

/**
 * The curve y² = f(x), homogenized to degree d = deg f in CP²:
 * F = f̃(X, Z) − Y²·Z^{d−2}, where f̃ = Z^d·f(X/Z). Genus ⌊(d−1)/2⌋ when smooth.
 */
function hyperelliptic(id: string, label: string, f: Poly): HypersurfaceExample {
  const d = degree(f);
  const homogenized = add(
    ...f.terms.map((t) => mul(constant(t.coeff, 3), pow(X, t.exponents[0]), pow(Z, d - t.exponents[0]))),
  );
  return {
    kind: 'hypersurface',
    id,
    label,
    defaultPoints: 8000,
    F: sub(homogenized, mul(pow(Y, 2), pow(Z, d - 2))),
  };
}

export const HYPERELLIPTIC_X5_MINUS_X = hyperelliptic(
  'hyperelliptic-x5-x', 'g=2:  y² = x⁵ - x', sub(pow(x, 5), x));

export const HYPERELLIPTIC_X6_MINUS_1 = hyperelliptic(
  'hyperelliptic-x6-1', 'g=2:  y² = x⁶ - 1', sub(pow(x, 6), 1));

export const HYPERELLIPTIC_X5_MINUS_1 = hyperelliptic(
  'hyperelliptic-x5-1', 'g=2:  y² = x⁵ - 1', sub(pow(x, 5), 1));

export const HYPERELLIPTIC_X7_MINUS_X = hyperelliptic(
  'hyperelliptic-x7-x', 'g=3:  y² = x⁷ - x', sub(pow(x, 7), x));

export const HYPERELLIPTIC_X8_MINUS_1 = hyperelliptic(
  'hyperelliptic-x8-1', 'g=3:  y² = x⁸ - 1', sub(pow(x, 8), 1));

export const HYPERELLIPTIC_X9_MINUS_X = hyperelliptic(
  'hyperelliptic-x9-x', 'g=4:  y² = x⁹ - x', sub(pow(x, 9), x));

export const HYPERELLIPTIC_X_X2_X4 = hyperelliptic(
  'hyperelliptic-x-x2-x4', 'g=2:  y² = x(x²-1)(x²-4)',
  mul(x, sub(pow(x, 2), 1), sub(pow(x, 2), 4)));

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
