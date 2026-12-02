/**
 * gallery-fermat-quartic — the Fermat quartic K3 surface X: x⁴ + y⁴ + z⁴ + w⁴ = 0
 * in CP³, seen through its pencil of plane sections z = c·w.
 *
 * In the chart w = 1 the section over c is the affine plane quartic
 *     C_c : x⁴ + y⁴ = −(1 + c⁴)   in C² = R⁴ (Re x, Im x, Re y, Im y),
 * a genus-3 curve minus its four points at infinity, smooth unless c⁴ = −1, when
 * it is the four lines x = ζy (ζ⁴ = −1) through (0, 0, c) — 16 of the 48 lines.
 * As c runs once round the unit circle it meets all four of these.
 *
 * Every C_c is λ·C₁ with λ⁴ = −(1 + c⁴), C₁ : u⁴ + v⁴ = 1, and C₁ is meshed
 * exactly by Hanson's 16 patches (A. J. Hanson, "A construction for computer
 * visualization of certain complex curves", Notices AMS 41 (1994)):
 *     u = iʲ (cos ζ)^{1/2},  v = iᵏ (sin ζ)^{1/2},  ζ ∈ [0, π/2] × R,  j, k ∈ Z/4
 * (cos²ζ + sin²ζ = 1; cos ζ and sin ζ have Re ≥ 0 on the strip, so principal roots
 * are smooth there, and ζ ↦ cos²ζ maps the strip onto C, so the 16 patches cover C₁).
 * The vertex shader scales by λ, shrinks C² into a ball of radius S by the radial map
 * p ↦ S p / (S + |p|), and drops one coordinate; that coordinate is the colour.
 * Normals are exact: the tangent plane of C_c is spanned by t and i·t, t = (y³, −x³).
 *
 * The dots are where the other 32 lines cross C_c: x = ζ, y = ζ'c (lines x = ζw,
 * y = ζ'z) and x = ζc, y = ζ' (lines x = ζz, y = ζ'w), ζ⁴ = ζ'⁴ = −1.
 *
 * `?look=dark`, `?theta=<turns>` freezes c = e^{2πi·turns}, `?lines=0`.
 */
import * as THREE from 'three'

import { addBar, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'
const FROZEN = params.has('theta') ? Number(params.get('theta')) : null

const S = 0.8 // radius of the ball C² is shrunk into
const R_CUT = 7 // |p| at which the ends are cut
const LAM_MIN = 2e-3 // |λ| floor: at λ = 0 the patches are exactly the four lines
const TURN_SECONDS = 64
const NA = 44, NB = 281 // grid per patch: across the strip, along it

installHouseStyle(LOOK)
const stage = makeStage(LOOK)

// ── the projection R⁴ → R³ and the forgotten direction ────────────────────
// R⁴ coordinates (Re x, Im x, Re y, Im y). Screen axes: Re x, Re y, (Im x + Im y)/√2;
// colour: (Im y − Im x)/√2.
const H = Math.SQRT1_2
const PROJ = [
  [1, 0, 0, 0],
  [0, H, 0, H],
  [0, 0, 1, 0],
]
const FORGOT = [0, -H, 0, H]

// ── mesh of C₁ (parameters only; geometry is made in the shader) ──────────
function patchGeometry(): THREE.BufferGeometry {
  const nv = 16 * NA * NB
  const pos = new Float32Array(nv * 3)
  const idx = new Uint32Array(16 * (NA - 1) * (NB - 1) * 6)
  let v = 0, t = 0
  for (let p = 0; p < 16; p++) {
    const start = v
    for (let ib = 0; ib < NB; ib++) {
      const s = -1 + (2 * ib) / (NB - 1)
      for (let ia = 0; ia < NA; ia++) {
        const a = (Math.PI / 4) * (1 - Math.cos((Math.PI * ia) / (NA - 1))) // denser at the branch points
        pos[3 * v] = a; pos[3 * v + 1] = s; pos[3 * v + 2] = p
        v++
      }
    }
    for (let ib = 0; ib < NB - 1; ib++) {
      for (let ia = 0; ia < NA - 1; ia++) {
        const i00 = start + ib * NA + ia, i10 = i00 + 1, i01 = i00 + NA, i11 = i01 + 1
        idx[t++] = i00; idx[t++] = i10; idx[t++] = i11
        idx[t++] = i00; idx[t++] = i11; idx[t++] = i01
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  return g
}

const mat3x4 = (r: number[][]) => new THREE.Matrix4().set(r[0][0], r[0][1], r[0][2], r[0][3], r[1][0], r[1][1], r[1][2], r[1][3], r[2][0], r[2][1], r[2][2], r[2][3], 0, 0, 0, 0)

const uniforms = {
  uLam: { value: new THREE.Vector2(1, 0) },
  uB: { value: 8 },
  uS: { value: S },
  uCut: { value: R_CUT },
  uProj: { value: mat3x4(PROJ) },
  uForgot: { value: new THREE.Vector4(FORGOT[0], FORGOT[1], FORGOT[2], FORGOT[3]) },
  uInkA: { value: dark ? oklch(0.62, 0.16, 250) : oklch(0.5, 0.17, 255) },
  uInkM: { value: dark ? oklch(0.82, 0.07, 88) : oklch(0.8, 0.085, 82) },
  uInkB: { value: dark ? oklch(0.7, 0.15, 32) : oklch(0.6, 0.17, 30) },
  uBackMix: { value: 0.22 },
  uLine: { value: dark ? oklch(0.2, 0.01, 250) : oklch(0.25, 0.02, 250) },
  uBack: { value: dark ? oklch(0.3, 0.01, 80) : oklch(0.97, 0.01, 85) },
}

const GLSL_COMMON = /* glsl */ `
  uniform vec2 uLam; uniform float uB; uniform float uS; uniform float uCut;
  uniform mat4 uProj; uniform vec4 uForgot;
  varying float vForgot; varying float vR; varying vec2 vAB;
  vec2 cmul(vec2 a, vec2 b) { return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
  vec2 csqrt(vec2 z) { float r = length(z); if (r == 0.0) return vec2(0.0);
    float re = sqrt(0.5 * (r + z.x)); float im = sqrt(0.5 * max(r - z.x, 0.0));
    return vec2(re, z.y < 0.0 ? -im : im); }
  vec2 ipow(float k) { float t = 1.5707963 * k; return vec2(cos(t), sin(t)); }
  // radial shrink of R⁴ into the ball of radius uS, and its derivative applied to v
  vec4 shrink(vec4 p) { return p * (uS / (uS + length(p))); }
  vec4 dShrink(vec4 p, vec4 v) { float r = max(length(p), 1e-6); float k = uS / (uS + r);
    return k * v - (uS / ((uS + r) * (uS + r))) * (dot(p, v) / r) * p; }
  vec3 proj(vec4 q) { vec4 m = uProj * q; return vec3(m.x, m.y, m.z); }
`

const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.48, clearcoat: 0.3, clearcoatRoughness: 0.35, side: THREE.DoubleSide })
mat.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${GLSL_COMMON}`)
    .replace('#include <beginnormal_vertex>', `
      float pa = position.x, pb = position.y * uB, pk = position.z;
      float pj = floor(pk / 4.0), pl = pk - 4.0 * pj;
      vec2 cz = vec2(cos(pa) * cosh(pb), -sin(pa) * sinh(pb));
      vec2 sz = vec2(sin(pa) * cosh(pb),  cos(pa) * sinh(pb));
      vec2 X = cmul(uLam, cmul(ipow(pj), csqrt(cz)));
      vec2 Y = cmul(uLam, cmul(ipow(pl), csqrt(sz)));
      vec4 P = vec4(X, Y);
      // tangent t = (y³, −x³), scaled to unit size first
      float m = max(max(length(X), length(Y)), 1e-20);
      vec2 xs = X / m, ys = Y / m;
      vec2 tx = cmul(ys, cmul(ys, ys)), ty = -cmul(xs, cmul(xs, xs));
      vec4 T1 = vec4(tx, ty);
      vec4 T2 = vec4(-tx.y, tx.x, -ty.y, ty.x); // i·t
      vec4 Q = shrink(P);
      vec3 n3 = cross(proj(dShrink(P, T1)), proj(dShrink(P, T2)));
      vec3 objectNormal = normalize(vec3(n3.x, n3.z, -n3.y) + 1e-12);
      vForgot = dot(uForgot, Q) / uS; vR = length(P); vAB = vec2(pa, pb);`)
    .replace('#include <begin_vertex>', `vec3 sp = proj(Q); vec3 transformed = vec3(sp.x, sp.z, -sp.y);`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vForgot; varying float vR; varying vec2 vAB; uniform float uCut; uniform vec3 uLine;
      float hair(float x, float w) { float d = abs(fract(x - 0.5) - 0.5); float f = fwidth(x); return 1.0 - smoothstep(w * f, (w + 1.2) * f, d); }
      uniform vec3 uInkA; uniform vec3 uInkM; uniform vec3 uInkB; uniform vec3 uBack; uniform float uBackMix;`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vR > uCut) discard;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float f = clamp(vForgot / 0.42, -1.0, 1.0);
        vec3 ink = f < 0.0 ? mix(uInkM, uInkA, smoothstep(0.0, 1.0, -f)) : mix(uInkM, uInkB, smoothstep(0.0, 1.0, f));
        // hairlines: ζ = a + ib held fixed along one coordinate (a in steps of π/16, b in steps of 1/2)
        float l = max(hair(vAB.x * 8.0 / 3.14159265, 0.1), hair(vAB.y * 2.0, 0.1));
        ink = mix(ink, uLine, 0.22 * l);
        if (!gl_FrontFacing) ink = mix(ink, uBack, uBackMix);
        diffuseColor.rgb = ink;
      }`)
}
mat.customProgramCacheKey = () => 'fermat-quartic-v1'

const surface = new THREE.Mesh(patchGeometry(), mat)
surface.frustumCulled = false
stage.scene.add(surface)

// ── the 32 lines crossing C_c, as dots ─────────────────────────────────────
const ZETA = [1, 3, 5, 7].map((k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])
const dotMat = new THREE.MeshPhysicalMaterial({ color: dark ? oklch(0.93, 0.02, 85) : oklch(0.22, 0.02, 260), roughness: 0.35, clearcoat: 0.5 })
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 20, 14), dotMat, 32)
dots.frustumCulled = false
stage.scene.add(dots)

function toScene(p: number[], out: THREE.Vector3): THREE.Vector3 {
  const r = Math.hypot(p[0], p[1], p[2], p[3])
  const k = S / (S + r)
  const d = PROJ.map((row) => k * (row[0] * p[0] + row[1] * p[1] + row[2] * p[2] + row[3] * p[3]))
  return out.set(d[0], d[2], -d[1])
}

const M = new THREE.Matrix4(), V = new THREE.Vector3()
function placeDots(cr: number, ci: number): void {
  let n = 0
  for (const [zr, zi] of ZETA) {
    for (const [wr, wi] of ZETA) {
      const zc = [zr * cr - zi * ci, zr * ci + zi * cr] // ζc
      const wc = [wr * cr - wi * ci, wr * ci + wi * cr] // ζ'c
      M.makeTranslation(toScene([zr, zi, wc[0], wc[1]], V)); dots.setMatrixAt(n++, M) // x = ζ, y = ζ'c
      M.makeTranslation(toScene([zc[0], zc[1], wr, wi], V)); dots.setMatrixAt(n++, M) // x = ζc, y = ζ'
    }
  }
  dots.instanceMatrix.needsUpdate = true
}

// ── chrome ────────────────────────────────────────────────────────────────
const note = addNote()
const bar = addBar()
const play = document.createElement('button')
play.className = 'g-play'
bar.appendChild(play)
bar.appendChild(Object.assign(document.createElement('span'), { className: 'g-label', textContent: 'arg c' }))
const scrub = document.createElement('input')
scrub.type = 'range'; scrub.className = 'g-range'
scrub.min = '0'; scrub.max = '1'; scrub.step = '0.0005'
bar.appendChild(scrub)
addSep(bar)
const linesChip = document.createElement('button')
linesChip.className = 'g-chip'
linesChip.textContent = 'lines'
bar.appendChild(linesChip)

let playing = FROZEN === null
let showLines = params.get('lines') !== '0'
let turns = FROZEN ?? 0.09 // arg c / 2π
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
const syncLines = () => { linesChip.classList.toggle('on', showLines); dots.visible = showLines }
play.onclick = () => { playing = !playing; syncPlay() }
scrub.oninput = () => { playing = false; syncPlay(); turns = Number(scrub.value) }
linesChip.onclick = () => { showLines = !showLines; syncLines() }
syncPlay(); syncLines()

function argText(t: number): string {
  // arg c as a multiple of π, to two decimals
  const a = (2 * t) % 2
  return `${a.toFixed(2)}π`
}
let lastNote = ''
function setNote(t: number, lamAbs: number): void {
  const singular = lamAbs < 0.12
  const html = `x⁴ + y⁴ = −1 − c⁴<span>z = c, arg c = ${argText(t)}</span>` +
    (singular ? `<span>c⁴ ≈ −1: four of the 48 lines</span>` : '')
  if (html !== lastNote) { note.innerHTML = html; lastNote = html }
}

// short (landscape phone) screens: leave room for the bar under the picture
const short = window.innerHeight < 520
stage.frame(S, { azimuth: 0.55, elevation: 0.42, fill: short ? 0.74 : 0.92, target: new THREE.Vector3(0, short ? -0.12 * S : 0, 0) })
if (FROZEN !== null) stage.controls.autoRotate = false

stage.onFrame((dt) => {
  // linger near the four singular fibres (arg c = π/4 + kπ/2)
  if (playing) {
    const th = 2 * Math.PI * turns
    const speed = 1 - 0.65 * Math.cos(4 * th - Math.PI)
    turns = (turns + (speed * dt) / TURN_SECONDS) % 1
  }
  scrub.value = String(turns)
  const th = 2 * Math.PI * turns
  const cr = Math.cos(th), ci = Math.sin(th)
  // λ⁴ = −(1 + c⁴)
  const l4r = -(1 + Math.cos(4 * th)), l4i = -Math.sin(4 * th)
  const l4 = Math.hypot(l4r, l4i)
  const lamAbs = Math.max(Math.pow(l4, 0.25), LAM_MIN)
  const lamArg = Math.atan2(l4i, l4r) / 4
  uniforms.uLam.value.set(lamAbs * Math.cos(lamArg), lamAbs * Math.sin(lamArg))
  // |u| ≈ e^{|b|/2}/√2 far out: run b far enough that |x| reaches past the cut
  uniforms.uB.value = 2 * Math.log((Math.SQRT2 * R_CUT * 1.15) / lamAbs)
  placeDots(cr, ci)
  setNote(turns, Math.pow(l4, 0.25))
})
