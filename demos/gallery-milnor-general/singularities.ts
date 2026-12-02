/**
 * The three plane curve singularities of the gallery-milnor-general demo, each
 * with what the mesher needs: f and its two partial derivatives (hand-written
 * complex arithmetic, checked against the repo's Poly by verify.ts), the
 * radius ε of the Milnor sphere, the unitary change of coordinates applied
 * before projecting, and a parametrisation of every branch of f = 0.
 *
 * Invariants (verified in verify.ts / the report):
 *   zw(z − w)                μ = 4,  3 branches (lines), page genus 1, 3 boundary circles
 *   (z² − w³)(z³ − w²)       μ = 11, 2 branches (trefoils, linking number 4), genus 5, 2 boundary circles
 *   (w² − z³)² − 4z⁵w − z⁷   μ = 16, 1 branch (t⁴, t⁶ + t⁷): the (2, 13) cable of the trefoil, genus 8, 1 boundary circle
 */

/** f, f_z, f_w at (z, w) = (zr + i zi, wr + i wi), written into out[0..5] as re/im pairs. */
export type Evaluator = (zr: number, zi: number, wr: number, wi: number, out: Float64Array) => void

export interface SingularitySpec {
  id: string
  /** chip label (HTML). */
  label: string
  eps: number
  /** Optional weights (a, b): use the weighted sphere |z|²/ε^{2a} + |w|²/ε^{2b} = 1, i.e. (z, w) = (ε^a z', ε^b w'). Default (1, 1). */
  weights?: [number, number]
  /** Unitary U (complex 2×2, row-major [u00, u01, u10, u11] as re/im pairs): the picture of p is project(U p). */
  U: number[]
  /** Branches of f = 0: t ↦ (z, w) as re/im quadruples. */
  branches: ((tr: number, ti: number) => [number, number, number, number])[]
  /** Half-width of the meshed box, which is also the radius of the sphere the pages are cut at. */
  clipR: number
  /** Camera framing radius. */
  frame: number
  /** Camera azimuth, elevation. */
  view: [number, number]
  f: Evaluator
}

// complex helpers on plain numbers (kept inline-friendly)
const mulr = (ar: number, ai: number, br: number, bi: number) => ar * br - ai * bi
const muli = (ar: number, ai: number, br: number, bi: number) => ar * bi + ai * br

const S = Math.SQRT1_2
const ID = [1, 0, 0, 0, 0, 0, 1, 0]
/** U = (1/√2)[[1, i], [i, 1]]: sends (1, i)/√2 to the pole (0, i). */
const TILT = [S, 0, 0, S, 0, S, S, 0]

/**
 * Projection poles: for the examples below, the point of S³_ε (unit-scaled) farthest
 * from the link, found numerically (work/poles.ts in the report), so the link stays compact.
 */
const POLE: Record<string, number[]> = {
  zwzw2: poleAt(-0.2584, -0.6582, 0.5873, 0.3939), // 45° from the link
  unk2: poleAt(-0.8849, -0.3527, 0.2987, 0.0573), // 62°
  axis: poleAt(-0.8268, -0.5625, 0, 0), // 57°
  trefoils: poleAt(0.5515, -0.4289, 0.5907, 0.4038), // 37°
  trefcinq: poleAt(0.3831, 0.9237, 0, 0), // 57°
  sqtref: poleAt(-0.0311, -0.0008, -0.0768, 0.9966), // 53°
}

/** A unitary U sending the unit vector (a, b) ∈ C² to the projection pole (0, i): rows (b, −a), (i ā, i b̄). */
function poleAt(ar: number, ai: number, br: number, bi: number): number[] {
  const l = Math.hypot(ar, ai, br, bi)
  ar /= l; ai /= l; br /= l; bi /= l
  return [br, bi, -ar, -ai, ai, ar, bi, br]
}

/** f = zw(z − w) */
const threeLines: Evaluator = (zr, zi, wr, wi, o) => {
  const pr = mulr(zr, zi, wr, wi), pi = muli(zr, zi, wr, wi) // zw
  const dr = zr - wr, di = zi - wi
  o[0] = mulr(pr, pi, dr, di); o[1] = muli(pr, pi, dr, di)
  // f_z = w(z − w) + zw = w(2z − w);  f_w = z(z − w) − zw = z(z − 2w)
  o[2] = mulr(wr, wi, 2 * zr - wr, 2 * zi - wi); o[3] = muli(wr, wi, 2 * zr - wr, 2 * zi - wi)
  o[4] = mulr(zr, zi, zr - 2 * wr, zi - 2 * wi); o[5] = muli(zr, zi, zr - 2 * wr, zi - 2 * wi)
}

/** f = (z² − w³)(z³ − w²) */
const twoTrefoils: Evaluator = (zr, zi, wr, wi, o) => {
  const z2r = mulr(zr, zi, zr, zi), z2i = muli(zr, zi, zr, zi)
  const z3r = mulr(z2r, z2i, zr, zi), z3i = muli(z2r, z2i, zr, zi)
  const w2r = mulr(wr, wi, wr, wi), w2i = muli(wr, wi, wr, wi)
  const w3r = mulr(w2r, w2i, wr, wi), w3i = muli(w2r, w2i, wr, wi)
  const ar = z2r - w3r, ai = z2i - w3i // z² − w³
  const br = z3r - w2r, bi = z3i - w2i // z³ − w²
  o[0] = mulr(ar, ai, br, bi); o[1] = muli(ar, ai, br, bi)
  // f_z = 2z·b + 3z²·a ;  f_w = −3w²·b − 2w·a
  o[2] = 2 * mulr(zr, zi, br, bi) + 3 * mulr(z2r, z2i, ar, ai)
  o[3] = 2 * muli(zr, zi, br, bi) + 3 * muli(z2r, z2i, ar, ai)
  o[4] = -3 * mulr(w2r, w2i, br, bi) - 2 * mulr(wr, wi, ar, ai)
  o[5] = -3 * muli(w2r, w2i, br, bi) - 2 * muli(wr, wi, ar, ai)
}

/** f = (w² − z³)² − 4z⁵w − z⁷ */
const cable: Evaluator = (zr, zi, wr, wi, o) => {
  const z2r = mulr(zr, zi, zr, zi), z2i = muli(zr, zi, zr, zi)
  const z3r = mulr(z2r, z2i, zr, zi), z3i = muli(z2r, z2i, zr, zi)
  const z4r = mulr(z2r, z2i, z2r, z2i), z4i = muli(z2r, z2i, z2r, z2i)
  const z5r = mulr(z4r, z4i, zr, zi), z5i = muli(z4r, z4i, zr, zi)
  const z6r = mulr(z3r, z3i, z3r, z3i), z6i = muli(z3r, z3i, z3r, z3i)
  const z7r = mulr(z6r, z6i, zr, zi), z7i = muli(z6r, z6i, zr, zi)
  const w2r = mulr(wr, wi, wr, wi), w2i = muli(wr, wi, wr, wi)
  const ur = w2r - z3r, ui = w2i - z3i // u = w² − z³
  const z5wr = mulr(z5r, z5i, wr, wi), z5wi = muli(z5r, z5i, wr, wi)
  o[0] = mulr(ur, ui, ur, ui) - 4 * z5wr - z7r
  o[1] = muli(ur, ui, ur, ui) - 4 * z5wi - z7i
  // f_z = −6z²u − 20z⁴w − 7z⁶ ;  f_w = 4wu − 4z⁵
  const z4wr = mulr(z4r, z4i, wr, wi), z4wi = muli(z4r, z4i, wr, wi)
  o[2] = -6 * mulr(z2r, z2i, ur, ui) - 20 * z4wr - 7 * z6r
  o[3] = -6 * muli(z2r, z2i, ur, ui) - 20 * z4wi - 7 * z6i
  o[4] = 4 * mulr(wr, wi, ur, ui) - 4 * z5r
  o[5] = 4 * muli(wr, wi, ur, ui) - 4 * z5i
}

const cpow = (tr: number, ti: number, n: number): [number, number] => {
  let r = 1, i = 0
  for (let k = 0; k < n; k++) { const nr = r * tr - i * ti; i = r * ti + i * tr; r = nr }
  return [r, i]
}

/** f, f_z, f_w from an expanded term list [coefficient, power of z, power of w]. */
export function fromTerms(terms: [number, number, number][]): Evaluator {
  const deg = Math.max(...terms.map(([, a, b]) => Math.max(a, b)))
  const zp = new Float64Array(2 * (deg + 1)), wp = new Float64Array(2 * (deg + 1))
  return (zr, zi, wr, wi, o) => {
    zp[0] = 1; zp[1] = 0; wp[0] = 1; wp[1] = 0
    for (let k = 1; k <= deg; k++) {
      zp[2 * k] = zp[2 * k - 2] * zr - zp[2 * k - 1] * zi; zp[2 * k + 1] = zp[2 * k - 2] * zi + zp[2 * k - 1] * zr
      wp[2 * k] = wp[2 * k - 2] * wr - wp[2 * k - 1] * wi; wp[2 * k + 1] = wp[2 * k - 2] * wi + wp[2 * k - 1] * wr
    }
    o.fill(0)
    for (const [c, a, b] of terms) {
      const ar = zp[2 * a], ai = zp[2 * a + 1], br = wp[2 * b], bi = wp[2 * b + 1]
      o[0] += c * (ar * br - ai * bi); o[1] += c * (ar * bi + ai * br)
      if (a > 0) { // a c z^{a−1} w^b
        const r = zp[2 * a - 2], i = zp[2 * a - 1]
        o[2] += a * c * (r * br - i * bi); o[3] += a * c * (r * bi + i * br)
      }
      if (b > 0) {
        const r = wp[2 * b - 2], i = wp[2 * b - 1]
        o[4] += b * c * (ar * r - ai * i); o[5] += b * c * (ar * i + ai * r)
      }
    }
  }
}

/** Monomial branch (tᵖ, tᑫ) and smooth-branch helpers. */
const mono = (p: number, q: number) => (tr: number, ti: number): [number, number, number, number] => {
  const [a, b] = p ? cpow(tr, ti, p) : [0, 0], [c, d] = q ? cpow(tr, ti, q) : [0, 0] // power 0 means the coordinate is 0
  return [a, b, c, d]
}
const csqrt = (r: number, i: number): [number, number] => {
  const m = Math.hypot(r, i), sr = Math.sqrt((m + r) / 2), si = Math.sign(i || 1) * Math.sqrt(Math.max(0, (m - r) / 2))
  return [sr, si]
}
/** (t², t³ √(1 ± t)): the two branches of (w² − z³)² − z⁷. */
const sqBranch = (sg: number) => (tr: number, ti: number): [number, number, number, number] => {
  const [a, b] = cpow(tr, ti, 2), [c, d] = cpow(tr, ti, 3)
  const [sr, si] = csqrt(1 + sg * tr, sg * ti)
  return [a, b, c * sr - d * si, c * si + d * sr]
}

export const SINGULARITIES: SingularitySpec[] = [
  {
    id: 'lines', label: 'zw(z − w)', eps: 1, U: TILT, clipR: 2.9, frame: 2.85, view: [1.2, 0.5], f: threeLines,
    branches: [mono(0, 1), mono(1, 0), mono(1, 1)], // z = 0, w = 0, z = w
  },
  {
    id: 'lines4', label: 'zw(z − w)(z + w)', eps: 1, U: TILT, clipR: 2.9, frame: 2.85, view: [1.2, 0.5],
    f: fromTerms([[1, 3, 1], [-1, 1, 3]]),
    branches: [mono(0, 1), mono(1, 0), mono(1, 1), (tr, ti) => [tr, ti, -tr, -ti]],
  },
  {
    id: 'zwzw2', label: 'zw(z − w²)', eps: 1, U: POLE.zwzw2, clipR: 2.9, frame: 2.85, view: [0.6, 0.5],
    f: fromTerms([[1, 2, 1], [-1, 1, 3]]),
    branches: [mono(0, 1), mono(1, 0), mono(2, 1)], // z = 0, w = 0, (t², t)
  },
  {
    id: 'unk2', label: '(z − w²)(z − w³)', eps: 0.5, U: POLE.unk2, clipR: 2.3, frame: 2.3, view: [0.6, 0.5],
    f: fromTerms([[1, 2, 0], [-1, 1, 3], [-1, 1, 2], [1, 0, 5]]),
    branches: [mono(2, 1), mono(3, 1)], // (t², t), (t³, t)
  },
  {
    id: 'axis', label: 'z(z² − w³)', eps: 0.5, U: POLE.axis, clipR: 2.45, frame: 2.45, view: [0.6, 0.5],
    f: fromTerms([[1, 3, 0], [-1, 1, 3]]),
    branches: [mono(0, 1), mono(3, 2)], // z = 0, (t³, t²)
  },
  {
    id: 'trefoils', label: '(z² − w³)(z³ − w²)', eps: 0.5, U: POLE.trefoils, clipR: 3.15, frame: 3.1, view: [0.5, 0.45], f: twoTrefoils,
    branches: [mono(3, 2), mono(2, 3)],
  },
  {
    id: 'trefcinq', label: '(z² − w³)(z² − w⁵)', eps: 0.5, U: POLE.trefcinq, clipR: 2.45, frame: 2.45, view: [0.6, 0.5],
    f: fromTerms([[1, 4, 0], [-1, 2, 5], [-1, 2, 3], [1, 0, 8]]),
    branches: [mono(3, 2), mono(5, 2)],
  },
  {
    id: 'sqtref', label: '(w² − z³)² − z⁷', eps: 0.5, U: POLE.sqtref, clipR: 2.6, frame: 2.6, view: [0.6, 0.5],
    f: fromTerms([[1, 0, 4], [-2, 3, 2], [1, 6, 0], [-1, 7, 0]]),
    branches: [sqBranch(1), sqBranch(-1)],
  },
  {
    id: 'cable', label: '(w² − z³)² − 4z⁵w − z⁷', eps: 0.25, U: ID, clipR: 2.35, frame: 2.3, view: [0.4, 0.9], f: cable,
    branches: [(tr, ti) => { const [a, b] = cpow(tr, ti, 4), [c, d] = cpow(tr, ti, 6), [e, g] = cpow(tr, ti, 7); return [a, b, c + e, d + g] }], // (t⁴, t⁶ + t⁷)
  },
]
