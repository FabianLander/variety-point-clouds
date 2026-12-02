/**
 * The cable f = (w² − z³)² − 4z⁵w − z⁷ and its companion g = w² − z³ as specs for
 * the page mesher of ../gallery-milnor-general, on the weighted sphere
 * S_ρ = {|z|²/ρ⁴ + |w|²/ρ⁶ = 1} (weights (2, 3), no extra rotation), which is
 * the sphere and projection of cable.ts. f and g are divided by ρ¹² and ρ⁶
 * (their weighted degrees) so grid values stay O(1); pages only see arg f.
 */
import type { Evaluator, SingularitySpec } from '../gallery-milnor-general/singularities'
import { fromTerms } from '../gallery-milnor-general/singularities'

const F = fromTerms([[1, 0, 4], [-2, 3, 2], [1, 6, 0], [-4, 5, 1], [-1, 7, 0]]) // (w² − z³)² − 4z⁵w − z⁷
const G = fromTerms([[1, 0, 2], [-1, 3, 0]]) // w² − z³

const scaled = (E: Evaluator, c: number): Evaluator => (zr, zi, wr, wi, o) => {
  E(zr, zi, wr, wi, o)
  for (let k = 0; k < 6; k++) o[k] *= c
}

const base = (id: string, rho: number, f: Evaluator, clipR: number): SingularitySpec => ({
  id, label: id, eps: rho, weights: [2, 3], U: [1, 0, 0, 0, 0, 0, 1, 0], clipR, frame: clipR, view: [0, 1.38], f, branches: [],
})

export const cableSpec = (rho: number, clipR = 2.6) => base('cable', rho, scaled(F, Math.pow(rho, -12)), clipR)
export const trefoilSpec = (rho: number, clipR = 2.6) => base('trefoil', rho, scaled(G, Math.pow(rho, -6)), clipR)
