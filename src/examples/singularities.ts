// Isolated singularities f : C^n → C with f(0) = 0, df(0) = 0. The link
// V(f) ∩ S^{2n-1}_ε ⊂ S^{2n-1} carries the topological information of the
// singularity (Milnor's theorem). Used by sampleLink and sampleFiber.
import type { Poly } from '../math/polynomial';
import { vars, add, mul, pow } from '../math/algebra';
import type { SingularityExample } from './types';

const [z, w] = vars(2);

function sing(label: string, id: string, F: Poly): SingularityExample {
  return { kind: 'singularity', id, label, F };
}

// --- ADE-like and Brieskorn pairs in C² ---------------------------------

export const SING_Z2_W3 = sing('z² + w³ (A₂, trefoil link)', 'sing-z2-w3', add(pow(z, 2), pow(w, 3)));
export const SING_Z2_W5 = sing('z² + w⁵ (A₄, cinquefoil)', 'sing-z2-w5', add(pow(z, 2), pow(w, 5)));
export const SING_Z2_W7 = sing('z² + w⁷ (A₆)', 'sing-z2-w7', add(pow(z, 2), pow(w, 7)));
export const SING_Z2_W9 = sing('z² + w⁹ (A₈)', 'sing-z2-w9', add(pow(z, 2), pow(w, 9)));
export const SING_Z3_W4 = sing('z³ + w⁴ (E₆)', 'sing-z3-w4', add(pow(z, 3), pow(w, 4)));
export const SING_Z3_W5 = sing('z³ + w⁵ (E₈)', 'sing-z3-w5', add(pow(z, 3), pow(w, 5)));
export const SING_Z3_W7 = sing('z³ + w⁷', 'sing-z3-w7', add(pow(z, 3), pow(w, 7)));
export const SING_Z4_W5 = sing('z⁴ + w⁵', 'sing-z4-w5', add(pow(z, 4), pow(w, 5)));
export const SING_Z4_W7 = sing('z⁴ + w⁷', 'sing-z4-w7', add(pow(z, 4), pow(w, 7)));
export const SING_Z5_W6 = sing('z⁵ + w⁶', 'sing-z5-w6', add(pow(z, 5), pow(w, 6)));

// --- Non-isolated / reducible (still useful for visualization) ----------

export const SING_Z2_W2 = sing('z² + w² (Hopf link)', 'sing-z2-w2', add(pow(z, 2), pow(w, 2)));
export const SING_Z2_W4 = sing('z² + w⁴', 'sing-z2-w4', add(pow(z, 2), pow(w, 4)));
export const SING_Z3_W3 = sing('z³ + w³', 'sing-z3-w3', add(pow(z, 3), pow(w, 3)));
export const SING_Z3_W6 = sing('z³ + w⁶', 'sing-z3-w6', add(pow(z, 3), pow(w, 6)));
export const SING_Z4_W4 = sing('z⁴ + w⁴', 'sing-z4-w4', add(pow(z, 4), pow(w, 4)));

// --- Singularities with mixed monomials ---------------------------------

export const SING_Z2W_W3 = sing('z²w + w³', 'sing-z2w-w3', add(mul(pow(z, 2), w), pow(w, 3)));
export const SING_Z2W_W4 = sing('z²w + w⁴', 'sing-z2w-w4', add(mul(pow(z, 2), w), pow(w, 4)));
export const SING_Z2W_W5 = sing('z²w + w⁵', 'sing-z2w-w5', add(mul(pow(z, 2), w), pow(w, 5)));
export const SING_Z3_ZW2 = sing('z³ + zw²', 'sing-z3-zw2', add(pow(z, 3), mul(z, pow(w, 2))));
export const SING_Z3_Z2W_W4 = sing('z³ + z²w + w⁴', 'sing-z3-z2w-w4',
  add(pow(z, 3), mul(pow(z, 2), w), pow(w, 4)));
export const SING_Z4_ZW2_W4 = sing('z⁴ + zw² + w⁴', 'sing-z4-zw2-w4',
  add(pow(z, 4), mul(z, pow(w, 2)), pow(w, 4)));
export const SING_Z3_W3_Z2W = sing('z³ + w³ + z²w', 'sing-z3-w3-z2w',
  add(pow(z, 3), pow(w, 3), mul(pow(z, 2), w)));
export const SING_Z4_Z2W2_W4 = sing('z⁴ + z²w² + w⁴', 'sing-z4-z2w2-w4',
  add(pow(z, 4), mul(pow(z, 2), pow(w, 2)), pow(w, 4)));
export const SING_Z5_ZW3 = sing('z⁵ + zw³', 'sing-z5-zw3', add(pow(z, 5), mul(z, pow(w, 3))));

// --- Reducible curves: links are collections of unknots/torus knots ------

export const SING_ZW_ZpW = sing('zw(z + w)', 'sing-zw-z-plus-w', mul(z, w, add(z, w)));
export const SING_ZW_Z2pW2 = sing('zw(z² + w²)', 'sing-zw-z2-plus-w2',
  mul(z, w, add(pow(z, 2), pow(w, 2))));
export const SING_Z_Z2pW2 = sing('z(z² + w²)', 'sing-z-z2-plus-w2',
  mul(z, add(pow(z, 2), pow(w, 2))));

// --- Iterated singularities (Newton-degenerate) --------------------------

export const SING_Z2_W3_SQ_PLUS_W7 = sing('(z² + w³)² + w⁷', 'sing-z2-w3-sq-plus-w7',
  add(pow(add(pow(z, 2), pow(w, 3)), 2), pow(w, 7)));

export const SING_Z2_W3_SQ_PLUS_Z5 = sing('(z² + w³)² + z⁵', 'sing-z2-w3-sq-plus-z5',
  add(pow(add(pow(z, 2), pow(w, 3)), 2), pow(z, 5)));

// --- E₈ singularity in C³: link is the Poincaré homology sphere ---------

const [z1, z2, z3] = vars(3);

export const SING_E8_C3 = sing(
  'z₁² + z₂³ + z₃⁵  (E₈ in C³, link = Poincaré homology sphere)',
  'sing-e8-c3',
  add(pow(z1, 2), pow(z2, 3), pow(z3, 5)),
);

// --- Collections --------------------------------------------------------

/** The 29 singularities in C² used by the milnor-fiber and seifert-surface demos. */
export const PLANE_SINGULARITIES: SingularityExample[] = [
  SING_Z2_W3, SING_Z2_W5, SING_Z2_W7, SING_Z2_W9,
  SING_Z3_W4, SING_Z3_W5, SING_Z3_W7,
  SING_Z4_W5, SING_Z4_W7, SING_Z5_W6,
  SING_Z2_W2, SING_Z2_W4, SING_Z3_W3, SING_Z3_W6, SING_Z4_W4,
  SING_Z2W_W3, SING_Z2W_W4, SING_Z2W_W5,
  SING_Z3_ZW2, SING_Z3_Z2W_W4, SING_Z4_ZW2_W4,
  SING_Z3_W3_Z2W, SING_Z4_Z2W2_W4, SING_Z5_ZW3,
  SING_ZW_ZpW, SING_ZW_Z2pW2, SING_Z_Z2pW2,
  SING_Z2_W3_SQ_PLUS_W7, SING_Z2_W3_SQ_PLUS_Z5,
];

export const SINGULARITIES: SingularityExample[] = [
  ...PLANE_SINGULARITIES,
  SING_E8_C3,
];
