/// <reference lib="webworker" />
/**
 * One slab of the page fields: the main chart (projection from the reference
 * pole, |x| < R) and the antipodal chart covering the cap |x| > R that the main
 * chart leaves out (radius 1/R there). On every 'extract' both are meshed,
 * lifted to S³ ⊂ R⁴ (pages.ts liftMesh) and sent back as one mesh; the
 * projection (and any rotation of S³) happens in the vertex shader.
 */
import { joinMeshes, liftMesh, PageField } from './pages'
import { SINGULARITIES } from './singularities'

let A: PageField | null = null, B: PageField | null = null

/** Grid of the antipodal chart, as a fraction of the main grid (see the report: its S³ cells are finer than the main chart's centre). */
export const CAP_FRACTION = 0.3

self.onmessage = (ev: MessageEvent) => {
  const msg = ev.data
  if (msg.type === 'init') {
    A = B = null
    const spec = { ...SINGULARITIES.find((s) => s.id === msg.id)!, eps: msg.eps }
    const slab = (n: number) => { const per = Math.ceil(n / msg.K); return { k0: Math.min(n, msg.k * per), k1: Math.min(n, (msg.k + 1) * per) } }
    const nB = Math.max(24, Math.round(CAP_FRACTION * msg.n))
    A = new PageField(spec, { n: msg.n, ...slab(msg.n) })
    B = new PageField(spec, { n: nB, ...slab(nB), flip: true, R: 1.03 / spec.clipR }) // a sliver of overlap: no cracks along the seam
    ;(self as DedicatedWorkerGlobalScope).postMessage({ type: 'ready', gen: msg.gen })
  } else if (msg.type === 'extract' && A && B) {
    // the cap chart only matters once S³ is turned (at rest it lies beyond the cut sphere)
    const parts = [liftMesh(A.extract(msg.theta, msg.both), false)]
    if (msg.cap) parts.push(liftMesh(B.extract(msg.theta, msg.both), true))
    const m = joinMeshes(parts)
    ;(self as DedicatedWorkerGlobalScope).postMessage(
      { type: 'mesh', gen: msg.gen, seq: msg.seq, mesh: m },
      [m.position.buffer, m.normal.buffer, m.attr.buffer, m.index.buffer, m.p4!.buffer, m.n4!.buffer],
    )
  }
}
