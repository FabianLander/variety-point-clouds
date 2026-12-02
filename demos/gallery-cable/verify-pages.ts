/**
 * How a page of the cable's Milnor fibration is built from the trefoil's
 * (npx tsx demos/gallery-cable/verify-pages.ts [n] [rho,rho,...]).
 *
 * On S_ρ, F_θ = {arg f = θ} (f the cable) is cut along the torus T = {|g| = c ρ⁶}
 * around the companion K = {g = 0}, g = w² − z³, with c = M · max_cable |g|/ρ⁶.
 * For the outside and inside pieces: components, χ, boundary circles. The
 * outside pieces are compared with the trefoil pages G_{θ/2}, G_{θ/2+π}
 * (distance from each outside vertex to the nearest vertex of either page,
 * restricted to vertices whose nearest trefoil-page vertex is also outside T).
 */
import { PageField, PictureMap, type PageMesh } from '../gallery-milnor-general/pages'
import { cablePoint } from './cable'
import { cableSpec, trefoilSpec } from './pagespecs'

type Mesh = { position: Float32Array | Float64Array; index: Uint32Array | number[] }

function topo(m: Mesh, R: number) {
  const V = m.position.length / 3, F = m.index.length / 3
  const edges = new Map<number, number>()
  for (let t = 0; t < m.index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = m.index[t + e], b = m.index[t + ((e + 1) % 3)]
    const k = Math.min(a, b) * 67108864 + Math.max(a, b)
    edges.set(k, (edges.get(k) ?? 0) + 1)
  }
  const par = new Int32Array(V).map((_, i) => i)
  const find = (x: number): number => (par[x] === x ? x : (par[x] = find(par[x])))
  for (let t = 0; t < m.index.length; t += 3) { const a = find(m.index[t]); par[find(m.index[t + 1])] = a; par[find(m.index[t + 2])] = a }
  const used = new Uint8Array(V)
  for (let t = 0; t < m.index.length; t++) used[m.index[t]] = 1
  let comps = 0, Vu = 0
  for (let i = 0; i < V; i++) if (used[i]) { Vu++; if (find(i) === i) comps++ }
  const adj = new Map<number, number[]>()
  let nm = 0, cut = 0
  for (const [k, c] of edges) {
    if (c > 2) nm++
    if (c !== 1) continue
    const a = Math.floor(k / 67108864), b = k % 67108864
    if (Math.abs(Math.hypot(m.position[3 * a], m.position[3 * a + 1], m.position[3 * a + 2]) - R) < 1e-4) cut++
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
  // per component χ
  const compChi = new Map<number, number>()
  for (let i = 0; i < V; i++) if (used[i]) compChi.set(find(i), (compChi.get(find(i)) ?? 0) + 1)
  for (const [k] of edges) { const r = find(Math.floor(k / 67108864)); compChi.set(r, compChi.get(r)! - 1) }
  for (let t = 0; t < m.index.length; t += 3) { const r = find(m.index[t]); compChi.set(r, compChi.get(r)! + 1) }
  return { chi: Vu - edges.size + F, comps, loops, nm, cut, compChi: [...compChi.values()].sort((a, b) => a - b), find }
}

/** Split a mesh along s = 0 (s per vertex), linear interpolation on edges; returns [s > 0 part, s < 0 part]. */
function split(m: PageMesh, s: Float64Array): [Mesh, Mesh] {
  const pos: number[] = Array.from(m.position)
  const sv: number[] = Array.from(s)
  const cut = new Map<number, number>()
  const cv = (a: number, b: number) => {
    const k = Math.min(a, b) * 67108864 + Math.max(a, b)
    let v = cut.get(k)
    if (v === undefined) {
      const t = sv[a] / (sv[a] - sv[b])
      v = pos.length / 3
      for (let i = 0; i < 3; i++) pos.push(pos[3 * a + i] + t * (pos[3 * b + i] - pos[3 * a + i]))
      sv.push(0); cut.set(k, v)
    }
    return v
  }
  const out: number[][] = [[], []]
  for (let t = 0; t < m.index.length; t += 3) {
    const tri = [m.index[t], m.index[t + 1], m.index[t + 2]]
    for (const side of [0, 1]) {
      const sg = side === 0 ? 1 : -1
      const poly: number[] = []
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3]
        const ia = sg * sv[a] >= 0, ib = sg * sv[b] >= 0
        if (ia) poly.push(a)
        if (ia !== ib && sv[a] !== 0 && sv[b] !== 0) poly.push(cv(a, b))
      }
      for (let k = 1; k + 1 < poly.length; k++) out[side].push(poly[0], poly[k], poly[k + 1])
    }
  }
  const P = new Float64Array(pos)
  return [{ position: P, index: out[0] }, { position: P, index: out[1] }]
}

/** Nearest-vertex distance via a hash grid. */
function nearest(points: Float32Array, h: number) {
  const cells = new Map<string, number[]>()
  for (let i = 0; i < points.length / 3; i++) {
    const k = `${Math.floor(points[3 * i] / h)},${Math.floor(points[3 * i + 1] / h)},${Math.floor(points[3 * i + 2] / h)}`
    ;(cells.get(k) ?? cells.set(k, []).get(k)!).push(i)
  }
  return (x: number, y: number, z: number): number => {
    const cx = Math.floor(x / h), cy = Math.floor(y / h), cz = Math.floor(z / h)
    let best = Infinity
    for (let r = 1; r <= 4 && best === Infinity; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
        const l = cells.get(`${cx + dx},${cy + dy},${cz + dz}`)
        if (l) for (const i of l) best = Math.min(best, Math.hypot(points[3 * i] - x, points[3 * i + 1] - y, points[3 * i + 2] - z))
      }
    }
    return best
  }
}

const n = Number(process.argv[2] ?? 200)
const rhos = (process.argv[3] ?? '0.003,0.01,0.03,0.1').split(',').map(Number)
const M = Number(process.argv[4] ?? 3)
const CLIP = Number(process.argv[5] ?? 2.6)
for (const rho of rhos) {
  const fs = cableSpec(rho, CLIP), gs = trefoilSpec(rho, CLIP)
  const ff = new PageField(fs, { n }), gf = new PageField(gs, { n })
  const gmap = new PictureMap(gs)
  const q = (x: number, y: number, z: number) => { gmap.evalF(x, y, z); return Math.hypot(gmap.out[0], gmap.out[1]) }
  let qc = 0
  for (let i = 0; i < 720; i++) { const p = cablePoint((2 * Math.PI * i) / 720, rho).x; qc = Math.max(qc, q(p[0], p[1], p[2])) }
  const c = M * qc
  console.log(`\nρ=${rho}: cable max |g|/ρ⁶ = ${qc.toFixed(4)}, torus at ${c.toFixed(4)}`)
  for (const theta of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5]) {
    const m = ff.extract(theta)
    const whole = topo(m, fs.clipR)
    const s = new Float64Array(m.position.length / 3)
    for (let i = 0; i < s.length; i++) s[i] = q(m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]) - c
    const [outP, inP] = split(m, s)
    const to = topo(outP, fs.clipR), ti = topo(inP, fs.clipR)
    // distance of the outside piece to the trefoil pages θ/2, θ/2 + π (only where those are outside T too)
    const g1 = gf.extract(theta / 2), g2 = gf.extract(theta / 2 + Math.PI)
    const gpts: number[] = []
    for (const g of [g1, g2]) for (let i = 0; i < g.position.length / 3; i++) {
      if (q(g.position[3 * i], g.position[3 * i + 1], g.position[3 * i + 2]) > c) gpts.push(g.position[3 * i], g.position[3 * i + 1], g.position[3 * i + 2])
    }
    const near = nearest(new Float32Array(gpts), 0.05)
    let dmax = 0, dsum = 0, cnt = 0
    for (let t = 0; t < outP.index.length; t++) {
      const v = (outP.index as number[])[t]
      if (v >= m.position.length / 3) continue // cut vertices on T
      if (s[v] < 0.5 * c) continue // stay a little away from T
      const d = near(m.position[3 * v], m.position[3 * v + 1], m.position[3 * v + 2])
      if (d < Infinity) { dmax = Math.max(dmax, d); dsum += d; cnt++ }
    }
    console.log(`  θ=${theta}: page χ=${whole.chi} loops=${whole.loops} cut=${whole.cut} nm=${whole.nm} | outside: comps=${to.comps} χ=${to.chi} per-comp χ=[${to.compChi}] loops=${to.loops} cut=${to.cut} | inside: comps=${ti.comps} χ=${ti.chi} loops=${ti.loops} cut=${ti.cut} | dist to G: max ${dmax.toFixed(4)} mean ${(dsum / cnt).toFixed(5)}`)
  }
}
