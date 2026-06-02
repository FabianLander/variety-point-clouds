// Isolated singularities f : C^n → C with f(0) = 0, df(0) = 0. The link
// V(f) ∩ S^{2n-1}_ε ⊂ S^{2n-1} carries the topological information of the
// singularity (Milnor's theorem). Used by sampleLink and sampleFiber.
import { poly } from '../math/polynomial';
import type { SingularityExample } from './types';

// Helper: build a Brieskorn-style monomial sum z^a + w^b in C^2.
function monomialSum2(label: string, id: string, exps: Array<[number, number]>): SingularityExample {
  return {
    kind: 'singularity',
    id,
    label,
    F: poly(2, exps.map(([a, b]) => [a, b, 1])),
  };
}

// --- ADE-like and Brieskorn pairs in C² ---------------------------------

export const SING_Z2_W3 = monomialSum2('z² + w³ (A₂, trefoil link)', 'sing-z2-w3', [[2,0],[0,3]]);
export const SING_Z2_W5 = monomialSum2('z² + w⁵ (A₄, cinquefoil)', 'sing-z2-w5', [[2,0],[0,5]]);
export const SING_Z2_W7 = monomialSum2('z² + w⁷ (A₆)', 'sing-z2-w7', [[2,0],[0,7]]);
export const SING_Z2_W9 = monomialSum2('z² + w⁹ (A₈)', 'sing-z2-w9', [[2,0],[0,9]]);
export const SING_Z3_W4 = monomialSum2('z³ + w⁴ (E₆)', 'sing-z3-w4', [[3,0],[0,4]]);
export const SING_Z3_W5 = monomialSum2('z³ + w⁵ (E₈)', 'sing-z3-w5', [[3,0],[0,5]]);
export const SING_Z3_W7 = monomialSum2('z³ + w⁷', 'sing-z3-w7', [[3,0],[0,7]]);
export const SING_Z4_W5 = monomialSum2('z⁴ + w⁵', 'sing-z4-w5', [[4,0],[0,5]]);
export const SING_Z4_W7 = monomialSum2('z⁴ + w⁷', 'sing-z4-w7', [[4,0],[0,7]]);
export const SING_Z5_W6 = monomialSum2('z⁵ + w⁶', 'sing-z5-w6', [[5,0],[0,6]]);

// --- Non-isolated / reducible (still useful for visualization) ----------

export const SING_Z2_W2 = monomialSum2('z² + w² (Hopf link)', 'sing-z2-w2', [[2,0],[0,2]]);
export const SING_Z2_W4 = monomialSum2('z² + w⁴', 'sing-z2-w4', [[2,0],[0,4]]);
export const SING_Z3_W3 = monomialSum2('z³ + w³', 'sing-z3-w3', [[3,0],[0,3]]);
export const SING_Z3_W6 = monomialSum2('z³ + w⁶', 'sing-z3-w6', [[3,0],[0,6]]);
export const SING_Z4_W4 = monomialSum2('z⁴ + w⁴', 'sing-z4-w4', [[4,0],[0,4]]);

// --- Singularities with mixed monomials ---------------------------------

export const SING_Z2W_W3 = monomialSum2('z²w + w³', 'sing-z2w-w3', [[2,1],[0,3]]);
export const SING_Z2W_W4 = monomialSum2('z²w + w⁴', 'sing-z2w-w4', [[2,1],[0,4]]);
export const SING_Z2W_W5 = monomialSum2('z²w + w⁵', 'sing-z2w-w5', [[2,1],[0,5]]);
export const SING_Z3_ZW2 = monomialSum2('z³ + zw²', 'sing-z3-zw2', [[3,0],[1,2]]);
export const SING_Z3_Z2W_W4 = monomialSum2('z³ + z²w + w⁴', 'sing-z3-z2w-w4', [[3,0],[2,1],[0,4]]);
export const SING_Z4_ZW2_W4 = monomialSum2('z⁴ + zw² + w⁴', 'sing-z4-zw2-w4', [[4,0],[1,2],[0,4]]);
export const SING_Z3_W3_Z2W = monomialSum2('z³ + w³ + z²w', 'sing-z3-w3-z2w', [[3,0],[0,3],[2,1]]);
export const SING_Z4_Z2W2_W4 = monomialSum2('z⁴ + z²w² + w⁴', 'sing-z4-z2w2-w4', [[4,0],[2,2],[0,4]]);
export const SING_Z5_ZW3 = monomialSum2('z⁵ + zw³', 'sing-z5-zw3', [[5,0],[1,3]]);

// --- Reducible curves: links are collections of unknots/torus knots ------

export const SING_ZW_ZpW = monomialSum2('zw(z + w)', 'sing-zw-z-plus-w', [[2,1],[1,2]]);
export const SING_ZW_Z2pW2 = monomialSum2('zw(z² + w²)', 'sing-zw-z2-plus-w2', [[3,1],[1,3]]);
export const SING_Z_Z2pW2 = monomialSum2('z(z² + w²)', 'sing-z-z2-plus-w2', [[3,0],[1,2]]);

// --- Iterated singularities (Newton-degenerate) --------------------------

export const SING_Z2_W3_SQ_PLUS_W7: SingularityExample = {
  kind: 'singularity',
  id: 'sing-z2-w3-sq-plus-w7',
  label: '(z² + w³)² + w⁷',
  F: poly(2, [[4,0,1],[2,3,2],[0,6,1],[0,7,1]]),
};

export const SING_Z2_W3_SQ_PLUS_Z5: SingularityExample = {
  kind: 'singularity',
  id: 'sing-z2-w3-sq-plus-z5',
  label: '(z² + w³)² + z⁵',
  F: poly(2, [[4,0,1],[2,3,2],[0,6,1],[5,0,1]]),
};

// --- E₈ singularity in C³: link is the Poincaré homology sphere ---------

export const SING_E8_C3: SingularityExample = {
  kind: 'singularity',
  id: 'sing-e8-c3',
  label: 'z₁² + z₂³ + z₃⁵  (E₈ in C³, link = Poincaré homology sphere)',
  F: poly(3, [[2,0,0,1],[0,3,0,1],[0,0,5,1]]),
};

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
