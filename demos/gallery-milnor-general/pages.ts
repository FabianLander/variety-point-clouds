/**
 * Meshing the pages F_θ = {f/|f| = e^{iθ}} ⊂ S³_ε of a general plane curve
 * singularity f, as implicit surfaces in the stereographic picture.
 *
 * A point x ∈ R³ of the picture is pulled back to S³ (inverse of the
 * projection in ../_gallery/brieskorn.ts, then the inverse of the spec's
 * unitary U) and scaled to the sphere of radius ε. There
 *     g_θ = Im(e^{−iθ} f),   h_θ = Re(e^{−iθ} f),
 * and F_θ is {g_θ = 0, h_θ > 0}. The zero set of g_θ is F_θ ∪ L ∪ F_{θ+π}, a
 * smooth closed surface (g_θ = |f| sin(arg f − θ) is a submersion there, since
 * arg f is on S³ ∖ L and f is near L), so near the link nothing degenerates:
 * the page is that surface, cut along the link L = {h_θ = 0 = g_θ}.
 *
 * Field: f is sampled once on a uniform grid over the box [−R, R]³ (it does not
 * depend on θ), together with, per cube, the arc of the circle covered by
 * arg f at its corners. Extract(θ):
 *   1. cubes whose arc contains θ (blocks of 8³ cubes are skipped first);
 *   2. marching tetrahedra (Kuhn's 6 tetrahedra per cube, so no cracks and no
 *      ambiguous cases) on the linear interpolation of g_θ;
 *   3. each vertex Newton-projected onto the exact surface g_θ = 0, normal = ∇g_θ;
 *   4. triangles cut along h_θ = 0 (new vertices projected onto the link f = 0
 *      by Gauss–Newton, so the boundary of the page lies on L) and along the
 *      sphere |x| = R (new vertices on the exact surface and on that sphere).
 * Vertices are shared through edge keys, so the result is a connected mesh
 * whose Euler characteristic can be checked (verify.ts).
 */
import type { SingularitySpec } from './singularities'

export interface PageMesh {
  /** positions and normals in the chart (the projected R³ of the reference pole, or of its antipode) */
  position: Float32Array
  normal: Float32Array
  /** the same vertices as points of S³ ⊂ R⁴ (view coordinates p0..p3), with unit normals tangent to S³ (liftMesh) */
  p4?: Float32Array
  n4?: Float32Array
  /** per vertex: (|w|²/ε² in the original coordinates, log|f|, page: 0 for F_θ, 1 for F_{θ+π}). */
  attr: Float32Array
  index: Uint32Array
}

const TWO_PI = 2 * Math.PI
const ARC_Q = 65536 / TWO_PI // arc quantisation: angle → Uint16
const FULL = 0xffff
const BLOCK = 8

/** Exact evaluation in the picture: f, ∇Re f, ∇Im f (in R³), and the colour parameter. */
export class PictureMap {
  private Uh: number[]
  private tmp = new Float64Array(6)
  private ez: number
  private ew: number
  /** out: [Re f, Im f, ∂x Re f, ∂y Re f, ∂z Re f, ∂x Im f, ∂y Im f, ∂z Im f, |w|²/ε²] */
  readonly out = new Float64Array(9)
  spec: SingularitySpec
  /** antipodal chart: stereographic projection from (0,0,0,−1), i.e. view coordinates (p0, p1, −p2, −p3) */
  private fl: number
  constructor(spec: SingularitySpec, flip = false) {
    this.spec = spec
    this.fl = flip ? -1 : 1
    const U = spec.U
    // U^H: (U^H)_{ab} = conj(U_{ba})
    this.Uh = [U[0], -U[1], U[4], -U[5], U[2], -U[3], U[6], -U[7]]
    const [a, b] = spec.weights ?? [1, 1]
    this.ez = Math.pow(spec.eps, a); this.ew = Math.pow(spec.eps, b)
  }

  /** f only (no gradient) at a picture point; returns [re, im] in out[0..1]. */
  evalF(X: number, Y: number, Z: number): void {
    this.eval(X, Y, Z, false)
  }

  eval(X: number, Y: number, Z: number, wantGrad = true): void {
    const q0 = X, q1 = -Z, q2 = Y
    const s = q0 * q0 + q1 * q1 + q2 * q2
    const k = 1 / (1 + s)
    const fl = this.fl
    const p0 = 2 * q0 * k, p1 = 2 * q1 * k, p2 = fl * 2 * q2 * k, p3 = fl * (s - 1) * k
    const H = this.Uh, ez = this.ez, ew = this.ew
    // (z, w) = (ε_z, ε_w) · U^H (z', w'),  z' = p0 + i p1,  w' = p2 + i p3  (ε_z = ε_w = ε unless the spec is weighted)
    const zr = ez * (H[0] * p0 - H[1] * p1 + H[2] * p2 - H[3] * p3)
    const zi = ez * (H[0] * p1 + H[1] * p0 + H[2] * p3 + H[3] * p2)
    const wr = ew * (H[4] * p0 - H[5] * p1 + H[6] * p2 - H[7] * p3)
    const wi = ew * (H[4] * p1 + H[5] * p0 + H[6] * p3 + H[7] * p2)
    const t = this.tmp, o = this.out
    this.spec.f(zr, zi, wr, wi, t)
    o[0] = t[0]; o[1] = t[1]
    o[8] = (wr * wr + wi * wi) / (ew * ew)
    if (!wantGrad) return
    // df = A dz' + B dw',  A = ε_z f_z H00 + ε_w f_w H10,  B = ε_z f_z H01 + ε_w f_w H11
    const fzr = ez * t[2], fzi = ez * t[3], fwr = ew * t[4], fwi = ew * t[5]
    const Ar = fzr * H[0] - fzi * H[1] + fwr * H[4] - fwi * H[5]
    const Ai = fzr * H[1] + fzi * H[0] + fwr * H[5] + fwi * H[4]
    const Br = fzr * H[2] - fzi * H[3] + fwr * H[6] - fwi * H[7]
    const Bi = fzr * H[3] + fzi * H[2] + fwr * H[7] + fwi * H[6]
    // gradients in p: Re f → (Ar, −Ai, Br, −Bi), Im f → (Ai, Ar, Bi, Br)
    // chain to q: ∂p_k/∂q_j = 2δ_kj k − 4 q_k q_j k² (k < 3),  ∂p3/∂q_j = 4 q_j k²
    const k2 = 4 * k * k
    // (gradients w.r.t. the chart's sphere coordinates: the antipodal chart flips p2, p3)
    const gr0 = Ar, gr1 = -Ai, gr2 = fl * Br, gr3 = -fl * Bi
    const gi0 = Ai, gi1 = Ar, gi2 = fl * Bi, gi3 = fl * Br
    const dr = gr0 * q0 + gr1 * q1 + gr2 * q2 // Σ_k grad_k q_k
    const di = gi0 * q0 + gi1 * q1 + gi2 * q2
    const rq0 = 2 * k * gr0 + k2 * (gr3 - dr) * q0, rq1 = 2 * k * gr1 + k2 * (gr3 - dr) * q1, rq2 = 2 * k * gr2 + k2 * (gr3 - dr) * q2
    const iq0 = 2 * k * gi0 + k2 * (gi3 - di) * q0, iq1 = 2 * k * gi1 + k2 * (gi3 - di) * q1, iq2 = 2 * k * gi2 + k2 * (gi3 - di) * q2
    // q = (X, −Z, Y)
    o[2] = rq0; o[3] = rq2; o[4] = -rq1
    o[5] = iq0; o[6] = iq2; o[7] = -iq1
  }
}

export interface FieldOptions {
  /** cubes per axis over [−R, R]. */
  n: number
  /** cube layers (along the third axis) owned by this field: [k0, k1). */
  k0?: number
  k1?: number
  /** mesh in the antipodal chart (projection from (0,0,0,−1)); with R = 1/R_main it covers the cap the main chart leaves out */
  flip?: boolean
  /** half-width of the box and radius of the cut sphere (default spec.clipR) */
  R?: number
}

export class PageField {
  readonly map: PictureMap
  readonly n: number
  readonly R: number
  readonly h: number
  readonly k0: number
  readonly k1: number
  private N1: number
  private fr: Float32Array
  private fi: Float32Array
  private arcS: Uint16Array
  private arcL: Uint16Array
  private blkS: Uint16Array
  private blkL: Uint16Array
  private nb: number
  private nbk: number

  constructor(spec: SingularitySpec, opts: FieldOptions) {
    this.map = new PictureMap(spec, opts.flip)
    const n = (this.n = opts.n)
    const R = (this.R = opts.R ?? spec.clipR)
    const h = (this.h = (2 * R) / n)
    const k0 = (this.k0 = opts.k0 ?? 0), k1 = (this.k1 = opts.k1 ?? n)
    const N1 = (this.N1 = n + 1)
    const layers = k1 - k0 + 1
    const np = N1 * N1 * layers
    this.fr = new Float32Array(np)
    this.fi = new Float32Array(np)
    const arg = new Float32Array(np)
    const o = this.map.out
    for (let kk = 0; kk < layers; kk++) {
      const Z = -R + (k0 + kk) * h
      for (let j = 0; j < N1; j++) {
        const Y = -R + j * h
        for (let i = 0; i < N1; i++) {
          const X = -R + i * h
          const p = (kk * N1 + j) * N1 + i
          this.map.evalF(X, Y, Z)
          this.fr[p] = o[0]; this.fi[p] = o[1]
          arg[p] = Math.atan2(o[1], o[0])
        }
      }
    }
    // per-cube arcs of arg f over the 8 corners
    const nc = n * n * (k1 - k0)
    this.arcS = new Uint16Array(nc)
    this.arcL = new Uint16Array(nc)
    const nb = (this.nb = Math.ceil(n / BLOCK)), nbk = (this.nbk = Math.ceil((k1 - k0) / BLOCK))
    this.blkS = new Uint16Array(nb * nb * nbk)
    this.blkL = new Uint16Array(nb * nb * nbk)
    const blkMin = new Float64Array(nb * nb * nbk).fill(Infinity)
    const blkMax = new Float64Array(nb * nb * nbk).fill(-Infinity)
    const blkRef = new Float64Array(nb * nb * nbk).fill(NaN)
    const off = [0, 1, N1, N1 + 1, N1 * N1, N1 * N1 + 1, N1 * N1 + N1, N1 * N1 + N1 + 1]
    const R2 = R * R
    for (let kk = 0; kk < k1 - k0; kk++) {
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const c = (kk * n + j) * n + i
          // skip cubes entirely outside the ball |x| < R
          const cx = Math.max(0, Math.abs(-R + (i + 0.5) * h) - h / 2)
          const cy = Math.max(0, Math.abs(-R + (j + 0.5) * h) - h / 2)
          const cz = Math.max(0, Math.abs(-R + (k0 + kk + 0.5) * h) - h / 2)
          if (cx * cx + cy * cy + cz * cz >= R2) { this.arcL[c] = 0; this.arcS[c] = 0; continue }
          const p = (kk * N1 + j) * N1 + i
          const a0 = arg[p]
          let lo = 0, hi = 0
          for (let m = 1; m < 8; m++) {
            let d = arg[p + off[m]] - a0
            if (d > Math.PI) d -= TWO_PI; else if (d < -Math.PI) d += TWO_PI
            if (d < lo) lo = d; if (d > hi) hi = d
          }
          const b = ((kk / BLOCK) | 0) * nb * nb + ((j / BLOCK) | 0) * nb + ((i / BLOCK) | 0)
          if (hi - lo > Math.PI / 2) {
            this.arcL[c] = FULL; blkMin[b] = -Infinity; blkMax[b] = Infinity
            continue
          }
          let s = a0 + lo
          if (s < 0) s += TWO_PI
          this.arcS[c] = Math.floor(s * ARC_Q) & 0xffff
          this.arcL[c] = Math.min(FULL - 1, Math.ceil((hi - lo) * ARC_Q) + 2)
          // block hull, relative to the block's first arc start
          if (Number.isNaN(blkRef[b])) blkRef[b] = a0
          let r = a0 - blkRef[b]
          if (r > Math.PI) r -= TWO_PI; else if (r < -Math.PI) r += TWO_PI
          if (r + lo < blkMin[b]) blkMin[b] = r + lo
          if (r + hi > blkMax[b]) blkMax[b] = r + hi
        }
      }
    }
    for (let b = 0; b < blkMin.length; b++) {
      if (blkMin[b] === Infinity) { this.blkL[b] = 0; continue } // nothing inside the ball
      const span = blkMax[b] - blkMin[b]
      if (!(span < Math.PI)) { this.blkL[b] = FULL; continue }
      let s = blkRef[b] + blkMin[b]
      s = ((s % TWO_PI) + TWO_PI) % TWO_PI
      this.blkS[b] = Math.floor(s * ARC_Q) & 0xffff
      this.blkL[b] = Math.min(FULL - 1, Math.ceil(span * ARC_Q) + 2)
    }
  }

  /** Bytes held by the field. */
  get bytes(): number {
    return this.fr.byteLength * 2 + this.arcS.byteLength * 2 + this.blkS.byteLength * 2
  }

  /**
   * Mesh F_θ, or with `both` the closed surface F_θ ∪ L ∪ F_{θ+π} = {g_θ = 0}.
   * With `split` (the default) the two pages get separate vertices (the link
   * vertices are duplicated, so each page can carry its own ink); without it
   * the union is one connected mesh, for checking its topology.
   */
  extract(theta: number, both = false, split = true): PageMesh {
    const { n, N1, R, h, k0, k1, nb, nbk } = this
    const ct = Math.cos(theta), st = Math.sin(theta)
    let tq = (((theta % TWO_PI) + TWO_PI) % TWO_PI) * ARC_Q
    tq = Math.floor(tq) & 0xffff
    const tq2 = (tq + 32768) & 0xffff
    const inArc = (s: number, l: number) => l === FULL || ((tq - s) & 0xffff) <= l || (both && ((tq2 - s) & 0xffff) <= l)

    // vertex store (grows)
    let cap = 1 << 16
    let P = new Float64Array(cap * 3), Nn = new Float64Array(cap * 3), A = new Float64Array(cap * 2), Hh = new Float64Array(cap)
    let nv = 0
    const grow = () => {
      cap *= 2
      const P2 = new Float64Array(cap * 3); P2.set(P); P = P2
      const N2 = new Float64Array(cap * 3); N2.set(Nn); Nn = N2
      const A2 = new Float64Array(cap * 2); A2.set(A); A = A2
      const H2 = new Float64Array(cap); H2.set(Hh); Hh = H2
    }
    const map = this.map, o = map.out
    const tris: number[] = []

    /** Store a vertex at (x, y, z) after projecting it onto g = 0 (and, by `mode`, onto L or the sphere). */
    const addVertex = (x: number, y: number, z: number, mode: 0 | 1 | 2): number => {
      const step = 0.5 * h
      for (let it = 0; it < 4; it++) {
        map.eval(x, y, z)
        const g = ct * o[1] - st * o[0]
        const gx = ct * o[5] - st * o[2], gy = ct * o[6] - st * o[3], gz = ct * o[7] - st * o[4]
        if (mode === 1) {
          // Gauss–Newton on f = 0 (two real equations): minimal-norm step
          const ax = o[2], ay = o[3], az = o[4], bx = o[5], by = o[6], bz = o[7]
          const aa = ax * ax + ay * ay + az * az, ab = ax * bx + ay * by + az * bz, bb = bx * bx + by * by + bz * bz
          const det = aa * bb - ab * ab
          if (!(det > 1e-30)) break
          const u = (bb * o[0] - ab * o[1]) / det, v = (aa * o[1] - ab * o[0]) / det
          let dx = u * ax + v * bx, dy = u * ay + v * by, dz = u * az + v * bz
          const dl = Math.hypot(dx, dy, dz)
          if (dl > step) { dx *= step / dl; dy *= step / dl; dz *= step / dl }
          x -= dx; y -= dy; z -= dz
          if (dl < 1e-7 * h) break
        } else {
          let g2 = gx * gx + gy * gy + gz * gz
          let ex = gx, ey = gy, ez = gz
          if (mode === 2) {
            // stay on the sphere |x| = R: use the tangential part of ∇g
            const r2 = x * x + y * y + z * z
            const d = (gx * x + gy * y + gz * z) / r2
            ex -= d * x; ey -= d * y; ez -= d * z
            g2 = ex * ex + ey * ey + ez * ez
          }
          if (!(g2 > 1e-30)) break
          let dx = (g * ex) / g2, dy = (g * ey) / g2, dz = (g * ez) / g2
          const dl = Math.hypot(dx, dy, dz)
          if (dl > step) { dx *= step / dl; dy *= step / dl; dz *= step / dl }
          x -= dx; y -= dy; z -= dz
          if (mode === 2) { const r = Math.hypot(x, y, z); x *= R / r; y *= R / r; z *= R / r }
          if (dl < 1e-7 * h) break
        }
      }
      map.eval(x, y, z)
      if (nv >= cap) grow()
      P[3 * nv] = x; P[3 * nv + 1] = y; P[3 * nv + 2] = z
      let gx = ct * o[5] - st * o[2], gy = ct * o[6] - st * o[3], gz = ct * o[7] - st * o[4]
      const gl = Math.hypot(gx, gy, gz) || 1
      gx /= gl; gy /= gl; gz /= gl
      Nn[3 * nv] = gx; Nn[3 * nv + 1] = gy; Nn[3 * nv + 2] = gz
      A[2 * nv] = o[8]
      A[2 * nv + 1] = 0.5 * Math.log(o[0] * o[0] + o[1] * o[1] + 1e-300)
      // exact zeros (f = 0 at a grid-derived vertex) would put the vertex in both pages: break the tie
      Hh[nv] = mode === 1 ? 0 : ct * o[0] + st * o[1] || 1e-300
      return nv++
    }

    // ── 1–3: marching tetrahedra on active cubes ─────────────────────────
    const edgeMap = new Map<number, number>()
    const off = [0, 1, N1, N1 + 1, N1 * N1, N1 * N1 + 1, N1 * N1 + N1, N1 * N1 + N1 + 1]
    const KUHN = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]]
    const gc = new Float64Array(8)
    const cx = new Float64Array(8), cy = new Float64Array(8), cz = new Float64Array(8)
    const pidx = new Int32Array(8)
    const ev = (ia: number, ib: number): number => {
      // edge between cube corners ia, ib (bitmasks; one contains the other along a Kuhn path)
      const lo = ia < ib ? ia : ib, hi = ia < ib ? ib : ia
      const key = pidx[lo] * 8 + (lo ^ hi)
      let v = edgeMap.get(key)
      if (v === undefined) {
        const ga = gc[lo], gb = gc[hi]
        const t = ga / (ga - gb)
        v = addVertex(cx[lo] + t * (cx[hi] - cx[lo]), cy[lo] + t * (cy[hi] - cy[lo]), cz[lo] + t * (cz[hi] - cz[lo]), 0)
        edgeMap.set(key, v)
      }
      return v
    }

    for (let bk = 0; bk < nbk; bk++) for (let bj = 0; bj < nb; bj++) for (let bi = 0; bi < nb; bi++) {
      const b = (bk * nb + bj) * nb + bi
      if (!inArc(this.blkS[b], this.blkL[b]) || this.blkL[b] === 0) continue
      const kEnd = Math.min((bk + 1) * BLOCK, k1 - k0), jEnd = Math.min((bj + 1) * BLOCK, n), iEnd = Math.min((bi + 1) * BLOCK, n)
      for (let kk = bk * BLOCK; kk < kEnd; kk++) for (let j = bj * BLOCK; j < jEnd; j++) for (let i = bi * BLOCK; i < iEnd; i++) {
        const c = (kk * n + j) * n + i
        const L = this.arcL[c]
        if (L === 0 || !inArc(this.arcS[c], L)) continue
        const p = (kk * N1 + j) * N1 + i
        let pos = 0, neg = 0
        for (let m = 0; m < 8; m++) {
          const q = p + off[m]
          const g = ct * this.fi[q] - st * this.fr[q] || 1e-300 // no exact zeros at corners
          gc[m] = g
          if (g >= 0) pos++; else neg++
          pidx[m] = q + k0 * N1 * N1
          cx[m] = -R + (i + (m & 1)) * h
          cy[m] = -R + (j + ((m >> 1) & 1)) * h
          cz[m] = -R + (k0 + kk + ((m >> 2) & 1)) * h
        }
        if (pos === 0 || neg === 0) continue
        for (const T of KUHN) {
          let mask = 0
          for (let m = 0; m < 4; m++) if (gc[T[m]] < 0) mask |= 1 << m
          if (mask === 0 || mask === 15) continue
          const inside: number[] = [], outside: number[] = []
          for (let m = 0; m < 4; m++) ((mask >> m) & 1 ? inside : outside).push(T[m])
          if (inside.length === 1 || outside.length === 1) {
            const [a] = inside.length === 1 ? inside : outside
            const others = inside.length === 1 ? outside : inside
            tris.push(ev(a, others[0]), ev(a, others[1]), ev(a, others[2]))
          } else {
            const [a, b2] = inside, [c2, d] = outside
            const v0 = ev(a, c2), v1 = ev(a, d), v2 = ev(b2, d), v3 = ev(b2, c2)
            tris.push(v0, v1, v2, v0, v2, v3)
          }
        }
      }
    }

    // ── 4: cut along h = 0 (onto the link) and |x| = R ────────────────────
    const cutMaps = [new Map<number, number>(), new Map<number, number>()]
    let hSign = 1
    const sval = (v: number, plane: number) => (plane === 0 ? hSign * Hh[v] : R - Math.hypot(P[3 * v], P[3 * v + 1], P[3 * v + 2]))
    const cutVertex = (a: number, b: number, plane: number): number => {
      const lo = a < b ? a : b, hi = a < b ? b : a
      const key = lo * 67108864 + hi
      const m = cutMaps[plane]
      let v = m.get(key)
      if (v === undefined) {
        const sa = sval(lo, plane), sb = sval(hi, plane)
        const t = sa / (sa - sb)
        v = addVertex(P[3 * lo] + t * (P[3 * hi] - P[3 * lo]), P[3 * lo + 1] + t * (P[3 * hi + 1] - P[3 * lo + 1]), P[3 * lo + 2] + t * (P[3 * hi + 2] - P[3 * lo + 2]), plane === 0 ? 1 : 2)
        m.set(key, v)
      }
      return v
    }
    const clip = (poly: number[], plane: number): number[] => {
      const out: number[] = []
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k], b = poly[(k + 1) % poly.length]
        const sa = sval(a, plane), sb = sval(b, plane)
        if (sa >= 0) out.push(a)
        if ((sa >= 0) !== (sb >= 0)) out.push(cutVertex(a, b, plane))
      }
      return out
    }
    const outTris: number[] = []
    const pageOf: number[] = []
    const fx = (a: number, b: number, c: number) => {
      pageOf.push(hSign > 0 ? 0 : 1)
      // orient by ∇g
      const ax = P[3 * b] - P[3 * a], ay = P[3 * b + 1] - P[3 * a + 1], az = P[3 * b + 2] - P[3 * a + 2]
      const bx = P[3 * c] - P[3 * a], by = P[3 * c + 1] - P[3 * a + 1], bz = P[3 * c + 2] - P[3 * a + 2]
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
      const s = nx * (Nn[3 * a] + Nn[3 * b] + Nn[3 * c]) + ny * (Nn[3 * a + 1] + Nn[3 * b + 1] + Nn[3 * c + 1]) + nz * (Nn[3 * a + 2] + Nn[3 * b + 2] + Nn[3 * c + 2])
      if (s >= 0) outTris.push(a, b, c); else outTris.push(a, c, b)
    }
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t], b = tris[t + 1], c = tris[t + 2]
      if (a === b || b === c || a === c) continue
      for (const sign of both ? [1, -1] : [1]) {
        hSign = sign
        let poly = [a, b, c]
        const allH = sval(a, 0) >= 0 && sval(b, 0) >= 0 && sval(c, 0) >= 0
        if (!allH) { poly = clip(poly, 0); if (poly.length < 3) continue }
        if (poly.some((v) => sval(v, 1) < 0)) { poly = clip(poly, 1); if (poly.length < 3) continue }
        for (let k = 1; k + 1 < poly.length; k++) fx(poly[0], poly[k], poly[k + 1])
      }
    }

    // compact (per page when split)
    const remaps = [new Int32Array(nv).fill(-1), split ? new Int32Array(nv).fill(-1) : null]
    let m = 0
    const src: number[] = [], pg: number[] = []
    const index = new Uint32Array(outTris.length)
    for (let k = 0; k < outTris.length; k++) {
      const v = outTris[k], page = pageOf[(k / 3) | 0]
      const rm = (page === 1 && split ? remaps[1] : remaps[0])!
      if (rm[v] < 0) { rm[v] = m++; src.push(v); pg.push(page) }
      index[k] = rm[v]
    }
    const position = new Float32Array(m * 3), normal = new Float32Array(m * 3), attr = new Float32Array(m * 3)
    for (let r = 0; r < m; r++) {
      const v = src[r]
      position[3 * r] = P[3 * v]; position[3 * r + 1] = P[3 * v + 1]; position[3 * r + 2] = P[3 * v + 2]
      normal[3 * r] = Nn[3 * v]; normal[3 * r + 1] = Nn[3 * v + 1]; normal[3 * r + 2] = Nn[3 * v + 2]
      attr[3 * r] = A[2 * v]; attr[3 * r + 1] = A[2 * v + 1]; attr[3 * r + 2] = pg[r]
    }
    return { position, normal, attr, index }
  }
}

/** Points of a branch t ↦ (z(t), w(t)) on S³_ε, |t| = ρ chosen per angle, as picture points (closed curve). */
export function branchCurve(spec: SingularitySpec, k: number, samples = 900): Float64Array {
  const br = spec.branches[k]
  const e2 = spec.eps * spec.eps
  const U = spec.U
  const out = new Float64Array(samples * 3)
  for (let i = 0; i < samples; i++) {
    const s = (TWO_PI * i) / samples
    const c = Math.cos(s), sn = Math.sin(s)
    let lo = 0, hi = 4
    for (let it = 0; it < 80; it++) {
      const mid = (lo + hi) / 2
      const [a, b, cc, d] = br(mid * c, mid * sn)
      if (a * a + b * b + cc * cc + d * d < e2) lo = mid; else hi = mid
    }
    const r = (lo + hi) / 2
    const [zr, zi, wr, wi] = br(r * c, r * sn)
    const e = spec.eps
    // view coordinates: U (z, w)/ε
    const z1r = (U[0] * zr - U[1] * zi + U[2] * wr - U[3] * wi) / e
    const z1i = (U[0] * zi + U[1] * zr + U[2] * wi + U[3] * wr) / e
    const w1r = (U[4] * zr - U[5] * zi + U[6] * wr - U[7] * wi) / e
    const w1i = (U[4] * zi + U[5] * zr + U[6] * wi + U[7] * wr) / e
    const d2 = 1 / Math.max(1 - w1i, 1e-9)
    out[3 * i] = z1r * d2; out[3 * i + 1] = w1r * d2; out[3 * i + 2] = -z1i * d2
  }
  return out
}

/** The branch as points of S³ (view coordinates, n × 4), for tubes drawn on S³. */
export function branchCurve4(spec: SingularitySpec, k: number, samples = 1400): Float64Array {
  const br = spec.branches[k]
  const e2 = spec.eps * spec.eps, e = spec.eps
  const U = spec.U
  const out = new Float64Array(samples * 4)
  for (let i = 0; i < samples; i++) {
    const s = (TWO_PI * i) / samples
    const c = Math.cos(s), sn = Math.sin(s)
    let lo = 0, hi = 4
    for (let it = 0; it < 80; it++) {
      const mid = (lo + hi) / 2
      const [a, b, cc, d] = br(mid * c, mid * sn)
      if (a * a + b * b + cc * cc + d * d < e2) lo = mid; else hi = mid
    }
    const r = (lo + hi) / 2
    const [zr, zi, wr, wi] = br(r * c, r * sn)
    out[4 * i] = (U[0] * zr - U[1] * zi + U[2] * wr - U[3] * wi) / e
    out[4 * i + 1] = (U[0] * zi + U[1] * zr + U[2] * wi + U[3] * wr) / e
    out[4 * i + 2] = (U[4] * zr - U[5] * zi + U[6] * wr - U[7] * wi) / e
    out[4 * i + 3] = (U[4] * zi + U[5] * zr + U[6] * wi + U[7] * wr) / e
  }
  return out
}

/**
 * Lift a chart mesh to S³ ⊂ R⁴: inverse stereographic projection of each vertex
 * (exact), and the chart normal pushed through its differential (conformal, so
 * it stays normal to the page inside T_pS³). `flip` for the antipodal chart.
 */
export function liftMesh(m: PageMesh, flip = false): PageMesh {
  const n = m.position.length / 3
  const p4 = new Float32Array(4 * n), n4 = new Float32Array(4 * n)
  const fl = flip ? -1 : 1
  const P = m.position, Nn = m.normal
  for (let v = 0; v < n; v++) {
    const q0 = P[3 * v], q1 = -P[3 * v + 2], q2 = P[3 * v + 1]
    const s = q0 * q0 + q1 * q1 + q2 * q2, k = 1 / (1 + s), kk = 4 * k * k
    const p0 = 2 * q0 * k, p1 = 2 * q1 * k, p2 = fl * 2 * q2 * k, p3 = fl * (s - 1) * k
    const a0 = Nn[3 * v], a1 = -Nn[3 * v + 2], a2 = Nn[3 * v + 1]
    const qd = q0 * a0 + q1 * a1 + q2 * a2
    let d0 = 2 * k * a0 - kk * q0 * qd, d1 = 2 * k * a1 - kk * q1 * qd, d2 = fl * (2 * k * a2 - kk * q2 * qd), d3 = fl * kk * qd
    const pd = d0 * p0 + d1 * p1 + d2 * p2 + d3 * p3
    d0 -= pd * p0; d1 -= pd * p1; d2 -= pd * p2; d3 -= pd * p3
    const l = 1 / (Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3) || 1)
    const o = 4 * v
    p4[o] = p0; p4[o + 1] = p1; p4[o + 2] = p2; p4[o + 3] = p3
    n4[o] = d0 * l; n4[o + 1] = d1 * l; n4[o + 2] = d2 * l; n4[o + 3] = d3 * l
  }
  return { ...m, p4, n4 }
}

/** Concatenate page meshes (chart A and chart B pieces) into one. */
export function joinMeshes(ms: PageMesh[]): PageMesh {
  let nv = 0, ni = 0
  for (const m of ms) { nv += m.position.length / 3; ni += m.index.length }
  const out: PageMesh = {
    position: new Float32Array(3 * nv), normal: new Float32Array(3 * nv), attr: new Float32Array(3 * nv), index: new Uint32Array(ni),
    p4: new Float32Array(4 * nv), n4: new Float32Array(4 * nv),
  }
  let v = 0, i = 0
  for (const m of ms) {
    const k = m.position.length / 3
    out.position.set(m.position, 3 * v); out.normal.set(m.normal, 3 * v); out.attr.set(m.attr, 3 * v)
    if (m.p4) out.p4!.set(m.p4, 4 * v)
    if (m.n4) out.n4!.set(m.n4, 4 * v)
    for (let t = 0; t < m.index.length; t++) out.index[i + t] = m.index[t] + v
    v += k; i += m.index.length
  }
  return out
}
