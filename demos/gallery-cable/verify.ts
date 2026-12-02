/**
 * Checks for gallery-cable (npx tsx demos/gallery-cable/verify.ts):
 *  - linking numbers (Gauss integral) of the companion trefoil K with: the cable C,
 *    a meridian, the naive longitude θ = 0, and the Seifert longitude θ = −3φ;
 *  - the cable lies near the torus: |t|⁷ / σ^{7/2} over the cable;
 *  - transversality of f = 0 to the weighted spheres: along every ray arg t = a the
 *    weighted radius of C(t) is strictly increasing in |t| (no critical points).
 */
import { cablePoint, companionPoint, sampleCurve, sigmaOf, torusPoint } from './cable'

function linking(a: Float64Array, b: Float64Array): number {
  let s = 0
  const na = a.length / 3, nb = b.length / 3
  for (let i = 0; i < na; i++) {
    const i1 = (i + 1) % na
    const ax = (a[3 * i] + a[3 * i1]) / 2, ay = (a[3 * i + 1] + a[3 * i1 + 1]) / 2, az = (a[3 * i + 2] + a[3 * i1 + 2]) / 2
    const dax = a[3 * i1] - a[3 * i], day = a[3 * i1 + 1] - a[3 * i + 1], daz = a[3 * i1 + 2] - a[3 * i + 2]
    for (let j = 0; j < nb; j++) {
      const j1 = (j + 1) % nb
      const rx = ax - (b[3 * j] + b[3 * j1]) / 2, ry = ay - (b[3 * j + 1] + b[3 * j1 + 1]) / 2, rz = az - (b[3 * j + 2] + b[3 * j1 + 2]) / 2
      const dbx = b[3 * j1] - b[3 * j], dby = b[3 * j1 + 1] - b[3 * j + 1], dbz = b[3 * j1 + 2] - b[3 * j + 2]
      s += (rx * (day * dbz - daz * dby) + ry * (daz * dbx - dax * dbz) + rz * (dax * dby - day * dbx)) / Math.pow(rx * rx + ry * ry + rz * rz, 1.5)
    }
  }
  return s / (4 * Math.PI)
}

for (const rho of [0.003, 0.01, 0.03, 0.1, 0.2]) {
  const N = 2000
  const K = sampleCurve((u) => companionPoint(u, rho), N)
  const C = sampleCurve((u) => cablePoint(u, rho).x, 2 * N)
  const mer = sampleCurve((u) => torusPoint(0.7, u, rho), 400)
  const lamN = sampleCurve((u) => torusPoint(u, 0, rho), N)
  const lamS = sampleCurve((u) => torusPoint(u, -3 * u, rho), N)
  let tmin = Infinity, tmax = 0
  const sg = sigmaOf(rho)
  for (let i = 0; i < 720; i++) { const t = cablePoint((2 * Math.PI * i) / 720, rho).tau; const q = t ** 7 / sg ** 3.5; tmin = Math.min(tmin, q); tmax = Math.max(tmax, q) }
  console.log(`ρ=${rho}: lk(K,C)=${linking(K, C).toFixed(3)} lk(K,meridian)=${linking(K, mer).toFixed(3)} lk(K,naive λ)=${linking(K, lamN).toFixed(3)} lk(K,Seifert λ)=${linking(K, lamS).toFixed(3)} | |t|⁷/σ^3.5 ∈ [${tmin.toFixed(3)}, ${tmax.toFixed(3)}], |t| ≈ ${Math.sqrt(sg).toFixed(3)}`)
}

// transversality: weighted radius along rays of the branch C(t) = (t⁴, t⁶ + t⁷), |t| ∈ (0, 0.75]
const wrad = (r: number, a: number) => {
  // ρ with |t⁴|²/ρ⁴ + |t⁶+t⁷|²/ρ⁶ = 1
  const z2 = r ** 8, w2 = r ** 12 * (1 + 2 * r * Math.cos(a) + r * r)
  let lo = -40, hi = 5
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2, p = Math.exp(m); if (z2 / p ** 4 + w2 / p ** 6 > 1) lo = m; else hi = m }
  return Math.exp((lo + hi) / 2)
}
let worst = Infinity, maxRho = 0
for (let i = 0; i < 360; i++) {
  const a = (2 * Math.PI * i) / 360
  let prev = 0
  for (let k = 1; k <= 3000; k++) {
    const r = (0.75 * k) / 3000, v = wrad(r, a)
    worst = Math.min(worst, v - prev); prev = v
    if (k === 3000) maxRho = Math.max(maxRho, v)
  }
}
console.log(`weighted radius strictly increasing along every ray up to |t| = 0.75 (min step ${worst.toExponential(2)}); covers ρ up to ${(0.0 + Math.min(...Array.from({ length: 360 }, (_, i) => wrad(0.75, (2 * Math.PI * i) / 360)))).toFixed(3)}`)
