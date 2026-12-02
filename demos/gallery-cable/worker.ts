/// <reference lib="webworker" />
/**
 * One slab of the page fields of the cable f and the trefoil g on S_ρ.
 *  'g'    : the trefoil pages G_{θ/2} and G_{θ/2+π} (attr.z = 0, 1), or just the first with `one`;
 *  'f'    : the cable page F_θ, cut along the torus |g| = c ρ⁶ around the trefoil:
 *           attr.z = 0 / 1 outside (next to G_{θ/2} / G_{θ/2+π}: sign of Re(e^{−iθ/2} g)), 2 inside.
 */
import { joinMeshes, liftMesh, PageField, PictureMap, type PageMesh } from '../gallery-milnor-general/pages'
import { cableSpec, trefoilSpec } from './pagespecs'

interface Chart { ff: PageField; gf: PageField; gmap: PictureMap; flip: boolean }
let charts: Chart[] = []
let C = 0

/** Cut a page along s = 0 (s per vertex, linear on edges); pieces get their own vertices. region(v, side) → attr.z. */
function cutPage(m: PageMesh, s: Float64Array, region: (x: number, y: number, z: number, side: number, prev: number) => number): PageMesh {
  const nv = m.position.length / 3
  const P: number[] = [], N: number[] = [], A: number[] = [], I: number[] = []
  const maps = [new Map<number, number>(), new Map<number, number>()]
  const emit = (side: number, px: number, py: number, pz: number, nx: number, ny: number, nz: number, a0: number, a1: number, prev: number) => {
    const v = P.length / 3
    P.push(px, py, pz)
    const l = Math.hypot(nx, ny, nz) || 1
    N.push(nx / l, ny / l, nz / l)
    A.push(a0, a1, region(px, py, pz, side, prev))
    return v
  }
  const vert = (side: number, v: number) => {
    const k = v
    let r = maps[side].get(k)
    if (r === undefined) {
      r = emit(side, m.position[3 * v], m.position[3 * v + 1], m.position[3 * v + 2], m.normal[3 * v], m.normal[3 * v + 1], m.normal[3 * v + 2], m.attr[3 * v], m.attr[3 * v + 1], m.attr[3 * v + 2])
      maps[side].set(k, r)
    }
    return r
  }
  const cutv = (side: number, a: number, b: number) => {
    const k = nv + Math.min(a, b) * nv + Math.max(a, b)
    let r = maps[side].get(k)
    if (r === undefined) {
      const t = s[a] / (s[a] - s[b])
      const L = (arr: Float32Array, d: number, i: number) => arr[d * a + i] + t * (arr[d * b + i] - arr[d * a + i])
      r = emit(side, L(m.position, 3, 0), L(m.position, 3, 1), L(m.position, 3, 2), L(m.normal, 3, 0), L(m.normal, 3, 1), L(m.normal, 3, 2), L(m.attr, 3, 0), L(m.attr, 3, 1), m.attr[3 * a + 2])
      maps[side].set(k, r)
    }
    return r
  }
  for (let t = 0; t < m.index.length; t += 3) {
    const tri = [m.index[t], m.index[t + 1], m.index[t + 2]]
    for (const side of [0, 1]) {
      const sg = side === 0 ? 1 : -1
      const poly: number[] = []
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3]
        const ia = sg * s[a] >= 0, ib = sg * s[b] >= 0
        if (ia) poly.push(vert(side, a))
        if (ia !== ib) poly.push(cutv(side, a, b))
      }
      for (let k = 1; k + 1 < poly.length; k++) I.push(poly[0], poly[k], poly[k + 1])
    }
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), attr: new Float32Array(A), index: new Uint32Array(I) }
}

/** One chart's piece of the page, in that chart's coordinates. */
function meshChart(ch: Chart, msg: { mode: string; theta: number; one?: boolean; collar?: number; cutTube?: boolean }): PageMesh {
  let m: PageMesh
  if (msg.mode === 'g') {
    m = ch.gf.extract(msg.theta / 2, !msg.one)
    if (msg.cutTube) {
      // step 2: the trefoil pages stop at the wall |g| = Cρ⁶ of the glass tube
      const o = ch.gmap.out, sv = new Float64Array(m.position.length / 3)
      for (let i = 0; i < sv.length; i++) { ch.gmap.evalF(m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]); sv[i] = Math.hypot(o[0], o[1]) - C }
      const cut = cutPage(m, sv, (_x, _y, _z, side, prev) => (side === 1 ? 9 : prev))
      const keep: number[] = []
      for (let t = 0; t < cut.index.length; t += 3) {
        const a = cut.index[t], b = cut.index[t + 1], c = cut.index[t + 2]
        if (cut.attr[3 * a + 2] !== 9 && cut.attr[3 * b + 2] !== 9 && cut.attr[3 * c + 2] !== 9) keep.push(a, b, c)
      }
      m = { ...cut, index: new Uint32Array(keep) }
    }
  } else {
    const raw = ch.ff.extract(msg.theta)
    const s = new Float64Array(raw.position.length / 3)
    const o = ch.gmap.out
    for (let i = 0; i < s.length; i++) {
      ch.gmap.evalF(raw.position[3 * i], raw.position[3 * i + 1], raw.position[3 * i + 2])
      s[i] = Math.hypot(o[0], o[1]) - C
    }
    const c2 = Math.cos(msg.theta / 2), s2 = Math.sin(msg.theta / 2)
    const collar = msg.collar ?? Infinity // step 5: keep only a collar of the outside pieces (attr.z + 4 beyond it, discarded)
    m = cutPage(raw, s, (x, y, z, side) => {
      if (side === 1) return 2
      ch.gmap.evalF(x, y, z)
      return c2 * o[0] + s2 * o[1] >= 0 ? 0 : 1
    })
    if (collar < Infinity) {
      // step 5: keep only a collar of the outside pieces — cut again at |g| = collar · C and drop the far side
      const s2v = new Float64Array(m.position.length / 3)
      for (let i = 0; i < s2v.length; i++) {
        ch.gmap.evalF(m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2])
        s2v[i] = Math.hypot(o[0], o[1]) - collar * C
      }
      const cut2 = cutPage(m, s2v, (_x, _y, _z, side, prev) => (side === 0 ? 9 : prev))
      const keep: number[] = []
      for (let t = 0; t < cut2.index.length; t += 3) {
        const a = cut2.index[t], b = cut2.index[t + 1], c = cut2.index[t + 2]
        if (cut2.attr[3 * a + 2] !== 9 && cut2.attr[3 * b + 2] !== 9 && cut2.attr[3 * c + 2] !== 9) keep.push(a, b, c)
      }
      m = { ...cut2, index: new Uint32Array(keep) }
    }
  }
  return m
}

self.onmessage = (ev: MessageEvent) => {
  const msg = ev.data
  const post = (d: unknown, tr: Transferable[] = []) => (self as DedicatedWorkerGlobalScope).postMessage(d, tr)
  if (msg.type === 'init') {
    charts = []
    const fs = cableSpec(msg.rho, msg.clipR), gs = trefoilSpec(msg.rho, msg.clipR)
    const slab = (n: number) => { const per = Math.ceil(n / msg.K); return { k0: Math.min(n, msg.k * per), k1: Math.min(n, (msg.k + 1) * per) } }
    const nB = Math.max(24, Math.round(0.3 * msg.n))
    // main chart (|x| < R) and the antipodal cap chart (radius 1.03/R there: a sliver of overlap at the seam)
    charts.push({ ff: new PageField(fs, { n: msg.n, ...slab(msg.n) }), gf: new PageField(gs, { n: msg.n, ...slab(msg.n) }), gmap: new PictureMap(gs), flip: false })
    charts.push({ ff: new PageField(fs, { n: nB, ...slab(nB), flip: true, R: 1.03 / msg.clipR }), gf: new PageField(gs, { n: nB, ...slab(nB), flip: true, R: 1.03 / msg.clipR }), gmap: new PictureMap(gs, true), flip: true })
    C = msg.c
    post({ type: 'ready', gen: msg.gen })
    return
  }
  if (msg.type !== 'extract' || charts.length === 0) return
  // the cap chart only matters once S³ is turned (at rest it lies beyond the cut sphere)
  const m = joinMeshes(charts.filter((ch) => !ch.flip || msg.cap).map((ch) => liftMesh(meshChart(ch, msg), ch.flip)))
  post({ type: 'mesh', gen: msg.gen, seq: msg.seq, step: msg.step, mesh: m }, [m.position.buffer, m.normal.buffer, m.attr.buffer, m.index.buffer, m.p4!.buffer, m.n4!.buffer])
}
