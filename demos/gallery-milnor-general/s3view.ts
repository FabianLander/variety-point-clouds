/**
 * Drawing things that live on S³ ⊂ R⁴: a rotation of S³ (a uniform), then the
 * stereographic projection from (0,0,0,1) with the axis convention of
 * ../_gallery/brieskorn.ts — all in the vertex shader — and a per-pixel cut
 * at a sphere |x| = R (p_w > uClip is discarded, with a hairline along the cut).
 *
 *  surface: attributes p4 (point), n4 (unit normal in T_pS³)
 *  tube:    attributes p4 (point of the curve), o4 (unit offset direction in the
 *           curve's normal plane in T_pS³), rad (radius in the picture). The tube
 *           is rebuilt in the picture around the projected curve at constant
 *           picture radius, so it stays round under any rotation.
 */
import * as THREE from 'three'

export interface S3Uniforms {
  uRot4: { value: THREE.Matrix4 }
  uClip: { value: number }
  uEdge: { value: THREE.Color }
}

export const clipFor = (R: number) => (R * R - 1) / (R * R + 1)

export function makeS3Uniforms(R: number, edge: THREE.Color): S3Uniforms {
  return { uRot4: { value: new THREE.Matrix4() }, uClip: { value: clipFor(R) }, uEdge: { value: edge } }
}

/**
 * The rotation of S³ the control turns: by α in the (p1, p3) plane and by α/2 in
 * the (p0, p2) plane (p3 is the projection pole's axis, so this carries other
 * points of S³ through infinity). Row-major 4×4.
 */
export function rot4(alpha: number): number[] {
  const c1 = Math.cos(alpha), s1 = Math.sin(alpha), c2 = Math.cos(alpha / 2), s2 = Math.sin(alpha / 2)
  return [
    c2, 0, -s2, 0,
    0, c1, 0, -s1,
    s2, 0, c2, 0,
    0, s1, 0, c1,
  ]
}

export function setRot(u: S3Uniforms, M: number[]): void {
  u.uRot4.value.set(...(M as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]))
}

/** Rotate and project one point (CPU twin of the shader). */
export function project4(p: ArrayLike<number>, M: number[], out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const x = M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3] * p[3]
  const y = M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7] * p[3]
  const z = M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11] * p[3]
  const w = M[12] * p[0] + M[13] * p[1] + M[14] * p[2] + M[15] * p[3]
  const d = 1 / Math.max(1 - w, 1e-6)
  out[0] = x * d; out[1] = z * d; out[2] = -y * d
  return out
}

/** p_w after the rotation (for CPU-side clipping of small markers). */
export const rotatedW = (p: ArrayLike<number>, M: number[]) => M[12] * p[0] + M[13] * p[1] + M[14] * p[2] + M[15] * p[3]

const COMMON_V = `
  uniform mat4 uRot4; varying float vPw;
  vec3 s3proj(vec4 P) { float d = 1.0 / max(1.0 - P.w, 1e-5); return vec3(P.x * d, P.z * d, -P.y * d); }`

const COMMON_F = `
  uniform float uClip; uniform vec3 uEdge; varying float vPw;`

/** Patch a mesh material's shaders. Call inside onBeforeCompile (before or after your own replacements). */
export function patchS3(shader: THREE.WebGLProgramParametersWithUniforms, u: S3Uniforms, kind: 'surface' | 'tube'): void {
  Object.assign(shader.uniforms, u)
  const attrs = kind === 'surface' ? 'attribute vec4 p4; attribute vec4 n4;' : 'attribute vec4 p4; attribute vec4 o4; attribute float rad;'
  const body = kind === 'surface'
    ? `vec4 P4 = uRot4 * p4; vec4 N4 = uRot4 * n4;
       float sd = 1.0 / max(1.0 - P4.w, 1e-5);
       vec3 sp = P4.xyz * sd;
       vec3 sn = N4.xyz * sd + P4.xyz * N4.w * sd * sd;
       vec3 objectNormal = normalize(vec3(sn.x, sn.z, -sn.y));
       vec3 s3pos = vec3(sp.x, sp.z, -sp.y);
       vPw = P4.w;`
    : `vec4 P4 = uRot4 * p4; vec4 O4 = uRot4 * o4;
       vec3 cc = s3proj(P4);
       vec3 qq = s3proj(normalize(P4 + 0.002 * O4));
       vec3 objectNormal = normalize(qq - cc);
       vec3 s3pos = cc + rad * objectNormal;
       vPw = P4.w;`
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      ${attrs}${COMMON_V}`)
    .replace('#include <beginnormal_vertex>', body)
    .replace('#include <begin_vertex>', 'vec3 transformed = s3pos;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>${COMMON_F}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vPw > uClip) discard;`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float ew = fwidth(vPw);
        float edge = 1.0 - smoothstep(0.6 * ew, 1.8 * ew, uClip - vPw);
        diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, 0.85 * edge);
      }`)
}

/** A material drawn on S³ (surface or tube); `more` adds the caller's own shader edits. */
export function s3Material<M extends THREE.Material>(mat: M, u: S3Uniforms, kind: 'surface' | 'tube', key: string, more?: (shader: THREE.WebGLProgramParametersWithUniforms) => void): M {
  mat.onBeforeCompile = (shader) => { more?.(shader); patchS3(shader, u, kind) }
  mat.customProgramCacheKey = () => `s3-${kind}-${key}`
  return mat
}

/** 4D cross product: the unit vector orthogonal to a, b, c. */
export function cross4(a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>): number[] {
  const m = (i: number, j: number, k: number) =>
    a[i] * (b[j] * c[k] - b[k] * c[j]) - a[j] * (b[i] * c[k] - b[k] * c[i]) + a[k] * (b[i] * c[j] - b[j] * c[i])
  const r = [m(1, 2, 3), -m(0, 2, 3), m(0, 1, 3), -m(0, 1, 2)]
  const l = Math.hypot(r[0], r[1], r[2], r[3]) || 1
  return r.map((x) => x / l)
}

/**
 * Tube around a closed curve on S³ (n points, 4 numbers each): a ring of `radial`
 * offset directions per point, transported along the curve (rotation-minimising,
 * with the closing twist spread out), for the 'tube' shader.
 */
export function s3TubeGeometry(curve: Float64Array, radius: number, radial = 12, closed = true): THREE.BufferGeometry {
  const n = curve.length / 4
  const P = (i: number) => curve.subarray(4 * (((i % n) + n) % n), 4 * (((i % n) + n) % n) + 4)
  const T: number[][] = [], N1: number[][] = [], N2: number[][] = []
  for (let i = 0; i < n; i++) {
    const p = P(i), a = closed ? P(i - 1) : P(Math.max(0, i - 1)), b = closed ? P(i + 1) : P(Math.min(n - 1, i + 1))
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2], b[3] - a[3]]
    const tp = t[0] * p[0] + t[1] * p[1] + t[2] * p[2] + t[3] * p[3]
    for (let k = 0; k < 4; k++) t[k] -= tp * p[k]
    const l = Math.hypot(...t) || 1
    T.push(t.map((x) => x / l))
  }
  // initial normal: any unit vector orthogonal to p and t
  const seed = (p: ArrayLike<number>, t: number[], prev?: number[]) => {
    const v = prev ? [...prev] : [0.31, -0.52, 0.67, 0.42]
    for (const e of [p, t]) { const d = v[0] * e[0] + v[1] * e[1] + v[2] * e[2] + v[3] * e[3]; for (let k = 0; k < 4; k++) v[k] -= d * e[k] }
    const l = Math.hypot(...v) || 1
    return v.map((x) => x / l)
  }
  N1.push(seed(P(0), T[0]))
  for (let i = 1; i < n; i++) N1.push(seed(P(i), T[i], N1[i - 1]))
  for (let i = 0; i < n; i++) N2.push(cross4(P(i), T[i], N1[i]))
  if (closed) {
    // closing twist: angle of the transported frame against the start, spread linearly
    const e1 = seed(P(0), T[0], N1[n - 1])
    const ang = Math.atan2(e1.reduce((s, x, k) => s + x * N2[0][k], 0), e1.reduce((s, x, k) => s + x * N1[0][k], 0))
    for (let i = 0; i < n; i++) {
      const a = (-ang * i) / n, c = Math.cos(a), s = Math.sin(a)
      const u = N1[i].map((x, k) => c * x + s * N2[i][k]), w = N1[i].map((x, k) => -s * x + c * N2[i][k])
      N1[i] = u; N2[i] = w
    }
  }
  const segs = closed ? n : n - 1
  const pos = new Float32Array(3 * n * (radial + 1)), p4 = new Float32Array(4 * n * (radial + 1)), o4 = new Float32Array(4 * n * (radial + 1)), rad = new Float32Array(n * (radial + 1))
  for (let i = 0; i < n; i++) for (let j = 0; j <= radial; j++) {
    const v = i * (radial + 1) + j, a = (2 * Math.PI * j) / radial
    const p = P(i)
    for (let k = 0; k < 4; k++) { p4[4 * v + k] = p[k]; o4[4 * v + k] = Math.cos(a) * N1[i][k] + Math.sin(a) * N2[i][k] }
    rad[v] = radius
  }
  const idx: number[] = []
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = ((i + 1) % n) * (radial + 1) + j
    idx.push(a, b, b + 1, a, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('p4', new THREE.BufferAttribute(p4, 4))
  g.setAttribute('o4', new THREE.BufferAttribute(o4, 4))
  g.setAttribute('rad', new THREE.BufferAttribute(rad, 1))
  g.setIndex(idx)
  return g
}

/** A "turn S³" chip for the bar: toggles a slow rotation; returns the current angle getter. */
export function s3Toggle(bar: HTMLElement, onChange: () => void): { angle: () => number; step: (dt: number) => boolean; set: (a: number) => void } {
  const b = document.createElement('button')
  b.className = 'g-chip'
  b.textContent = 'turn S³'
  b.title = 'rotate the 3-sphere before projecting (different from turning the picture)'
  bar.appendChild(b)
  let on = false, alpha = 0
  b.onclick = () => { on = !on; b.classList.toggle('on', on); onChange() }
  return {
    angle: () => alpha,
    set: (a: number) => { alpha = a },
    step: (dt: number) => { if (on) alpha = (alpha + 0.12 * dt) % (4 * Math.PI); return on },
  }
}
