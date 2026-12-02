/**
 * gallery-fig8 — the precomputed figure-eight cloud (data/fig8.f32, 250 000
 * solutions of the system in src/examples/fig8.ts, transcribed from Fig8.nb)
 * seen through a slowly turning orthogonal projection R⁶ → R³.
 *
 * The cloud is centred on the hyperbolic structure h = (s, t, a₁, b₁, a₂, b₂)
 * = (0, 0, π/3, π/3, π/3, π/3): there every generator is a rotation and both
 * edge words are R(2π) = I, and sin⁴(π/3) balances the Thurston relation. The
 * projection is M(τ) = P · T(τ), with T(τ) the repo's tumble through SO(6) and
 * P a fixed orthonormal 3 × 6 frame, so h stays at the centre of the picture
 * while the cloud turns about it. All of the projection happens on the GPU:
 * the raw Float32 file is the vertex buffer.
 *
 * Points are composited 'over' with a low alpha, so dense regions converge to
 * their ink colour rather than to black (paper) or white (dark). The file is in
 * sampling order, which is random, so leaving it unsorted reads as dithering.
 *
 * `?look=dark`, `?color=s|t|a1|b1|a2|b2`, `?seed=<n>` picks the frame P,
 * `?tau=<x>` freezes the tumble at time x (for stills).
 */
import * as THREE from 'three'

import { tumble } from '../../src/projections/tumble'
import { addBar, addChips, addSep, installHouseStyle, lookFromUrl, makeStage, oklch, palette } from '../_gallery/house'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'
const pal = palette(LOOK)

const DIM = 6
const VARS = ['s', 't', 'a1', 'b1', 'a2', 'b2']
const VAR_HTML = ['<i>s</i>', '<i>t</i>', '<i>a</i>₁', '<i>b</i>₁', '<i>a</i>₂', '<i>b</i>₂']
const H = [0, 0, Math.PI / 3, Math.PI / 3, Math.PI / 3, Math.PI / 3] // the hyperbolic structure
const TUMBLE_RATE = 0.55 // tumble-time per second: the fastest plane turns once in ~37 s
const FROZEN = params.has('tau') ? Number(params.get('tau')) : null

installHouseStyle(LOOK)
const stage = makeStage(LOOK)
stage.controls.autoRotate = false
stage.controls.enablePan = false
stage.controls.minDistance = 2
stage.controls.maxDistance = 40
stage.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))

// ── the fixed frame P: a seeded random orthonormal 3 × 6 matrix ─────────────

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function frameFromSeed(seed: number): number[][] {
  const rnd = mulberry32(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-12)) * Math.cos(2 * Math.PI * rnd())
  const rows: number[][] = []
  for (let r = 0; r < 3; r++) {
    const v = Array.from({ length: DIM }, gauss)
    for (const w of rows) { const d = v.reduce((s, x, i) => s + x * w[i], 0); for (let i = 0; i < DIM; i++) v[i] -= d * w[i] }
    const n = Math.hypot(...v)
    rows.push(v.map((x) => x / n))
  }
  return rows
}

const SEED = Number(params.get('seed') ?? 7)
const frameP = frameFromSeed(SEED)

/** M(τ) = P · T(τ) as two mat3 (columns 0–2 and 3–5), for the shader. */
const uA = new THREE.Matrix3(), uB = new THREE.Matrix3()
function setProjection(tau: number): void {
  // column j of T(τ) is tumble(e_j); M[r][j] = P[r] · T e_j
  const M = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]]
  for (let j = 0; j < DIM; j++) {
    const e = new Array(DIM).fill(0); e[j] = 1
    const c = tumble(e, tau, DIM)
    for (let r = 0; r < 3; r++) M[r][j] = frameP[r].reduce((s, x, i) => s + x * c[i], 0)
  }
  uA.set(M[0][0], M[0][1], M[0][2], M[1][0], M[1][1], M[1][2], M[2][0], M[2][1], M[2][2])
  uB.set(M[0][3], M[0][4], M[0][5], M[1][3], M[1][4], M[1][5], M[2][3], M[2][4], M[2][5])
}

// ── colour ramps (OKLCH, stored as sRGB bytes; sampled raw in the shader) ───

const toSrgb = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)
type Stop = [number, number, number] // L, C, h

/** Interpolate stops in OKLab (so a diverging ramp passes through a true neutral). */
function rampTexture(stops: Stop[]): THREE.DataTexture {
  const N = 256
  const lab = stops.map(([L, C, h]) => [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)])
  const data = new Uint8Array(N * 4)
  for (let i = 0; i < N; i++) {
    const u = (i / (N - 1)) * (stops.length - 1)
    const k = Math.min(stops.length - 2, Math.floor(u)), f = u - k
    const [L, a, b] = [0, 1, 2].map((m) => lab[k][m] * (1 - f) + lab[k + 1][m] * f)
    const col = oklch(L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI)
    data[i * 4] = Math.round(255 * toSrgb(col.r))
    data[i * 4 + 1] = Math.round(255 * toSrgb(col.g))
    data[i * 4 + 2] = Math.round(255 * toSrgb(col.b))
    data[i * 4 + 3] = 255
  }
  const tex = new THREE.DataTexture(data, N, 1)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

// Angles 0 … π: indigo → teal → green → ochre, lightness rising.
const SEQ: Stop[] = dark
  ? [[0.56, 0.13, 285], [0.66, 0.12, 220], [0.76, 0.14, 150], [0.86, 0.14, 85]]
  : [[0.36, 0.14, 285], [0.48, 0.11, 225], [0.58, 0.13, 155], [0.70, 0.14, 80]]
// s, t (signed): blue ← neutral → vermilion, the hyperbolic sheet s = t = 0 neutral.
const DIV: Stop[] = dark
  ? [[0.66, 0.15, 250], [0.67, 0.07, 250], [0.66, 0.008, 80], [0.68, 0.085, 40], [0.72, 0.17, 35]]
  : [[0.44, 0.16, 258], [0.52, 0.08, 252], [0.60, 0.006, 80], [0.56, 0.09, 42], [0.52, 0.18, 33]]
const seqTex = rampTexture(SEQ), divTex = rampTexture(DIV)

// ── points ──────────────────────────────────────────────────────────────────

const pointsMat = new THREE.ShaderMaterial({
  uniforms: {
    uA: { value: uA }, uB: { value: uB },
    uH0: { value: new THREE.Vector3(H[0], H[1], H[2]) }, uH1: { value: new THREE.Vector3(H[3], H[4], H[5]) },
    uSel0: { value: new THREE.Vector3(1, 0, 0) }, uSel1: { value: new THREE.Vector3() },
    uLo: { value: -1 }, uHi: { value: 1 },
    uRamp: { value: divTex },
    uSize: { value: 1.6 }, uDpr: { value: 1 }, uAlpha: { value: 0.3 },
    uRadius: { value: 2 }, uDist: { value: 8 },
  },
  vertexShader: /* glsl */ `
    attribute vec3 p0; attribute vec3 p1;
    uniform mat3 uA, uB; uniform vec3 uH0, uH1, uSel0, uSel1;
    uniform float uLo, uHi, uSize, uDpr, uAlpha, uRadius, uDist;
    varying float vVal; varying float vA; varying float vR;
    void main() {
      vec3 d0 = p0 - uH0, d1 = p1 - uH1;
      vec3 q = uA * d0 + uB * d1;
      vec4 mv = modelViewMatrix * vec4(q, 1.0);
      gl_Position = projectionMatrix * mv;
      vVal = clamp((dot(uSel0, p0) + dot(uSel1, p1) - uLo) / (uHi - uLo), 0.0, 1.0);
      // depth cue: 0 at the back of the cloud, 1 at the front
      float near = clamp(0.5 + (-mv.z - uDist) / (-2.0 * uRadius), 0.0, 1.0);
      float sizePx = uSize * (0.72 + 0.56 * near) * (uDist / -mv.z) * uDpr; // device px
      float r = 0.5 * sizePx;
      // below one device pixel keep a 1 px footprint and fade by area instead
      float fade = sizePx < 1.0 ? sizePx * sizePx : 1.0;
      vR = max(r, 0.5);
      gl_PointSize = 2.0 * vR + 2.0;
      vA = uAlpha * fade * (0.42 + 0.58 * near);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uRamp;
    varying float vVal; varying float vA; varying float vR;
    void main() {
      float d = length(gl_PointCoord - 0.5) * (2.0 * vR + 2.0);
      float cov = clamp(vR + 0.5 - d, 0.0, 1.0);
      if (cov <= 0.0) discard;
      vec3 ink = texture2D(uRamp, vec2(vVal, 0.5)).rgb;
      float a = vA * cov;
      gl_FragColor = vec4(ink, a);
    }`,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: THREE.NormalBlending,
  toneMapped: false,
})

// the hyperbolic structure: a thin ring, always at the centre of the turning
const ringMat = new THREE.ShaderMaterial({
  uniforms: { uDpr: { value: 1 }, uInk: { value: new THREE.Vector3(...[1, 3, 5].map((k) => parseInt(pal.ink.slice(k, k + 2), 16) / 255)) } },
  vertexShader: /* glsl */ `
    uniform float uDpr;
    void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 17.0 * uDpr; }`,
  fragmentShader: /* glsl */ `
    uniform float uDpr; uniform vec3 uInk;
    void main() {
      float px = length(gl_PointCoord - 0.5) * 17.0;      // css px from the centre
      float w = abs(px - 6.0);                             // ring of radius 6 px
      float a = clamp((0.75 - w) * uDpr + 0.5, 0.0, 1.0);
      if (a <= 0.0) discard;
      gl_FragColor = vec4(uInk, a * 0.85);
    }`,
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
})
const ringGeom = new THREE.BufferGeometry()
ringGeom.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3))
const ring = new THREE.Points(ringGeom, ringMat)
ring.renderOrder = 2
ring.frustumCulled = false

// ── chrome ──────────────────────────────────────────────────────────────────

const css = document.createElement('style')
css.textContent = `
  .f8-legend { display: flex; align-items: center; gap: 6px; color: ${pal.secondary}; font: italic 15px/1 'EB Garamond', Georgia, serif; }
  .f8-legend b { display: block; width: 54px; height: 5px; border-radius: 3px; }
  .f8-btn { border: 0; background: none; font: inherit; color: ${pal.secondary}; padding: 6px 8px; border-radius: 999px; cursor: pointer; }
  .f8-btn:hover { color: ${pal.ink}; }
  .f8-tag { position: fixed; pointer-events: none; font: italic 15px/1 'EB Garamond', Georgia, serif; color: ${pal.secondary};
    transform: translate(12px, -22px); white-space: nowrap; text-shadow: 0 0 3px ${pal.bg}, 0 0 6px ${pal.bg}; }
  @media (max-width: 640px) { .g-bar .g-chips { order: -1; flex-basis: 100%; justify-content: center; } }
  .g-chip i { font-family: 'EB Garamond', Georgia, serif; font-size: 15px; }
`
document.head.appendChild(css)

const tag = Object.assign(document.createElement('div'), { className: 'f8-tag', textContent: 'hyperbolic' })
document.body.appendChild(tag)

const bar = addBar()
const play = document.createElement('button')
play.className = 'g-play'
bar.appendChild(play)
let playing = FROZEN === null
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => { playing = !playing; syncPlay() }
syncPlay()
addSep(bar)

const pickColour = addChips(bar, VARS.map((_, i) => ({ label: VAR_HTML[i], value: i })), (i) => setColour(i))
const legend = document.createElement('div')
legend.className = 'f8-legend'
const legLo = document.createElement('span'), legBar = document.createElement('b'), legHi = document.createElement('span')
legend.append(legLo, legBar, legHi)
bar.appendChild(legend)
addSep(bar)
const reset = Object.assign(document.createElement('button'), { className: 'f8-btn', textContent: 'reset' })
bar.appendChild(reset)

const cssRamp = (stops: Stop[]) => `linear-gradient(90deg, ${stops.map(([L, C, h]) => `oklch(${L} ${C} ${h})`).join(', ')})`

// signed coordinates: symmetric range from the 97th percentile of |value|
const signedRange: number[] = [1, 1]
function setColour(i: number): void {
  pickColour(i)
  const sel = [0, 0, 0, 0, 0, 0]; sel[i] = 1
  pointsMat.uniforms.uSel0.value.set(sel[0], sel[1], sel[2])
  pointsMat.uniforms.uSel1.value.set(sel[3], sel[4], sel[5])
  if (i < 2) {
    const q = signedRange[i]
    pointsMat.uniforms.uLo.value = -q; pointsMat.uniforms.uHi.value = q
    pointsMat.uniforms.uRamp.value = divTex
    legLo.textContent = `−${q}`; legHi.textContent = `${q}`
    legBar.style.background = cssRamp(DIV)
  } else {
    pointsMat.uniforms.uLo.value = 0; pointsMat.uniforms.uHi.value = Math.PI
    pointsMat.uniforms.uRamp.value = seqTex
    legLo.textContent = '0'; legHi.textContent = 'π'
    legBar.style.background = cssRamp(SEQ)
  }
}

// ── load, size, run ─────────────────────────────────────────────────────────

let tau = FROZEN ?? 0
let radius = 2
const FRAME = { azimuth: 0, elevation: 0, fill: window.innerHeight < 520 ? 0.8 : window.innerWidth / window.innerHeight < 0.7 ? 0.84 : 0.92 }

/** Point size and ink per viewport: the same cloud covers a phone screen far more densely. */
function fitToViewport(): void {
  const dpr = stage.renderer.getPixelRatio()
  const area = window.innerWidth * window.innerHeight
  const rel = Math.sqrt(area / (1440 * 900))
  pointsMat.uniforms.uDpr.value = dpr
  pointsMat.uniforms.uSize.value = THREE.MathUtils.clamp(1.15 + 0.55 * rel, 1.35, 1.75)
  pointsMat.uniforms.uAlpha.value = (dark ? 0.32 : 0.36) * THREE.MathUtils.clamp(rel, 0.55, 1.1)
  ringMat.uniforms.uDpr.value = dpr
  // lift the picture by half the bar's footprint so the bar never sits on it
  const w = window.innerWidth, h = window.innerHeight
  const lift = Math.round((bar.offsetHeight + 20) / 2)
  stage.camera.setViewOffset(w, h, 0, lift, w, h)
  stage.camera.updateProjectionMatrix()
}
window.addEventListener('resize', () => requestAnimationFrame(fitToViewport))

async function load(): Promise<void> {
  const resp = await fetch('data/fig8.f32')
  const data = new Float32Array(await resp.arrayBuffer())
  const n = data.length / DIM

  // framing: the 6D distance from h below which 98% of the cloud lies
  const dist = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    let d = 0
    for (let j = 0; j < DIM; j++) d += (data[k * DIM + j] - H[j]) ** 2
    dist[k] = Math.sqrt(d)
  }
  const sorted = dist.slice().sort()
  radius = sorted[Math.floor(0.98 * n)] * 0.8
  for (const j of [0, 1]) {
    const a = new Float32Array(n)
    for (let k = 0; k < n; k++) a[k] = Math.abs(data[k * DIM + j])
    a.sort()
    signedRange[j] = Math.max(0.5, Math.round(a[Math.floor(0.97 * n)] * 2) / 2)
  }

  const ib = new THREE.InterleavedBuffer(data, DIM)
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('p0', new THREE.InterleavedBufferAttribute(ib, 3, 0))
  geom.setAttribute('p1', new THREE.InterleavedBufferAttribute(ib, 3, 3))
  geom.setDrawRange(0, n)
  const cloud = new THREE.Points(geom, pointsMat)
  cloud.frustumCulled = false
  cloud.renderOrder = 1
  stage.scene.add(cloud, ring)

  const ci = VARS.indexOf(params.get('color') ?? 's')
  setColour(ci >= 0 ? ci : 0)
  pointsMat.uniforms.uRadius.value = radius
  stage.frame(radius, FRAME)
  fitToViewport()
}

reset.onclick = () => {
  tau = 0
  stage.frame(radius, FRAME)
}

const centre = new THREE.Vector3()
stage.onFrame((dt) => {
  if (playing) tau += dt * TUMBLE_RATE
  setProjection(tau)
  pointsMat.uniforms.uDist.value = stage.camera.position.length()
  // label the ring where the origin lands on screen
  centre.set(0, 0, 0).project(stage.camera)
  tag.style.left = `${((centre.x + 1) / 2) * window.innerWidth}px`
  tag.style.top = `${((1 - centre.y) / 2) * window.innerHeight}px`
})

setProjection(tau)
load()
