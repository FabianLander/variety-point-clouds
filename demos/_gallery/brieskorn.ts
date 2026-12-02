/**
 * Exact geometry for the Brieskorn plane curve f(z, w) = zᵃ + wᵇ on a 3-sphere
 * S³ ⊂ C² (radius ε, see eps2For; rescaled to the unit sphere for drawing), for the
 * gallery demos (link, Milnor fibration, closed fiber).
 *
 * Coordinates on S³ ⊂ R⁴ are p = (Re z, Im z, Re w, Im w). Pictures are taken by
 * stereographic projection from (0,0,0,1) — the same map as
 * src/projections/stereographic.ts — followed by a rotation of R³ that stands
 * the image of the circle z = 0 upright (orientation preserving, so the knots
 * keep their handedness).
 *
 * The Milnor fiber F₀ = { p ∈ S³ : f(p) > 0 } is meshed exactly rather than
 * sampled. Write zᵃ = ρ·s, wᵇ = ρ·(1 − s) with s ∈ C; for each s the sphere
 * condition |z|² + |w|² = ε² fixes ρ > 0, so F₀ is the ab-fold branched cover of
 * the s-plane (branched over s = 0 and s = 1), and the boundary s → ∞ is the link.
 * Uniformize the slit plane C ∖ ((−∞,0] ∪ [1,∞)) by the strip 0 < Re ζ < π via
 *     s = sin²(ζ/2),  1 − s = cos²(ζ/2),
 * so on each of the ab sheets z = ω_a^j ρ^{1/a} sin(ζ/2)^{2/a} and
 * w = ω_b^k ρ^{1/b} cos(ζ/2)^{2/b} (principal powers; sin, cos have Re > 0 on the
 * strip). Neighbouring sheets agree along the slits, so the sheets close up
 * into the fiber. The segment 0 ≤ s ≤ 1 (Im ζ = 0) on all sheets is the complete
 * bipartite graph K_{a,b} onto which the fiber retracts (Pham's join).
 *
 * The other fibers are rotations of this one: (z, w) ↦ (e^{iθ/a} z, e^{iθ/b} w)
 * multiplies f by e^{iθ} and is a unitary map, so F_θ = R_θ(F₀). The demos apply
 * R_θ and the projection in the vertex shader, with exact normals: the normal of
 * F₀ inside S³ is the tangential part of ∇ Im f.
 */
import * as THREE from 'three'

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/**
 * Which sphere. zᵃ + wᵇ is weighted homogeneous, so every sphere about the
 * origin is a Milnor sphere: same link and same fibration, up to isotopy. Only
 * the shape of the picture changes: on the sphere of radius ε the link lies on
 * the torus |w| = r₂·ε. The demos pick ε so that r₂ is the same for every
 * (a, b) — every link sits on one and the same torus — and rescale points to
 * the unit sphere before projecting.
 */
export const LINK_R2 = 0.6

/** ε² for which the link of zᵃ + wᵇ lies on the torus |w| = r₂·ε (any ε when a = b). */
export function eps2For(a: number, b: number, r2 = LINK_R2): number {
  if (a === b) return 1
  const r1 = Math.sqrt(1 - r2 * r2)
  return Math.pow(Math.pow(r1, a) / Math.pow(r2, b), 2 / (b - a)) // (εr₁)ᵃ = (εr₂)ᵇ
}

/** Radii, on the unit sphere, of the torus carrying the link. */
export function linkRadii(a: number, b: number): [number, number] {
  if (a === b) return [Math.SQRT1_2, Math.SQRT1_2]
  return [Math.sqrt(1 - LINK_R2 * LINK_R2), LINK_R2]
}

/** Stereographic projection of p ∈ S³ ⊂ R⁴, rotated so the w-circle is the y-axis. */
export function project(p: ArrayLike<number>, out = new THREE.Vector3()): THREE.Vector3 {
  const d = 1 / Math.max(1 - p[3], 1e-6)
  return out.set(p[0] * d, p[2] * d, -p[1] * d)
}

/** The link {zᵃ + wᵇ = 0} ∩ S³, one closed curve of R⁴ points per component (gcd(a,b) of them). */
export function linkComponents(a: number, b: number, samples = 720): Float64Array[] {
  const d = gcd(a, b), a1 = a / d, b1 = b / d
  const [r1, r2] = linkRadii(a, b)
  const comps: Float64Array[] = []
  for (let k = 0; k < d; k++) {
    const out = new Float64Array(samples * 4)
    const phase = (Math.PI + 2 * Math.PI * k) / b
    for (let i = 0; i < samples; i++) {
      const s = (2 * Math.PI * i) / samples
      out[4 * i] = r1 * Math.cos(b1 * s)
      out[4 * i + 1] = r1 * Math.sin(b1 * s)
      out[4 * i + 2] = r2 * Math.cos(a1 * s + phase)
      out[4 * i + 3] = r2 * Math.sin(a1 * s + phase)
    }
    comps.push(out)
  }
  return comps
}

/** A closed tube through the projections of R⁴ points (optionally rotated by R_θ first). */
export function tubeThrough(p4: Float64Array, radius: number, tubular = 900, radial = 14): THREE.TubeGeometry {
  const n = p4.length / 4
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < n; i++) pts.push(project(p4.subarray(4 * i, 4 * i + 4)))
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal')
  return new THREE.TubeGeometry(curve, tubular, radius, radial, true)
}

/** Solve (ρA)^{2/a} + (ρB)^{2/b} = 1 for ρ > 0 (A = |s|, B = |1 − s|). */
function solveRho(A: number, B: number, a: number, b: number, eps2: number): number {
  const M = Math.max(A, B)
  let lo = -Math.log(M) - 8, hi = -Math.log(M) + 8
  const h = (L: number) => Math.pow(A, 2 / a) * Math.exp((2 * L) / a) + Math.pow(B, 2 / b) * Math.exp((2 * L) / b) - eps2
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2
    if (h(mid) < 0) lo = mid; else hi = mid
  }
  return Math.exp((lo + hi) / 2)
}

export interface FiberMesh {
  /** R⁴ point of F₀ per vertex. */
  p4: Float32Array
  /** Unit normal of F₀ inside T_pS³, per vertex. */
  n4: Float32Array
  /** (u, v): u ∈ [0,1] runs from the z = 0 end of a sheet to the w = 0 end; v ∈ [−1,1] from link to link, v = 0 on the spine K_{a,b}. */
  uv: Float32Array
  index: Uint32Array
}

/**
 * Exact mesh of the page F₀ = {f > 0} ∩ S³ of z^a + w^b.
 * nx × ny vertices per sheet, ab sheets. `edge` is how close (in |f|-ish units)
 * the last row gets to the link.
 */
export function fiberMesh(a: number, b: number, nx = 40, nyIn = 121, edge = 2e-5): FiberMesh {
  const ny = nyIn % 2 ? nyIn : nyIn + 1 // odd, so the spine v = 0 is a row and the branch points are vertices
  const sheets = a * b
  const eps2 = eps2For(a, b)
  const nv = nx * ny * sheets
  const p4 = new Float32Array(nv * 4)
  const n4 = new Float32Array(nv * 4)
  const uv = new Float32Array(nv * 2)
  const idx: number[] = []

  // Per-grid-vertex base values (sheet j=k=0), reused for all sheets.
  const base = new Float64Array(nx * ny * 4)
  for (let iy = 0; iy < ny; iy++) {
    const t = -1 + (2 * iy) / (ny - 1)
    // distance to the link falls off like e^{−|y|}; space rows evenly in that.
    const y = Math.sign(t) * -Math.log(1 - Math.abs(t) * (1 - edge))
    for (let ix = 0; ix < nx; ix++) {
      const u = ix / (nx - 1)
      const x = (Math.PI * (1 - Math.cos(Math.PI * u))) / 2 // denser near the branch points
      // S = sin(ζ/2), C = cos(ζ/2), ζ = x + iy
      const ch = Math.cosh(y / 2), sh = Math.sinh(y / 2)
      const Sr = Math.sin(x / 2) * ch, Si = Math.cos(x / 2) * sh
      const Cr = Math.cos(x / 2) * ch, Ci = -Math.sin(x / 2) * sh
      const A = Sr * Sr + Si * Si, B = Cr * Cr + Ci * Ci // |s|, |1 − s|
      const rho = solveRho(A, B, a, b, eps2)
      // z = ρ^{1/a} S^{2/a}, w = ρ^{1/b} C^{2/b}
      const e = Math.sqrt(eps2) // rescale to the unit sphere
      const zm = Math.pow(rho * A, 1 / a) / e, za = (2 / a) * Math.atan2(Si, Sr)
      const wm = Math.pow(rho * B, 1 / b) / e, wa = (2 / b) * Math.atan2(Ci, Cr)
      const o = 4 * (iy * nx + ix)
      base[o] = zm; base[o + 1] = za; base[o + 2] = wm; base[o + 3] = wa
    }
  }

  let v = 0
  for (let j = 0; j < a; j++) {
    for (let k = 0; k < b; k++) {
      const start = v
      for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
          const o = 4 * (iy * nx + ix)
          const zm = base[o], za = base[o + 1] + (2 * Math.PI * j) / a
          const wm = base[o + 2], wa = base[o + 3] + (2 * Math.PI * k) / b
          const zr = zm * Math.cos(za), zi = zm * Math.sin(za)
          const wr = wm * Math.cos(wa), wi = wm * Math.sin(wa)
          // ∇ Im f = (Im f_z, Re f_z, Im f_w, Re f_w), f_z = a z^{a−1}, f_w = b w^{b−1}
          // evaluated at the point of the radius-ε sphere (uniform scaling keeps normals)
          const e = Math.sqrt(eps2)
          const fzm = a * Math.pow(zm * e, a - 1), fza = (a - 1) * za
          const fwm = b * Math.pow(wm * e, b - 1), fwa = (b - 1) * wa
          let g0 = fzm * Math.sin(fza), g1 = fzm * Math.cos(fza)
          let g2 = fwm * Math.sin(fwa), g3 = fwm * Math.cos(fwa)
          const dot = g0 * zr + g1 * zi + g2 * wr + g3 * wi
          g0 -= dot * zr; g1 -= dot * zi; g2 -= dot * wr; g3 -= dot * wi
          const gl = Math.hypot(g0, g1, g2, g3) || 1
          p4[4 * v] = zr; p4[4 * v + 1] = zi; p4[4 * v + 2] = wr; p4[4 * v + 3] = wi
          n4[4 * v] = g0 / gl; n4[4 * v + 1] = g1 / gl; n4[4 * v + 2] = g2 / gl; n4[4 * v + 3] = g3 / gl
          uv[2 * v] = ix / (nx - 1)
          uv[2 * v + 1] = -1 + (2 * iy) / (ny - 1)
          v++
        }
      }
      for (let iy = 0; iy < ny - 1; iy++) {
        for (let ix = 0; ix < nx - 1; ix++) {
          const i00 = start + iy * nx + ix, i10 = i00 + 1, i01 = i00 + nx, i11 = i01 + 1
          idx.push(i00, i10, i11, i00, i11, i01)
        }
      }
    }
  }

  const index = new Uint32Array(idx)
  orientWinding(p4, n4, index)
  return { p4, n4, uv, index }
}

/** Make triangle winding agree with the analytic normal (checked on a triangle near the spine). */
function orientWinding(p4: Float32Array, n4: Float32Array, index: Uint32Array): void {
  let score = 0
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3()
  const N = new THREE.Vector3()
  for (let t = 0; t < index.length; t += 3 * 97) {
    const i = index[t], j = index[t + 1], k = index[t + 2]
    project(p4.subarray(4 * i, 4 * i + 4), A)
    project(p4.subarray(4 * j, 4 * j + 4), B)
    project(p4.subarray(4 * k, 4 * k + 4), C)
    const face = B.sub(A).cross(C.sub(A))
    projectNormal(p4.subarray(4 * i, 4 * i + 4), n4.subarray(4 * i, 4 * i + 4), N)
    score += Math.sign(face.dot(N))
  }
  if (score < 0) for (let t = 0; t < index.length; t += 3) { const s = index[t + 1]; index[t + 1] = index[t + 2]; index[t + 2] = s }
}

/** Push-forward of a normal under the projection (same formula as the shader). */
export function projectNormal(p: ArrayLike<number>, n: ArrayLike<number>, out = new THREE.Vector3()): THREE.Vector3 {
  const d = 1 / Math.max(1 - p[3], 1e-6)
  const x = n[0] * d + p[0] * n[3] * d * d
  const y = n[1] * d + p[1] * n[3] * d * d
  const z = n[2] * d + p[2] * n[3] * d * d
  return out.set(x, z, -y).normalize()
}

/** Buffer geometry for a page: attributes p4, n4, uv; `position`/`normal` hold the θ = 0 picture. */
export function fiberGeometry(m: FiberMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  const n = m.p4.length / 4
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3)
  const P = new THREE.Vector3(), N = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    project(m.p4.subarray(4 * i, 4 * i + 4), P)
    projectNormal(m.p4.subarray(4 * i, 4 * i + 4), m.n4.subarray(4 * i, 4 * i + 4), N)
    pos.set([P.x, P.y, P.z], 3 * i)
    nor.set([N.x, N.y, N.z], 3 * i)
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('p4', new THREE.BufferAttribute(m.p4, 4))
  g.setAttribute('n4', new THREE.BufferAttribute(m.n4, 4))
  g.setAttribute('uvp', new THREE.BufferAttribute(m.uv, 2))
  g.setIndex(new THREE.BufferAttribute(m.index, 1))
  return g
}

export interface PageUniforms {
  uTheta: { value: number }
  uAB: { value: THREE.Vector2 }
  uClip: { value: number }
  uInkA: { value: THREE.Color }
  uInkB: { value: THREE.Color }
  uBack: { value: THREE.Color }
  uLine: { value: THREE.Color }
  uLines: { value: THREE.Vector2 }
  uSpine: { value: number }
  /** How far the back side moves from the ink toward uBack. */
  uBackMix: { value: number }
}

/**
 * A physical material that draws a page R_θ(F₀) from the p4/n4 attributes:
 * rotation and stereographic projection in the vertex shader, ink gradient
 * along u, drawn hairlines (constant u and constant v), the spine K_{a,b} at
 * v = 0, a distinct back-side ink, and a clean cut at a sphere |x| = clipRadius
 * (pages pass through the projection pole, i.e. out to infinity).
 */
export function pageMaterial(u: PageUniforms, opts: { transparent?: boolean; opacity?: number } = {}): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide,
    transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1,
    depthWrite: !(opts.transparent ?? false),
  })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 p4; attribute vec4 n4; attribute vec2 uvp;
        uniform float uTheta; uniform vec2 uAB;
        varying float vPw; varying vec2 vUv2;
        vec2 rot2(vec2 q, float t) { float c = cos(t), s = sin(t); return vec2(c*q.x - s*q.y, s*q.x + c*q.y); }`)
      .replace('#include <beginnormal_vertex>', `
        vec4 P4 = vec4(rot2(p4.xy, uTheta / uAB.x), rot2(p4.zw, uTheta / uAB.y));
        vec4 N4 = vec4(rot2(n4.xy, uTheta / uAB.x), rot2(n4.zw, uTheta / uAB.y));
        float sd = 1.0 / max(1.0 - P4.w, 1e-4);
        vec3 sp = P4.xyz * sd;
        vec3 sn = N4.xyz * sd + P4.xyz * N4.w * sd * sd;
        vec3 objectNormal = normalize(vec3(sn.x, sn.z, -sn.y));
        vPw = P4.w; vUv2 = uvp;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(sp.x, sp.z, -sp.y);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vPw; varying vec2 vUv2;
        uniform float uClip; uniform vec3 uInkA; uniform vec3 uInkB; uniform vec3 uBack; uniform vec3 uLine;
        uniform vec2 uLines; uniform float uSpine; uniform float uBackMix;
        float hair(float x, float w) { float d = abs(fract(x - 0.5) - 0.5); float f = fwidth(x); return 1.0 - smoothstep(w * f, (w + 1.2) * f, d); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vPw > uClip) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 ink = mix(uInkA, uInkB, smoothstep(0.0, 1.0, vUv2.x));
          if (!gl_FrontFacing) ink = mix(ink, uBack, uBackMix);
          // hairlines: u-lines run from the spine out to the link; v-lines run parallel to the link
          float vv = sign(vUv2.y) * (1.0 - pow(1.0 - abs(vUv2.y), 1.6));
          float l = max(hair(vUv2.x * uLines.x, 0.15), hair(vv * uLines.y, 0.15));
          ink = mix(ink, uLine, 0.32 * l);
          float sp = 1.0 - smoothstep(1.0 * fwidth(vUv2.y), 3.2 * fwidth(vUv2.y), abs(vUv2.y));
          ink = mix(ink, uLine, 0.85 * sp * uSpine);
          diffuseColor.rgb = ink;
        }`)
  }
  mat.customProgramCacheKey = () => 'page-material-v1'
  return mat
}

export function makePageUniforms(a: number, b: number): PageUniforms {
  return {
    uTheta: { value: 0 },
    uAB: { value: new THREE.Vector2(a, b) },
    uClip: { value: clipFor(3.2) },
    uInkA: { value: new THREE.Color() },
    uInkB: { value: new THREE.Color() },
    uBack: { value: new THREE.Color() },
    uLine: { value: new THREE.Color(0.02, 0.02, 0.025) },
    uLines: { value: new THREE.Vector2(4, 6) },
    uSpine: { value: 1 },
    uBackMix: { value: 0.72 },
  }
}

/** p_w threshold whose projection has |x| = R. */
export const clipFor = (R: number) => (R * R - 1) / (R * R + 1)

/** Rotate R⁴ points by R_θ (in place copy). */
export function rotateR4(src: Float64Array, a: number, b: number, theta: number): Float64Array {
  const out = new Float64Array(src.length)
  const ca = Math.cos(theta / a), sa = Math.sin(theta / a), cb = Math.cos(theta / b), sb = Math.sin(theta / b)
  for (let i = 0; i < src.length; i += 4) {
    out[i] = ca * src[i] - sa * src[i + 1]; out[i + 1] = sa * src[i] + ca * src[i + 1]
    out[i + 2] = cb * src[i + 2] - sb * src[i + 3]; out[i + 3] = sb * src[i + 2] + cb * src[i + 3]
  }
  return out
}
