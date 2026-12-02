/** Exact slices of the Poincaré sphere K = {x² + y³ + z⁵ = 0} ∩ S⁵ by x = c, y = c or z = c (see main.ts). */

export const EXP = [2, 3, 5]
export const NAME = ['x', 'y', 'z']

export interface Slicing { i: number; e: number; p: number; q: number; v: string; w: string; rMax: number }

export function slicing(i: number): Slicing {
  const [j, k] = [0, 1, 2].filter((m) => m !== i)
  const e = EXP[i], p = EXP[j], q = EXP[k]
  // max |coord i| on K: |c|ᵉ ≤ |v|ᵖ + |w|^q is largest with w = 0, so solve (1 − r²)^{p/2} = rᵉ
  let lo = 0, hi = 1
  for (let n = 0; n < 60; n++) {
    const m = (lo + hi) / 2
    if (Math.pow(1 - m * m, p / 2) > Math.pow(m, e)) lo = m; else hi = m
  }
  return { i, e, p, q, v: NAME[j], w: NAME[k], rMax: lo }
}

/** K ∩ {coord i = r}, r ≥ 0 real, as closed curves of unit-S³ points (Re v, Im v, Re w, Im w). */
export function sliceLoops(s: Slicing, r: number, perArc = 90): Float64Array[] {
  const { p, q, e } = s
  if (Math.pow(r, e) < 1e-7) { // below this the slice is within ~1e-7 of the torus knot
    // c = 0: aᵖ = b^q, v = a e^{iqt}, w = b e^{i(pt + π/q)} — the (p, q) torus knot
    let lo = 0, hi = 1
    for (let n = 0; n < 60; n++) {
      const m = (lo + hi) / 2
      if (Math.pow(m, p) < Math.pow(Math.sqrt(1 - m * m), q)) lo = m; else hi = m
    }
    const a = lo, b = Math.sqrt(1 - a * a), N = 1600
    const out = new Float64Array(4 * N)
    for (let n = 0; n < N; n++) {
      const t = (2 * Math.PI * n) / N
      out.set([a * Math.cos(q * t), a * Math.sin(q * t), b * Math.cos(p * t + Math.PI / q), b * Math.sin(p * t + Math.PI / q)], 4 * n)
    }
    return [out]
  }
  const rho2 = 1 - r * r, rho = Math.sqrt(rho2), W = Math.pow(r, e) // the target is −W
  const sides = (a: number) => [Math.pow(a, p), Math.pow(Math.sqrt(Math.max(0, rho2 - a * a)), q)]
  const valid = (a: number) => { const [A, B] = sides(a); return Math.abs(A - B) <= W && W <= A + B }

  // a-intervals on which the triangle closes. A − B is strictly increasing in a, so
  // |A − B| ≤ W is one interval [a₋, a₊]; on it remove the dips where A + B < W.
  const diff = (a: number) => { const [A, B] = sides(a); return A - B }
  const root = (target: number) => {
    let lo = 0, hi = rho
    for (let n = 0; n < 80; n++) { const m = (lo + hi) / 2; if (diff(m) < target) lo = m; else hi = m }
    return (lo + hi) / 2
  }
  const lo = root(-W), hi = root(W)
  const G = 1500
  const intervals: [number, number][] = []
  const edge = (bad: number, good: number) => {
    for (let n = 0; n < 60; n++) { const m = (bad + good) / 2; if (valid(m)) good = m; else bad = m }
    return good
  }
  const sum = (a: number) => { const [A, B] = sides(a); return A + B >= W }
  let start = -1
  for (let g = 0; g <= G; g++) {
    const a = lo + ((hi - lo) * g) / G, ok = g === 0 || g === G || sum(a)
    if (ok && start < 0) start = g === 0 ? lo : edge(lo + ((hi - lo) * (g - 1)) / G, a)
    if (!ok && start >= 0) { intervals.push([start, edge(a, lo + ((hi - lo) * (g - 1)) / G)]); start = -1 }
  }
  if (start >= 0) intervals.push([start, hi])

  const arcs: Float64Array[] = []
  const acosC = (x: number) => Math.acos(Math.min(1, Math.max(-1, x)))
  for (const [a0, a1] of intervals) {
    if (a1 - a0 < 1e-13) continue
    for (const sg of [1, -1]) for (let j = 0; j < p; j++) for (let k = 0; k < q; k++) {
      const arc = new Float64Array(4 * perArc)
      for (let n = 0; n < perArc; n++) {
        // cosine spacing: the angles behave like √(a − a₀) at the ends
        const a = a0 + ((a1 - a0) * (1 - Math.cos((Math.PI * n) / (perArc - 1)))) / 2
        const b = Math.sqrt(Math.max(0, rho2 - a * a))
        const [A, B] = sides(a)
        const d1 = acosC((A * A + W * W - B * B) / (2 * A * W))
        const d2 = acosC((B * B + W * W - A * A) / (2 * B * W))
        const t1 = (Math.PI + sg * d1 + 2 * Math.PI * j) / p
        const t2 = (Math.PI - sg * d2 + 2 * Math.PI * k) / q
        arc.set([(a * Math.cos(t1)) / rho, (a * Math.sin(t1)) / rho, (b * Math.cos(t2)) / rho, (b * Math.sin(t2)) / rho], 4 * n)
      }
      arcs.push(arc)
    }
  }
  return chain(arcs)
}

/** Join arcs end to end into closed curves (arcs meet exactly where the triangle degenerates). */
export function chain(arcs: Float64Array[]): Float64Array[] {
  const used = new Uint8Array(arcs.length)
  const loops: Float64Array[] = []
  const pt = (a: Float64Array, end: boolean) => (end ? a.subarray(a.length - 4) : a.subarray(0, 4))
  const dist = (x: Float64Array, y: Float64Array) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2], x[3] - y[3])
  for (let s = 0; s < arcs.length; s++) {
    if (used[s]) continue
    used[s] = 1
    const parts: Float64Array[] = [arcs[s]]
    const head = pt(arcs[s], false)
    let tail = pt(arcs[s], true)
    for (;;) {
      let best = -1, bestD = 1e-3, rev = false
      for (let t = 0; t < arcs.length; t++) {
        if (used[t]) continue
        const d0 = dist(tail, pt(arcs[t], false)), d1 = dist(tail, pt(arcs[t], true))
        if (d0 < bestD) { best = t; bestD = d0; rev = false }
        if (d1 < bestD) { best = t; bestD = d1; rev = true }
      }
      if (best < 0 || dist(tail, head) < Math.min(bestD, 1e-6)) break
      used[best] = 1
      let arc = arcs[best]
      if (rev) {
        const r = new Float64Array(arc.length)
        for (let n = 0; n < arc.length / 4; n++) r.set(arc.subarray(arc.length - 4 * (n + 1), arc.length - 4 * n), 4 * n)
        arc = r
      }
      parts.push(arc.subarray(4)) // drop the shared joint
      tail = pt(arc, true)
    }
    let len = 0
    for (const a of parts) len += a.length
    const loop = new Float64Array(len)
    let o = 0
    for (const a of parts) { loop.set(a, o); o += a.length }
    loops.push(loop)
  }
  return loops
}

/** Stereographic projection of the unit S³ from (v, w) = (1, 0); the w-rotations become turns about the y-axis. */
export function project(P: ArrayLike<number>, o: number, out: Float64Array, k: number): void {
  const d = 1 / Math.max(1 - P[o], 1e-6)
  out[k] = P[o + 2] * d
  out[k + 1] = P[o + 1] * d
  out[k + 2] = -P[o + 3] * d
}

