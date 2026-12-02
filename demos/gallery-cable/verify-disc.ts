/**
 * The meridian-disc picture of step 5 (npx tsx demos/gallery-cable/verify-disc.ts).
 *  - On each disc D_φ, F_φ has exactly 2 zeros inside the wall (winding of F_φ round the wall = 2),
 *    and exactly one critical point inside it (the other two roots of the cubic F' lie outside).
 *  - Reconnections: arg F_φ(u*) − θ winds |13| times as φ goes once round K, so 13 events.
 *  - arg F_φ is monotone round the wall, so the page enters each disc at exactly two points (the fins).
 */
import { Disc, reconnections, type C } from './disc'

const RHO = 0.03, CC = Number(process.argv[2] ?? 0.25)
console.log(`wall |g| = ${CC}ρ⁶; |s|⁶/ρ⁶ = ${(new Disc(RHO).at(0), Math.hypot(...new Disc(RHO).s3) ** 2 / RHO ** 6).toFixed(3)} (must exceed it)`)
const d = new Disc(RHO)
let minWind = 99, maxWind = -99, innerCrit = 0, critMax = 0, otherMin = Infinity
for (let i = 0; i < 720; i++) {
  const phi = (2 * Math.PI * i) / 720
  d.at(phi)
  const R = Math.min(...Array.from({ length: 36 }, (_, j) => Math.hypot(...d.wallAt((2 * Math.PI * j) / 36, CC))))
  let tot = 0, prev = Math.atan2(...(([a, b]) => [b, a] as [number, number])(d.F(d.wallAt(0, CC))))
  for (let j = 1; j <= 720; j++) {
    const a = (2 * Math.PI * j) / 720, v = d.F(d.wallAt(a, CC))
    let da = Math.atan2(v[1], v[0]) - prev
    da -= 2 * Math.PI * Math.round(da / (2 * Math.PI)); tot += da; prev += da
  }
  const w = Math.round(tot / (2 * Math.PI))
  minWind = Math.min(minWind, w); maxWind = Math.max(maxWind, w)
  // critical points: the cubic F' has roots near s⁴/2, −s³, −2s³ (approximately); check by Newton from those
  const u0 = d.crit()
  critMax = Math.max(critMax, Math.hypot(...u0) / R)
  const s3 = d.s3
  for (const start of [[-s3[0], -s3[1]], [-2 * s3[0], -2 * s3[1]]] as C[]) {
    let u = start
    for (let k = 0; k < 60; k++) { const a = d.dF(u), b = d.d2F(u), q = [(a[0] * b[0] + a[1] * b[1]) / (b[0] ** 2 + b[1] ** 2), (a[1] * b[0] - a[0] * b[1]) / (b[0] ** 2 + b[1] ** 2)]; u = [u[0] - q[0], u[1] - q[1]] }
    otherMin = Math.min(otherMin, Math.hypot(...u) / R)
  }
  innerCrit++
}
console.log(`winding of F_φ round the wall: ${minWind}..${maxWind} (zeros inside); critical point u*: |u*|/(min wall radius) ≤ ${critMax.toFixed(3)}; other critical points: |u|/(min wall radius) ≥ ${otherMin.toFixed(2)}`)
for (const theta of [0.3, 1.9, 3.7, 5.2]) {
  const r = reconnections(RHO, theta)
  console.log(`θ=${theta}: arg F(u*) winds ${r.winding.toFixed(3)} times; ${r.phis.length} reconnections at φ/2π = ${r.phis.map((p) => (p / (2 * Math.PI)).toFixed(3)).join(' ')}`)
}

// fins: the page meets the wall circle in exactly 2 points (arg F_φ monotone on the wall)
{
  let monotone = true
  for (let i = 0; i < 720; i++) {
    d.at((2 * Math.PI * i) / 720)
    let prev = NaN
    for (let j = 0; j <= 1440; j++) {
      const a = (2 * Math.PI * j) / 1440, v = d.F(d.wallAt(a, CC))
      const ang = Math.atan2(v[1], v[0])
      if (!Number.isNaN(prev)) { let da = ang - prev; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI)); if (da <= 0) monotone = false }
      prev = ang
    }
  }
  console.log(`arg F_φ strictly increasing round the wall for every φ: ${monotone} (so every page meets each wall circle in exactly 2 points, the fins)`)
}
