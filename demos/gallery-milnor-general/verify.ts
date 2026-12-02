/**
 * Checks for gallery-milnor-general (run: npx tsx demos/gallery-milnor-general/verify.ts [n]).
 *  1. the hand-written evaluators agree with the polynomials built from the repo's algebra (src/math);
 *  2. every branch parametrisation lies on f = 0;
 *  3. the meshed pages: Euler characteristic χ = V − E + F and number of boundary circles,
 *     to compare with χ = 1 − μ and r (number of link components), at several θ;
 *  4. timing of the field and of one extraction.
 */
import { add, mul, pow, sub, vars } from '../../src/math/algebra'
import { evaluate, gradient } from '../../src/math/polynomial'
import { branchCurve, PageField } from './pages'
import { SINGULARITIES } from './singularities'

const [z, w] = vars(2)
const POLYS: Record<string, ReturnType<typeof add>> = {
  lines: mul(z, w, sub(z, w)),
  lines4: mul(z, w, sub(z, w), add(z, w)),
  zwzw2: mul(z, w, sub(z, pow(w, 2))),
  unk2: mul(sub(z, pow(w, 2)), sub(z, pow(w, 3))),
  axis: mul(z, sub(pow(z, 2), pow(w, 3))),
  trefcinq: mul(sub(pow(z, 2), pow(w, 3)), sub(pow(z, 2), pow(w, 5))),
  sqtref: sub(pow(sub(pow(w, 2), pow(z, 3)), 2), pow(z, 7)),
  trefoils: mul(sub(pow(z, 2), pow(w, 3)), sub(pow(z, 3), pow(w, 2))),
  cable: sub(sub(pow(sub(pow(w, 2), pow(z, 3)), 2), mul(4, pow(z, 5), w)), pow(z, 7)),
}
const MU: Record<string, number> = { lines: 4, lines4: 9, zwzw2: 6, unk2: 3, axis: 7, trefoils: 11, trefcinq: 17, sqtref: 17, cable: 16 }
const only = process.argv[3]?.split(',')

/** Gauss linking integral of two closed polygons in R³. */
function linking(a: Float64Array, b: Float64Array): number {
  let s = 0
  const na = a.length / 3, nb = b.length / 3
  for (let i = 0; i < na; i++) {
    const i1 = (i + 1) % na
    const ax = (a[3 * i] + a[3 * i1]) / 2, ay = (a[3 * i + 1] + a[3 * i1 + 1]) / 2, az = (a[3 * i + 2] + a[3 * i1 + 2]) / 2
    const dax = a[3 * i1] - a[3 * i], day = a[3 * i1 + 1] - a[3 * i + 1], daz = a[3 * i1 + 2] - a[3 * i + 2]
    for (let j = 0; j < nb; j++) {
      const j1 = (j + 1) % nb
      const bx = (b[3 * j] + b[3 * j1]) / 2, by = (b[3 * j + 1] + b[3 * j1 + 1]) / 2, bz = (b[3 * j + 2] + b[3 * j1 + 2]) / 2
      const dbx = b[3 * j1] - b[3 * j], dby = b[3 * j1 + 1] - b[3 * j + 1], dbz = b[3 * j1 + 2] - b[3 * j + 2]
      const rx = ax - bx, ry = ay - by, rz = az - bz
      const r3 = Math.pow(rx * rx + ry * ry + rz * rz, 1.5)
      s += (rx * (day * dbz - daz * dby) + ry * (daz * dbx - dax * dbz) + rz * (dax * dby - day * dbx)) / r3
    }
  }
  return s / (4 * Math.PI)
}

/** χ, boundary loops, edges on the cut sphere, non-manifold edges of a mesh. */
function topology(m: { position: Float32Array; index: Uint32Array }, R: number) {
  const V = m.position.length / 3, F = m.index.length / 3
  const edges = new Map<number, number>()
  for (let t = 0; t < m.index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = m.index[t + e], b = m.index[t + ((e + 1) % 3)]
    const key = Math.min(a, b) * 67108864 + Math.max(a, b)
    edges.set(key, (edges.get(key) ?? 0) + 1)
  }
  const onSphere = (v: number) => Math.abs(Math.hypot(m.position[3 * v], m.position[3 * v + 1], m.position[3 * v + 2]) - R) < 1e-4
  let nonManifold = 0, sphereEdges = 0
  const adj = new Map<number, number[]>()
  for (const [key, c] of edges) {
    if (c > 2) nonManifold++
    if (c !== 1) continue
    const a = Math.floor(key / 67108864), b = key % 67108864
    if (onSphere(a) && onSphere(b)) sphereEdges++
    ;(adj.get(a) ?? adj.set(a, []).get(a)!).push(b)
    ;(adj.get(b) ?? adj.set(b, []).get(b)!).push(a)
  }
  const seen = new Set<number>()
  let loops = 0
  for (const v of adj.keys()) {
    if (seen.has(v)) continue
    loops++
    const st = [v]
    while (st.length) { const x = st.pop()!; if (seen.has(x)) continue; seen.add(x); for (const y of adj.get(x)!) st.push(y) }
  }
  return { V, F, chi: V - edges.size + F, loops, sphereEdges, nonManifold }
}

const n = Number(process.argv[2] ?? 128)
const out = new Float64Array(6)
for (const spec of SINGULARITIES) {
  if (only && !only.includes(spec.id)) continue
  // 1. evaluator vs Poly
  let err = 0
  for (let k = 0; k < 200; k++) {
    const p = [{ re: Math.random() - 0.5, im: Math.random() - 0.5 }, { re: Math.random() - 0.5, im: Math.random() - 0.5 }]
    spec.f(p[0].re, p[0].im, p[1].re, p[1].im, out)
    const F = evaluate(POLYS[spec.id], p), G = gradient(POLYS[spec.id], p)
    err = Math.max(err, Math.abs(F.re - out[0]), Math.abs(F.im - out[1]), Math.abs(G[0].re - out[2]), Math.abs(G[0].im - out[3]), Math.abs(G[1].re - out[4]), Math.abs(G[1].im - out[5]))
  }
  // 2. branches on f = 0
  let berr = 0
  for (const br of spec.branches) for (let k = 0; k < 50; k++) {
    const s = Math.random() * 2 * Math.PI, r = 0.3 + 0.5 * Math.random()
    const [a, b, c, d] = br(r * Math.cos(s), r * Math.sin(s))
    spec.f(a, b, c, d, out)
    berr = Math.max(berr, Math.hypot(out[0], out[1]) / Math.max(1e-300, Math.hypot(a, b, c, d) ** 3))
  }
  console.log(`\n${spec.label}: evaluator max err ${err.toExponential(1)}, branch residual ${berr.toExponential(1)}`)

  // 3. topology of the pages
  let t0 = performance.now()
  const field = new PageField(spec, { n })
  console.log(`  field n=${n}: ${(performance.now() - t0).toFixed(0)} ms, ${(field.bytes / 1e6).toFixed(1)} MB`)
  const curves = spec.branches.map((_, k) => branchCurve(spec, k, 600))
  const lks: string[] = []
  for (let a = 0; a < curves.length; a++) for (let b = a + 1; b < curves.length; b++) lks.push(`lk(${a},${b})=${linking(curves[a], curves[b]).toFixed(3)}`)
  console.log(`  branches r=${curves.length}; ${lks.join(' ')}`)
  for (const theta of [0.3, 1.1, 1.7, 2.5, 3.1, 3.8, 4.4, 5.2, 5.9]) {
    t0 = performance.now()
    const one = topology(field.extract(theta), spec.clipR)
    const dt = performance.now() - t0
    const two = topology(field.extract(theta, true, false), spec.clipR)
    console.log(`  θ=${theta}: ${dt.toFixed(0)} ms | page: χ=${one.chi} (1−μ=${1 - MU[spec.id]}) loops=${one.loops} cut=${one.sphereEdges} nm=${one.nonManifold} | union: χ=${two.chi} (2−2μ=${2 - 2 * MU[spec.id]}) loops=${two.loops} cut=${two.sphereEdges} nm=${two.nonManifold}`)
  }
}
