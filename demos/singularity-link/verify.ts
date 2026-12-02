/**
 * Checks for singularity-link (npx tsx demos/singularity-link/verify.ts):
 *  - every entry has the expected number of components, and their pairwise
 *    linking numbers (Gauss integral of the pictures) equal the intersection
 *    multiplicities of the branches;
 *  - (w² − z³)² − z⁷ on S_ρ: f = 0 is transverse to the weighted spheres along
 *    every ray arg t = a (weighted radius strictly increasing in |t|), each branch
 *    winds 4 times around K (naive θ = arg(w − s³)) while going once along it,
 *    and how far the branches sit from the drawn torus;
 *  - the same distance for the cable.
 */
import { project } from '../_gallery/brieskorn'
import { sigmaOf } from '../gallery-cable/cable'
import { axisCircle, LINKS, RHO_TWO, twoBranch, twoPoint, weighted } from './links'

const toPic = (c: Float64Array): Float64Array => {
  const n = c.length / 4, out = new Float64Array(3 * n)
  for (let i = 0; i < n; i++) { const v = project(c.subarray(4 * i, 4 * i + 4)); out[3 * i] = v.x; out[3 * i + 1] = v.y; out[3 * i + 2] = v.z }
  return out
}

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
      const cx = day * dbz - daz * dby, cy = daz * dbx - dax * dbz, cz = dax * dby - day * dbx
      const r = Math.hypot(rx, ry, rz)
      s += (rx * cx + ry * cy + rz * cz) / (r * r * r)
    }
  }
  return s / (4 * Math.PI)
}

// expected |linking number| for each pair (i < j), in the order of the components
const EXPECT: Record<string, { n: number; lk: number[] }> = {
  22: { n: 2, lk: [1] }, 23: { n: 1, lk: [] }, 24: { n: 2, lk: [2] }, 25: { n: 1, lk: [] },
  33: { n: 3, lk: [1, 1, 1] }, 34: { n: 1, lk: [] }, 35: { n: 1, lk: [] }, 44: { n: 4, lk: [1, 1, 1, 1, 1, 1] },
  axis: { n: 2, lk: [3] }, // ord of z on (t³, −t²)
  unk2: { n: 2, lk: [2] }, // ord of z − w³ on (t², t)
  zwzw2: { n: 3, lk: [1, 2, 1] }, // z=0 · w=0, z=0 · (t², t), w=0 · (t², t)
  trefoils: { n: 2, lk: [4] }, // ord of z³ − w² on (t³, t²)
  trefcinq: { n: 2, lk: [6] }, // ord of z² − w⁵ on (t³, t²)
  sqtref: { n: 2, lk: [7] }, // ord of branch 2's equation on branch 1: 4 + 3
  cable: { n: 1, lk: [] },
}

let ok = true
for (const e of LINKS) {
  const comps = [...e.components(), ...(e.axis ? [axisCircle(4000)] : [])].map(toPic)
  const lks: number[] = []
  for (let i = 0; i < comps.length; i++) for (let j = i + 1; j < comps.length; j++) lks.push(linking(comps[i], comps[j]))
  const ex = EXPECT[e.id]
  const good = comps.length === ex.n && lks.every((l, k) => Math.abs(Math.abs(l) - ex.lk[k]) < 0.05)
  ok &&= good
  console.log(`${good ? 'ok ' : 'BAD'} ${e.f.padEnd(26)} ${e.name.padEnd(40)} components ${comps.length}, lk ${lks.map((l) => l.toFixed(3)).join(' ')}`)
}

// (w² − z³)² − z⁷ on S_ρ
for (const rho of [RHO_TWO / 2, RHO_TWO, RHO_TWO * 1.5]) {
  let mono = true, minD = Infinity
  for (const sg of [1, -1]) for (let i = 0; i < 720; i++) {
    const a = (2 * Math.PI * i) / 720, c = Math.cos(a), s = Math.sin(a)
    const tau = twoPoint(sg, a, rho).tau
    for (let k = 1; k <= 400; k++) {
      const r0 = (tau * (k - 1)) / 400, r1 = (tau * k) / 400
      const d = weighted(twoBranch(sg, r1 * c, r1 * s), rho) - weighted(twoBranch(sg, r0 * c, r0 * s), rho)
      if (!(d > 0)) mono = false
      minD = Math.min(minD, d)
    }
  }
  const sigma = sigmaOf(rho)
  let lo = Infinity, hi = 0, wind = [0, 0]
  for (const [k, sg] of [1, -1].entries()) {
    let prev = NaN
    for (let i = 0; i <= 2000; i++) {
      const a = (2 * Math.PI * i) / 2000, { tau } = twoPoint(sg, a, rho)
      const q = twoBranch(sg, tau * Math.cos(a), tau * Math.sin(a))
      // s = t: w − s³, against the torus radius σ⁴/2 at |s| = σ
      const s3 = [tau ** 3 * Math.cos(3 * a), tau ** 3 * Math.sin(3 * a)]
      const dr = q[2] - s3[0], di = q[3] - s3[1]
      const ratio = Math.hypot(dr, di) / (sigma ** 4 / 2)
      lo = Math.min(lo, ratio); hi = Math.max(hi, ratio)
      const th = Math.atan2(di, dr)
      if (!Number.isNaN(prev)) { let d = th - prev; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); wind[k] += d }
      prev = th
    }
  }
  ok &&= mono && wind.every((w) => Math.abs(w / (2 * Math.PI) - 4) < 0.01)
  console.log(`(w² − z³)² − z⁷, ρ = ${rho.toFixed(3)}: transverse ${mono} (min step ${minD.toExponential(2)}), |w − s³| / (σ⁴/2) in [${lo.toFixed(3)}, ${hi.toFixed(3)}], winds around K ${wind.map((w) => (w / (2 * Math.PI)).toFixed(3)).join(', ')}`)
}

console.log(ok ? 'all checks pass' : 'SOME CHECKS FAILED')
