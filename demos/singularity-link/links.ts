/**
 * The links offered by singularity-link: each entry gives the link as closed
 * curves of S³ (unit sphere, view coordinates, n × 4), plus the surface that
 * carries it when there is one.
 *
 *  - torus: zᵃ + wᵇ (and z(z² + w³)), drawn as in ../_gallery/brieskorn.ts, on
 *    the torus |z| = r₁ of the round sphere.
 *  - satellite: the two links that are satellites of the trefoil K: w² = z³,
 *    drawn on the weighted spheres S_ρ of ../gallery-cable/cable.ts, with the
 *    torus (s², s³ + r e^{iθ}), |s| = σ, around K.
 *  - plain: branches of the plane curves in ../gallery-milnor-general, on their
 *    round Milnor spheres, with no surface.
 *
 * Checked by verify.ts (npx tsx demos/singularity-link/verify.ts).
 */
import { gcd, linkComponents } from '../_gallery/brieskorn'
import { cablePoint, sigmaOf, toUnit, torusPoint4 } from '../gallery-cable/cable'
import { branchCurve4 } from '../gallery-milnor-general/pages'
import { SINGULARITIES } from '../gallery-milnor-general/singularities'

export type P4 = [number, number, number, number]

export interface LinkEntry {
  id: string
  /** The function, as shown in the dropdown. */
  f: string
  /** The minimal label: what the link is. */
  name: string
  components: () => Float64Array[]
  /** The circle z = 0 (through the point at infinity: drawn as the vertical axis) is also a component. */
  axis?: boolean
  /** zᵃ + wᵇ whose torus |z| = r₁ is drawn. */
  torus?: [number, number]
  /** The torus around the companion, as a map (φ, θ) → S³, and the windings (along φ, around θ) of the link on it. */
  satellite?: { point: (phi: number, theta: number) => P4; winds: [number, number] }
  /** Camera azimuth, elevation. */
  view: [number, number]
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const TWO_PI = 2 * Math.PI

function sample(f: (u: number) => ArrayLike<number>, n: number): Float64Array {
  const out = new Float64Array(4 * n)
  for (let i = 0; i < n; i++) out.set(f((TWO_PI * i) / n), 4 * i)
  return out
}

const torusName = (a: number, b: number): string => `(${a}, ${b}) torus ${gcd(a, b) === 1 ? 'knot' : 'link'}`

const brieskorn = (a: number, b: number): LinkEntry => ({
  id: `${a}${b}`,
  f: `z${SUP[a]} + w${SUP[b]}`,
  name: torusName(a, b),
  components: () => linkComponents(a, b),
  torus: [a, b],
  view: [0.35, 0.62],
})

// ── the satellites of the trefoil, on S_ρ ─────────────────────────────────

/** ρ for the cable: gallery-cable's default for its link. */
export const RHO_CABLE = 0.1
/** ρ for the two trefoils (w² − z³)² − z⁷: large enough that the torus around K is visible. */
export const RHO_TWO = 0.3

const cmul = (ar: number, ai: number, br: number, bi: number): [number, number] => [ar * br - ai * bi, ar * bi + ai * br]
const csqrt = (r: number, i: number): [number, number] => {
  const m = Math.hypot(r, i), sr = Math.sqrt((m + r) / 2), si = Math.sign(i || 1) * Math.sqrt(Math.max(0, (m - r) / 2))
  return [sr, si]
}

/** Branch k (sign ±1) of (w² − z³)² − z⁷ at t: (t², t³ √(1 ± t)). */
export function twoBranch(sg: number, tr: number, ti: number): P4 {
  const [z0, z1] = cmul(tr, ti, tr, ti)
  const [c0, c1] = cmul(z0, z1, tr, ti)
  const [s0, s1] = csqrt(1 + sg * tr, sg * ti)
  const [w0, w1] = cmul(c0, c1, s0, s1)
  return [z0, z1, w0, w1]
}

/** Weighted radius N = |z|²/ρ⁴ + |w|²/ρ⁶ of a point. */
export const weighted = (p: P4, rho: number): number => (p[0] ** 2 + p[1] ** 2) / rho ** 4 + (p[2] ** 2 + p[3] ** 2) / rho ** 6

/** The point of branch sg on S_ρ at arg t = a, as a unit-sphere point (z/ρ², w/ρ³), with |t|. */
export function twoPoint(sg: number, a: number, rho: number): { p4: P4; tau: number } {
  const c = Math.cos(a), s = Math.sin(a)
  let lo = 0, hi = 1
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2
    if (weighted(twoBranch(sg, m * c, m * s), rho) < 1) lo = m; else hi = m
  }
  const m = (lo + hi) / 2, q = twoBranch(sg, m * c, m * s)
  return { p4: [q[0] / rho ** 2, q[1] / rho ** 2, q[2] / rho ** 3, q[3] / rho ** 3], tau: m }
}

/** Torus around K for the two trefoils: (s², s³ + r e^{iθ}), |s| = σ, r = σ⁴/2 (the size of w − s³ ≈ ±s⁴/2), on S_ρ. */
export function twoTorusPoint4(phi: number, theta: number, rho: number): P4 {
  const sg = sigmaOf(rho), r = sg ** 4 / 2
  const sr = sg * Math.cos(phi), si = sg * Math.sin(phi)
  const [z0, z1] = cmul(sr, si, sr, si), [w0, w1] = cmul(z0, z1, sr, si)
  return toUnit(z0, z1, w0 + r * Math.cos(theta), w1 + r * Math.sin(theta), rho)
}

// ── the catalogue ─────────────────────────────────────────────────────────

const spec = (id: string) => SINGULARITIES.find((s) => s.id === id)!
const plain = (id: string, name: string, view?: [number, number]): LinkEntry => {
  const s = spec(id)
  return { id, f: s.label, name, components: () => s.branches.map((_, k) => branchCurve4(s, k)), view: view ?? s.view }
}

export const LINKS: LinkEntry[] = [
  brieskorn(2, 2),
  brieskorn(2, 3),
  brieskorn(2, 4),
  brieskorn(2, 5),
  brieskorn(3, 3),
  brieskorn(3, 4),
  brieskorn(3, 5),
  brieskorn(4, 4),
  {
    // z = 0 on the sphere is the circle |w| = 1: the axis of the trefoil's torus
    id: 'axis', f: 'z(z² + w³)', name: '(2, 3) torus knot and its axis',
    components: () => linkComponents(2, 3),
    axis: true, torus: [2, 3], view: [0.35, 0.62],
  },
  plain('unk2', 'two unknots'),
  plain('zwzw2', 'three unknots'),
  plain('trefoils', 'two (2, 3) torus knots'),
  plain('trefcinq', '(2, 3) and (2, 5) torus knots'),
  {
    id: 'sqtref', f: '(w² − z³)² − z⁷', name: 'two (2, 3) torus knots',
    components: () => [1, -1].map((sg) => sample((u) => twoPoint(sg, u, RHO_TWO).p4, 1600)),
    satellite: { point: (phi, th) => twoTorusPoint4(phi, th, RHO_TWO), winds: [1, 4] },
    view: [0.4, 0.9],
  },
  {
    id: 'cable', f: '(w² − z³)² − 4z⁵w − z⁷', name: '(2, 13) cable of the (2, 3) torus knot',
    components: () => [sample((u) => cablePoint(u, RHO_CABLE).p4, 2400)],
    satellite: { point: (phi, th) => torusPoint4(phi, th, RHO_CABLE), winds: [2, 7] },
    view: [0.4, 0.9],
  },
]

/** The circle z = 0 of the unit sphere (as a closed curve, for checks: it passes through the projection pole). */
export const axisCircle = (n = 720): Float64Array => sample((u) => [0, 0, Math.cos(u), Math.sin(u)], n)
