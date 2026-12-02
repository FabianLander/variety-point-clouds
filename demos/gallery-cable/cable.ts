/**
 * The link of f = (w² − z³)² − 4z⁵w − z⁷ as a cable of the trefoil.
 *
 * Branch of f = 0 (verified in ../gallery-milnor-general): C(t) = (t⁴, t⁶ + t⁷).
 * Truncating its Puiseux series w = z^{3/2} + z^{7/4} after the first term gives
 * the companion K: w² = z³, K(s) = (s², s³). On the cable s = t² and
 * w − s³ = t⁷, so the naive coordinates
 *     φ = arg s           (along the companion; s once round = K once round)
 *     θ = arg(w − s³)     (around the companion)
 * see the cable as φ = 2a, θ = 7a (a = arg t).
 *
 * Spheres: we use the weighted spheres S_ρ = {|z|²/ρ⁴ + |w|²/ρ⁶ = 1} (weights
 * 2, 3 of the companion), rescaled to the unit sphere by (z, w) ↦ (z/ρ², w/ρ³)
 * and projected exactly as in ../_gallery/brieskorn.ts. The rescaling is by a
 * real λ with weights (λ²z, λ³w), which preserves arg s and arg(w − s³), so
 * the chart coordinates above are exact on the picture. The weighted norm is
 * a rug function, so for small ρ the link on S_ρ is isotopic to the link on
 * small round spheres (Durfee); verify.ts checks transversality of f = 0 to
 * S_ρ along the branch for the range of ρ offered.
 */

/** Weighted normalisation: λ > 0 with |λ²z|²/ρ⁴ + |λ³w|²/ρ⁶ = 1; returns the unit-sphere point (λ²z/ρ², λ³w/ρ³). */
export function toUnit(zr: number, zi: number, wr: number, wi: number, rho: number): [number, number, number, number] {
  const A = (zr * zr + zi * zi) / rho ** 4, B = (wr * wr + wi * wi) / rho ** 6
  // A x² + B x³ = 1 in x = λ² (monotone): bisection in log x
  let lo = -60, hi = 60
  for (let i = 0; i < 90; i++) {
    const m = (lo + hi) / 2, x = Math.exp(m)
    if (A * x * x + B * x * x * x < 1) lo = m; else hi = m
  }
  const x = Math.exp((lo + hi) / 2), l2 = x, l3 = x * Math.sqrt(x)
  return [(l2 * zr) / rho ** 2, (l2 * zi) / rho ** 2, (l3 * wr) / rho ** 3, (l3 * wi) / rho ** 3]
}

/** Stereographic projection of the unit-sphere point, as in brieskorn.ts project(). */
export function proj(p: [number, number, number, number]): [number, number, number] {
  const d = 1 / Math.max(1 - p[3], 1e-9)
  return [p[0] * d, p[2] * d, -p[1] * d]
}

const cmul = (ar: number, ai: number, br: number, bi: number): [number, number] => [ar * br - ai * bi, ar * bi + ai * br]
const cpow = (r: number, i: number, n: number): [number, number] => {
  let a: [number, number] = [1, 0]
  for (let k = 0; k < n; k++) a = cmul(a[0], a[1], r, i)
  return a
}

/** The cable point at a = arg t on S_ρ (|t| solved), as a picture point; also returns |t|. */
export function cablePoint(a: number, rho: number): { x: [number, number, number]; tau: number; p4: [number, number, number, number] } {
  const c = Math.cos(a), s = Math.sin(a)
  let lo = 0, hi = 1
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2
    const [z0, z1] = cpow(m * c, m * s, 4), [a0, a1] = cpow(m * c, m * s, 6), [b0, b1] = cpow(m * c, m * s, 7)
    const N = (z0 * z0 + z1 * z1) / rho ** 4 + ((a0 + b0) ** 2 + (a1 + b1) ** 2) / rho ** 6
    if (N < 1) lo = m; else hi = m
  }
  const m = (lo + hi) / 2
  const [z0, z1] = cpow(m * c, m * s, 4), [a0, a1] = cpow(m * c, m * s, 6), [b0, b1] = cpow(m * c, m * s, 7)
  const p4: [number, number, number, number] = [z0 / rho ** 2, z1 / rho ** 2, (a0 + b0) / rho ** 3, (a1 + b1) / rho ** 3]
  return { x: proj(p4), tau: m, p4 }
}

/** |s| of the companion on S_ρ: σ⁴/ρ⁴ + σ⁶/ρ⁶ = 1, i.e. σ = kρ with k⁴ + k⁶ = 1. */
export function sigmaOf(rho: number): number {
  let lo = 0, hi = 1
  for (let i = 0; i < 60; i++) { const k = (lo + hi) / 2; if (k ** 4 + k ** 6 < 1) lo = k; else hi = k }
  return ((lo + hi) / 2) * rho
}

/** The companion trefoil at φ = arg s. */
export function companionPoint(phi: number, rho: number): [number, number, number] {
  return proj(companionPoint4(phi, rho))
}
/** The companion as a point of S³ (unit sphere, before projecting). */
export function companionPoint4(phi: number, rho: number): [number, number, number, number] {
  const sg = sigmaOf(rho)
  const [z0, z1] = cpow(sg * Math.cos(phi), sg * Math.sin(phi), 2), [w0, w1] = cpow(sg * Math.cos(phi), sg * Math.sin(phi), 3)
  return [z0 / rho ** 2, z1 / rho ** 2, w0 / rho ** 3, w1 / rho ** 3]
}

/** Torus around the companion: (s², s³ + r e^{iθ}) with |s| = σ, r = σ^{7/2} (the cable's |t⁷|), put on S_ρ. */
export function torusPoint(phi: number, theta: number, rho: number, rScale = 1): [number, number, number] {
  return proj(torusPoint4(phi, theta, rho, rScale))
}
export function torusPoint4(phi: number, theta: number, rho: number, rScale = 1): [number, number, number, number] {
  const sg = sigmaOf(rho), r = rScale * sg ** 3.5
  const sr = sg * Math.cos(phi), si = sg * Math.sin(phi)
  const [z0, z1] = cpow(sr, si, 2), [w0, w1] = cpow(sr, si, 3)
  return toUnit(z0, z1, w0 + r * Math.cos(theta), w1 + r * Math.sin(theta), rho)
}

/** Sample a closed curve of S³ points (n × 4). */
export function sampleCurve4(f: (u: number) => ArrayLike<number>, n: number): Float64Array {
  const out = new Float64Array(4 * n)
  for (let i = 0; i < n; i++) out.set(f((2 * Math.PI * i) / n), 4 * i)
  return out
}

/** Sample a closed curve of picture points. */
export function sampleCurve(f: (u: number) => [number, number, number], n: number): Float64Array {
  const out = new Float64Array(3 * n)
  for (let i = 0; i < n; i++) out.set(f((2 * Math.PI * i) / n), 3 * i)
  return out
}

/** Naive-to-Seifert shift: θ_S = θ_naive + FRAMING_SHIFT · φ (verified: lk(K, naive longitude) = 3). */
export const FRAMING_SHIFT = 3
