/**
 * Meridian discs of the trefoil K = {w² = z³}: for s = σe^{iφ} on K (z = s²,
 * w = s³), the holomorphic disc D_φ = {(s², s³ + u)} meets K transversally at
 * u = 0. On it
 *     F_φ(u) = f(s², s³ + u) = (2s³u + u²)² − 4s¹⁰(s³ + u) − s¹⁴
 *            ≈ 4s⁶ (u² − s⁷ − …)       for small u,
 * so F_φ has two zeros near ±s^{7/2} (where the cable crosses D_φ) and one
 * critical point u* ≈ s⁴/2 between them. The page arg f = θ meets D_φ in the
 * level set arg F_φ = θ: two arcs, from the wall to each zero, which touch
 * (and reconnect) exactly when arg F_φ(u*) = θ. verify-disc.ts counts these.
 *
 * The wall is the torus |g| = Cρ⁶ of the cut in step 4 (g = w² − z³ = 2s³u + u²).
 */
import { sigmaOf, toUnit, proj } from './cable'

export type C = [number, number]
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]]
const sc = (k: number, a: C): C => [k * a[0], k * a[1]]
const pw = (a: C, n: number): C => { let r: C = [1, 0]; for (let i = 0; i < n; i++) r = mul(r, a); return r }
const div = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }

export class Disc {
  s: C = [1, 0]
  s3: C = [1, 0]; s4: C = [1, 0]; s10: C = [1, 0]; s13: C = [1, 0]; s14: C = [1, 0]
  rho: number
  constructor(rho: number, phi = 0) { this.rho = rho; this.at(phi) }
  at(phi: number): this {
    const sg = sigmaOf(this.rho)
    this.s = [sg * Math.cos(phi), sg * Math.sin(phi)]
    this.s3 = pw(this.s, 3); this.s4 = pw(this.s, 4); this.s10 = pw(this.s, 10); this.s13 = pw(this.s, 13); this.s14 = pw(this.s, 14)
    return this
  }
  /** g = 2s³u + u² */
  g(u: C): C { return add(sc(2, mul(this.s3, u)), mul(u, u)) }
  /** F(u) = g² − 4s¹⁰(s³ + u) − s¹⁴ */
  F(u: C): C { const g = this.g(u); return add(add(mul(g, g), sc(-4, mul(this.s10, add(this.s3, u)))), sc(-1, this.s14)) }
  /** F'(u) = 2g(2s³ + 2u) − 4s¹⁰ */
  dF(u: C): C { return add(mul(sc(2, this.g(u)), sc(2, add(this.s3, u))), sc(-4, this.s10)) }
  d2F(u: C): C { const a = add(this.s3, u); return add(sc(8, mul(a, a)), sc(4, this.g(u))) }
  /** Newton for a zero of F from u0. */
  zero(u0: C): C { let u = u0; for (let i = 0; i < 40; i++) u = add(u, sc(-1, div(this.F(u), this.dF(u)))); return u }
  /** The critical point between the two zeros (Newton on F' from s⁴/2). */
  crit(): C { let u = sc(0.5, this.s4); for (let i = 0; i < 40; i++) u = add(u, sc(-1, div(this.dF(u), this.d2F(u)))); return u }
  /** Rough wall radius (|g| = Cρ⁶ ≈ 2|s|³|u|). */
  wall(Cc: number): number { return (Cc * this.rho ** 6) / (2 * Math.hypot(...this.s3)) }
  /**
   * The wall |g| = Cρ⁶ along the ray arg u = ψ. |g| increases along every ray for
   * |u| < |s|³ (g = u(u + 2s³)), and needs C < |s|⁶/ρ⁶ so the wall closes up
   * around u = 0 before the disc reaches the other sheet w = −s³.
   */
  wallAt(psi: number, Cc: number): C {
    let lo = 0, hi = Math.hypot(...this.s3)
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2, g = this.g([m * Math.cos(psi), m * Math.sin(psi)])
      if (Math.hypot(g[0], g[1]) < Cc * this.rho ** 6) lo = m; else hi = m
    }
    return [lo * Math.cos(psi), lo * Math.sin(psi)]
  }
  /** The disc point (s², s³ + u) on the sphere S_ρ (weighted push) and in the picture. */
  picture(u: C): [number, number, number] {
    return proj(this.picture4(u))
  }
  /** The disc point (s², s³ + u), pushed onto S_ρ, as a point of the unit S³. */
  picture4(u: C): [number, number, number, number] {
    const z = mul(this.s, this.s), w = add(this.s3, u)
    return toUnit(z[0], z[1], w[0], w[1], this.rho)
  }
}

/** g = w'² − z'³ at a point of the unit sphere (= g/ρ⁶ on S_ρ, since g has weighted degree 6). */
export function gUnit(p: ArrayLike<number>): C {
  const z: C = [p[0], p[1]], w: C = [p[2], p[3]]
  return add(mul(w, w), sc(-1, pw(z, 3)))
}

/**
 * The wall of the tube N(K) = {|g| ≤ Cρ⁶} on S_ρ, parametrised by the disc φ and
 * α = arg g: the point of S_ρ (as a unit-sphere point) with g = Cρ⁶ e^{iα}, found
 * on the disc D_φ (u = −s³ + √(s⁶ + c e^{iα}), the root near 0) and pushed onto the
 * sphere; g is weighted homogeneous, so the push keeps arg g and scales |g|, and c
 * is corrected until |g| = Cρ⁶ on the sphere. α = const is a longitude: the edge of
 * the trefoil page arg g = α on the wall.
 */
export function wallPoint4(d: Disc, alpha: number, Cc: number): [number, number, number, number] {
  let c = Cc * d.rho ** 6
  let p: [number, number, number, number] = [1, 0, 0, 0]
  for (let it = 0; it < 30; it++) {
    const s6 = mul(d.s3, d.s3)
    const r = add(s6, [c * Math.cos(alpha), c * Math.sin(alpha)])
    const m = Math.sqrt(Math.hypot(r[0], r[1])), an = Math.atan2(r[1], r[0]) / 2
    const sq: C = [m * Math.cos(an), m * Math.sin(an)]
    // root near 0: −s³ ± √(…), the one with the smaller modulus
    const u1 = add(sc(-1, d.s3), sq), u2 = add(sc(-1, d.s3), sc(-1, sq))
    const u = Math.hypot(...u1) < Math.hypot(...u2) ? u1 : u2
    p = d.picture4(u)
    const g = gUnit(p), k = Math.hypot(g[0], g[1])
    c *= Cc / k
    if (Math.abs(k - Cc) < 1e-10 * Cc) break
  }
  return p
}

/** Angles φ ∈ [0, 2π) where the arcs reconnect for the page θ: arg F_φ(u*) = θ. */
export function reconnections(rho: number, theta: number, samples = 8192): { phis: number[]; winding: number } {
  const d = new Disc(rho)
  const arg = (phi: number) => { d.at(phi); const v = d.F(d.crit()); return Math.atan2(v[1], v[0]) }
  const phis: number[] = []
  let prev = arg(0) - theta, total = 0
  for (let i = 1; i <= samples; i++) {
    const phi = (2 * Math.PI * i) / samples
    let a = arg(phi) - theta
    // unwrap relative to prev
    let da = a - prev
    da -= 2 * Math.PI * Math.round(da / (2 * Math.PI))
    const before = prev, after = prev + da
    // crossing of a multiple of 2π
    const k0 = Math.floor(before / (2 * Math.PI)), k1 = Math.floor(after / (2 * Math.PI))
    if (k0 !== k1) {
      const target = 2 * Math.PI * Math.max(k0, k1)
      const t = (target - before) / (after - before)
      phis.push((2 * Math.PI * (i - 1 + t)) / samples)
    }
    total += da
    prev = after
  }
  return { phis, winding: total / (2 * Math.PI) }
}
