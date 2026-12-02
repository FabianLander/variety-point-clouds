/**
 * gallery-cable — built up in four steps (internal codes in STEP_CODES):
 *   1. "one page": the trefoil K (w² = z³) and a page G_φ of its Milnor fibration;
 *   2. "two pages": G_{θ/2}, G_{θ/2+π}, stopped at the glass tube N(K) = {|g| ≤ Cρ⁶}
 *      (g = w² − z³), each meeting its wall in a longitude;
 *   3. "inside": the glass tube with the cable and the part of the cable's page inside it
 *      (amber), short collars of the two trefoil pages, and a meridian disc travelling
 *      along K with its inset (the two arcs reconnect 13 times: disc.ts, verify-disc.ts);
 *   4. "the whole thing": the page F_θ of the cable, coloured by the decomposition
 *      (verify-pages.ts): genus 8 = 1 + 1 + 6.
 * Away from K, f ≈ (w² − z³)², so arg f ≈ 2 arg g; θ runs over two turns so that
 * the trefoil pages (at θ/2) come back to themselves.
 *
 * The link of f = (w² − z³)² − 4z⁵w − z⁷ is the (2, 13) cable
 * of the trefoil. The companion trefoil K (w² = z³, the first Puiseux term) is
 * drawn thin and dark inside a translucent torus; the link runs on that torus,
 * twice along K and 13 times around it (Seifert framing). The square is the
 * torus cut open: φ along K, θ around it; a marker runs along the knot in both.
 *
 * "naive" framing measures θ = arg(w − z^{3/2}) directly: the knot is then
 * 2 × 7, and the naive longitude θ = 0 links K three times, so 13 = 7 + 2·3
 * (all checked in verify.ts). See cable.ts for the coordinates and spheres.
 *
 * `?look=dark`, `?step=1..4` (one page, two pages at the glass, inside, the whole thing), `?theta=<turns of the cable page, 0..2>` freezes θ,
 * `?a=<turns>` freezes the bead (step 3), `?rho=` (step 3), `?n=` grid, `?s3=<angle>` turns S³.
 */
import * as THREE from 'three'

import { addBar, addChips, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch, palette } from '../_gallery/house'
import type { PageMesh } from '../gallery-milnor-general/pages'
import { cablePoint, companionPoint, companionPoint4, FRAMING_SHIFT, sampleCurve4, torusPoint, torusPoint4 } from './cable'
import { cross4, makeS3Uniforms, project4, rot4, s3Material, s3TubeGeometry, s3Toggle, setRot } from '../gallery-milnor-general/s3view'
import { Disc, reconnections, wallPoint4, type C as Cx } from './disc'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'
const P = palette(LOOK)
const FROZEN = params.has('a') ? Number(params.get('a')) : null
const FROZEN_T = params.has('theta') ? Number(params.get('theta')) : null
const phoneSize = Math.min(window.innerWidth, window.innerHeight) < 600
const N = Number(params.get('n')) || (phoneSize ? 120 : 140)
/** The sphere for the pages (weighted radius), the cut sphere, and the torus |g| = C·ρ⁶ around K (1.62 × the cable's max |g|/ρ⁶, and below |s|⁶/ρ⁶ = 0.43 so that meridian discs see one sheet of K; see verify-pages.ts, verify-disc.ts). */
const RHO_PAGES = 0.03
const CLIP = 2.6
const C_TUBE = 0.25
const TURN_SECONDS = 18 // one turn of the cable page
const LAP_SECONDS = 14

installHouseStyle(LOOK)
const stage = makeStage(LOOK)
stage.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio))

// ── inks ──────────────────────────────────────────────────────────────────
const INK = {
  cable: dark ? oklch(0.7, 0.17, 28) : oklch(0.56, 0.19, 28),
  companion: dark ? oklch(0.9, 0.02, 85) : oklch(0.24, 0.02, 260),
  torus: dark ? oklch(0.66, 0.08, 230) : oklch(0.8, 0.07, 230),
  longitude: dark ? oklch(0.8, 0.14, 80) : oklch(0.66, 0.15, 75),
  meridian: dark ? oklch(0.72, 0.14, 155) : oklch(0.52, 0.13, 155),
}
const PAGE = {
  a0: dark ? oklch(0.62, 0.15, 250) : oklch(0.54, 0.15, 250), a1: dark ? oklch(0.7, 0.13, 200) : oklch(0.64, 0.12, 195),
  b0: dark ? oklch(0.62, 0.14, 300) : oklch(0.54, 0.14, 300), b1: dark ? oklch(0.7, 0.13, 340) : oklch(0.63, 0.13, 340),
  c0: dark ? oklch(0.74, 0.14, 75) : oklch(0.7, 0.14, 75), c1: dark ? oklch(0.78, 0.13, 95) : oklch(0.76, 0.13, 95),
}
const css = (c: THREE.Color) => `#${c.clone().convertLinearToSRGB().getHexString()}`

// everything drawn on S³ goes through the shader projection (and the rotation of S³)
const s3u = makeS3Uniforms(2.6, dark ? oklch(0.85, 0.02, 85) : oklch(0.3, 0.02, 260))
let M4 = rot4(0) // the current rotation of S³ (row-major), for the few things placed on the CPU
const P3 = (p: ArrayLike<number>) => new THREE.Vector3(...project4(p, M4))
const cableTubeMat = s3Material(new THREE.MeshPhysicalMaterial({ color: INK.cable, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }), s3u, 'tube', 'cable')
const compTubeMat = s3Material(new THREE.MeshPhysicalMaterial({ color: INK.companion, roughness: 0.5 }), s3u, 'tube', 'comp')
const lonTubeMat = s3Material(new THREE.MeshStandardMaterial({ color: INK.longitude, roughness: 0.6 }), s3u, 'tube', 'lon')
const merTubeMat = s3Material(new THREE.MeshStandardMaterial({ color: INK.meridian, roughness: 0.6 }), s3u, 'tube', 'mer')
const cableMat = new THREE.MeshPhysicalMaterial({ color: INK.cable, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 })
const compMat = new THREE.MeshPhysicalMaterial({ color: INK.companion, roughness: 0.5 })
const lonMat = new THREE.MeshStandardMaterial({ color: INK.longitude, roughness: 0.6 })
const torusMat = s3Material(new THREE.MeshPhysicalMaterial({
  color: INK.torus, roughness: 0.45, clearcoat: 0.2, transparent: true, opacity: dark ? 0.26 : 0.3,
  side: THREE.DoubleSide, depthWrite: false,
}), s3u, 'surface', 'torus')
const markerMat = new THREE.MeshPhysicalMaterial({ color: INK.cable, roughness: 0.3, clearcoat: 0.6, emissive: INK.cable, emissiveIntensity: 0.25 })

const group = new THREE.Group()
stage.scene.add(group)
const cableMesh = new THREE.Mesh(new THREE.BufferGeometry(), cableTubeMat)
const compMesh = new THREE.Mesh(new THREE.BufferGeometry(), compTubeMat)
const lonMesh = new THREE.Mesh(new THREE.BufferGeometry(), lonTubeMat)
const merMesh = new THREE.Mesh(new THREE.BufferGeometry(), merTubeMat)
for (const m of [cableMesh, compMesh, lonMesh, merMesh]) m.frustumCulled = false
const torusMesh = new THREE.Mesh(new THREE.BufferGeometry(), torusMat)
torusMesh.frustumCulled = false
torusMesh.renderOrder = 2
const marker = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), markerMat)
// spokes from the trefoil out to the bead and to the longitude: the angle between them is θ
const unitRod = new THREE.CylinderGeometry(1, 1, 1, 10, 1)
unitRod.translate(0, 0.5, 0)
const spokeBead = new THREE.Mesh(unitRod, cableMat)
const spokeLon = new THREE.Mesh(unitRod, lonMat)
const hub = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), compMat)
group.add(cableMesh, compMesh, lonMesh, merMesh, torusMesh, marker, spokeBead, spokeLon, hub)
const up = new THREE.Vector3(0, 1, 0)
function setRod(rod: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const d = b.clone().sub(a)
  rod.position.copy(a)
  rod.quaternion.setFromUnitVectors(up, d.clone().normalize())
  rod.scale.set(r, d.length(), r)
}

function tube(pts: Float64Array, radius: number, segs: number): THREE.TubeGeometry {
  const v: THREE.Vector3[] = []
  for (let i = 0; i < pts.length; i += 3) v.push(new THREE.Vector3(pts[i], pts[i + 1], pts[i + 2]))
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, true, 'centripetal'), segs, radius, 12, true)
}

function torusGeometry(rho: number, nu = 420, nv = 40): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], p4: number[] = [], n4: number[] = []
  const e = 1e-4
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const phi = (2 * Math.PI * i) / nu, th = (2 * Math.PI * j) / nv
    const p = torusPoint4(phi, th, rho), a = torusPoint4(phi + e, th, rho), b = torusPoint4(phi, th + e, rho)
    p4.push(...p)
    n4.push(...cross4(p, a.map((x, k) => x - p[k]), b.map((x, k) => x - p[k])))
    pos.push(0, 0, 0)
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * (nu + 1) + i
    idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('p4', new THREE.Float32BufferAttribute(p4, 4))
  g.setAttribute('n4', new THREE.Float32BufferAttribute(n4, 4))
  g.setIndex(idx)
  return g
}

// ── pages (steps 1, 2, 4) ─────────────────────────────────────────────────
const pageU = {
  uA0: { value: PAGE.a0 }, uA1: { value: PAGE.a1 }, uB0: { value: PAGE.b0 }, uB1: { value: PAGE.b1 },
  uC0: { value: PAGE.c0 }, uC1: { value: PAGE.c1 },
  uPaper: { value: dark ? oklch(0.86, 0.03, 85) : oklch(0.95, 0.02, 85) },
  uLine: { value: dark ? oklch(0.2, 0.01, 250) : oklch(0.22, 0.02, 250) },
}
const pageMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide })
s3Material(pageMat, s3u, 'surface', 'cable-pages-v2', (shader) => {
  Object.assign(shader.uniforms, pageU)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec3 attr; varying vec3 vAttr;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAttr = attr;`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vAttr;
      uniform vec3 uA0; uniform vec3 uA1; uniform vec3 uB0; uniform vec3 uB1; uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uPaper; uniform vec3 uLine;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float u = smoothstep(0.1, 0.9, vAttr.x);
        vec3 ink = vAttr.z < 0.5 ? mix(uA0, uA1, u) : vAttr.z < 1.5 ? mix(uB0, uB1, u) : mix(uC0, uC1, u);
        if (!gl_FrontFacing) ink = mix(ink, uPaper, 0.18);
        float x = vAttr.y / 0.55;
        float fw = fwidth(x);
        float d = abs(fract(x - 0.5) - 0.5);
        float l = (1.0 - smoothstep(0.2 * fw, 1.4 * fw, d)) * (1.0 - smoothstep(0.12, 0.3, fw));
        diffuseColor.rgb = mix(ink, uLine, 0.25 * l);
      }`)
})

const pageGroup = new THREE.Group()
stage.scene.add(pageGroup)
const K_WORKERS = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1))
const workers = Array.from({ length: K_WORKERS }, () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }))
const slabs = workers.map(() => {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), pageMat)
  m.frustumCulled = false
  pageGroup.add(m)
  return m
})
let ready = 0, seq = 0, inFlight = false, gen = 1
let fine = false // a coarse grid first, so a page is on screen within a moment, then the full grid
let pending: (PageMesh | null)[] = []
function geometryOf(m: PageMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(m.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3))
  g.setAttribute('attr', new THREE.BufferAttribute(m.attr, 3))
  g.setAttribute('p4', new THREE.BufferAttribute(m.p4!, 4))
  g.setAttribute('n4', new THREE.BufferAttribute(m.n4!, 4))
  g.setIndex(new THREE.BufferAttribute(m.index, 1))
  return g
}
let meshedKey = '', pendingKey = '' // only a change of θ, step, grid or the cap (S³ turned) re-meshes
function requestPage(): void {
  if (ready < K_WORKERS || inFlight || step === 3) return
  const cap = s3.angle() !== 0
  const key = `${gen}|${step}|${turns}|${cap}`
  if (key === meshedKey) return
  pendingKey = key
  inFlight = true
  seq++
  pending = new Array(K_WORKERS).fill(null)
  for (const w of workers) w.postMessage({ type: 'extract', theta: 2 * Math.PI * turns, mode: step === 4 || step === 5 ? 'f' : 'g', one: step === 1, cutTube: step === 6, collar: step === 5 ? 1.7 : undefined, cap, seq, gen, step })
}
workers.forEach((w, k) => {
  w.onmessage = (ev) => {
    const d = ev.data
    if (d.gen !== gen) return
    if (d.type === 'ready') { ready++; requestPage(); return }
    if (d.type === 'mesh' && d.seq === seq) {
      pending[k] = d.mesh
      if (pending.every(Boolean)) {
        pending.forEach((m, j) => { slabs[j].geometry.dispose(); slabs[j].geometry = geometryOf(m!) })
        inFlight = false
        meshedKey = pendingKey
        if (d.step === step) pageShown()
        if (fine && d.step === step) (window as unknown as { __fine?: number }).__fine = STEP_CODES.indexOf(step) + 1 // full grid on screen (for screenshots)
        if (!fine) { fine = true; initFields(N) }
        requestPage()
      }
    }
  }
})
function initFields(n: number): void {
  gen++; ready = 0; inFlight = false
  const per = Math.ceil(n / K_WORKERS)
  void per
  workers.forEach((w, k) => w.postMessage({ type: 'init', rho: RHO_PAGES, clipR: CLIP, c: C_TUBE, n, k, K: K_WORKERS, gen }))
}
initFields(64)

// ── state ─────────────────────────────────────────────────────────────────
const seifert = true // Seifert framing only (a naive arg(w − z^{3/2}) framing would read 2 × 7; see verify.ts)
const RHO_LINK = Number(params.get('rho')) || 0.1
let rho = RHO_LINK
/**
 * Steps as shown (1 one page, 2 two pages cut at the glass, 3 inside the glass, 4 the whole
 * page) and their internal codes (1, 6, 5, 4; codes 2 and 3 are the retired uncut-pages and
 * cable-on-the-torus views, kept dormant).
 */
const STEP_CODES = [1, 6, 5, 4]
let step = STEP_CODES[Math.min(4, Math.max(1, Number(params.get('step')) || 1)) - 1]
let turns = FROZEN_T ?? 0.1 // θ / 2π for the cable page, over [0, 2)
let tubeR = 0.02
/** The meridian (and the chart's left edge) sits at the tip of a lobe, where it is easy to see. */
let PHI0 = 0
{
  let best = 0
  for (let i = 0; i < 360; i++) {
    const phi = (2 * Math.PI * i) / 360, p = companionPoint(phi, 0.1)
    if (Math.hypot(p[0], p[1], p[2]) > best) { best = Math.hypot(p[0], p[1], p[2]); PHI0 = phi }
  }
}

/** Picture radius of the torus (mean distance from K to the torus). */
function torusRadius(): number {
  let s = 0
  for (let i = 0; i < 24; i++) {
    const phi = (2 * Math.PI * i) / 24
    const a = companionPoint(phi, rho), b = torusPoint(phi, 0, rho), c = torusPoint(phi, Math.PI / 2, rho)
    s += (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2])) / 2
  }
  return s / 24
}

function rebuildCurves(): void {
  const R = torusRadius()
  tubeR = Math.min(0.03, 0.22 * R)
  cableMesh.geometry.dispose(); cableMesh.geometry = s3TubeGeometry(sampleCurve4((u) => cablePoint(u, rho).p4, 2400), tubeR)
  compMesh.geometry.dispose(); compMesh.geometry = s3TubeGeometry(sampleCurve4((u) => companionPoint4(u, rho), 900), 0.45 * tubeR)
  torusMesh.geometry.dispose(); torusMesh.geometry = torusGeometry(rho)
  marker.scale.setScalar(2.6 * tubeR)
  rebuildFraming()
}

function rebuildFraming(): void {
  // longitude θ_S = 0 (Seifert) is θ_naive = −3φ; naive longitude θ_naive = 0. Meridian φ = 0.
  const shift = seifert ? FRAMING_SHIFT : 0
  lonMesh.geometry.dispose(); lonMesh.geometry = s3TubeGeometry(sampleCurve4((u) => torusPoint4(u, -shift * u, rho), 1200), 0.4 * tubeR)
  merMesh.geometry.dispose(); merMesh.geometry = s3TubeGeometry(sampleCurve4((u) => torusPoint4(PHI0, u, rho), 160), 0.4 * tubeR)
  drawChart()
}

// ── chart: the torus cut open ─────────────────────────────────────────────
const chartWrap = document.createElement('div')
chartWrap.className = 'cb-chart'
const canvas = document.createElement('canvas')
chartWrap.appendChild(canvas)
const cap = document.createElement('div')
cap.className = 'cb-cap'
chartWrap.appendChild(cap)
document.body.appendChild(chartWrap)
const style = document.createElement('style')
style.textContent = `
  .cb-chart { position: fixed; left: 28px; top: 26px; width: 210px; pointer-events: none; }
  .cb-chart canvas { width: 210px; height: 210px; display: block; }
  .cb-cap { margin-top: 6px; font: italic 16px/1.3 'EB Garamond', Georgia, serif; color: ${P.secondary}; text-align: center; }
  @media (max-width: 640px), (max-height: 500px) {
    .cb-chart { left: 14px; top: 14px; width: 118px; }
    .cb-chart canvas { width: 118px; height: 118px; }
    .cb-cap { font-size: 13px; margin-top: 3px; } }`
document.head.appendChild(style)

let markerA = 0
function drawChart(): void {
  const S = canvas.clientWidth || 210
  const dpr = Math.min(2, window.devicePixelRatio)
  canvas.width = S * dpr; canvas.height = S * dpr
  const g = canvas.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, S, S)
  const pad = 6, W = S - 2 * pad
  g.fillStyle = css(INK.torus) + (dark ? '44' : '55')
  g.fillRect(pad, pad, W, W)
  // edges: bottom = longitude, left = meridian (the square's sides are glued)
  g.lineWidth = 2.2
  g.strokeStyle = css(INK.longitude)
  g.beginPath(); g.moveTo(pad, pad + W); g.lineTo(pad + W, pad + W); g.moveTo(pad, pad); g.lineTo(pad + W, pad); g.stroke()
  g.strokeStyle = css(INK.meridian)
  g.beginPath(); g.moveTo(pad, pad); g.lineTo(pad, pad + W); g.moveTo(pad + W, pad); g.lineTo(pad + W, pad + W); g.stroke()
  // the knot: φ = 2a, θ = k a over a ∈ [0, 2π)
  const k = seifert ? 13 : 7
  g.strokeStyle = css(INK.cable)
  g.lineWidth = S > 150 ? 1.6 : 1.2
  g.beginPath()
  const n = 4000
  let px = -1, py = -1
  for (let i = 0; i <= n; i++) {
    const a = (2 * Math.PI * i) / n
    const x = ((((2 * a - PHI0) / (2 * Math.PI)) % 1) + 1) % 1, y = ((k * a) / (2 * Math.PI)) % 1
    const X = pad + x * W, Y = pad + (1 - y) * W
    if (i === 0 || Math.abs(x - px) > 0.5 || Math.abs(y - py) > 0.5) g.moveTo(X, Y); else g.lineTo(X, Y)
    px = x; py = y
  }
  g.stroke()
  // marker
  const mx = ((((2 * markerA - PHI0) / (2 * Math.PI)) % 1) + 1) % 1, my = ((k * markerA) / (2 * Math.PI)) % 1
  g.fillStyle = css(INK.cable)
  g.beginPath(); g.arc(pad + mx * W, pad + (1 - my) * W, S > 150 ? 4.5 : 3.5, 0, 2 * Math.PI); g.fill()
  g.strokeStyle = P.bg; g.lineWidth = 1.2; g.stroke()
  cap.textContent = `${2} × ${k}`
}

// ── link as drawn in the page steps ───────────────────────────────────────
const kLink = new THREE.Mesh(s3TubeGeometry(sampleCurve4((u) => companionPoint4(u, RHO_PAGES), 1200), 0.03), compTubeMat)
const kThin = new THREE.Mesh(s3TubeGeometry(sampleCurve4((u) => companionPoint4(u, RHO_PAGES), 1200), 0.012), compTubeMat)
const cablePage = new THREE.Mesh(s3TubeGeometry(sampleCurve4((u) => cablePoint(u, RHO_PAGES).p4, 3000), 0.026), cableTubeMat)
for (const m of [kLink, kThin, cablePage]) m.frustumCulled = false
stage.scene.add(kLink, kThin, cablePage)

// ── step 5: a disc across the trefoil, travelling along it ────────────────
const disc = new Disc(RHO_PAGES)
const DISC_SECONDS = 30 // once along the trefoil
let discPhi = 0.02 * 2 * Math.PI
let events: number[] = []
let eventsTheta = NaN
const discFillMat = new THREE.MeshBasicMaterial({ color: dark ? 0xd5d3cf : 0x2c2c2c, transparent: true, opacity: dark ? 0.3 : 0.22, side: THREE.DoubleSide, depthWrite: false })
const discFill = new THREE.Mesh(new THREE.BufferGeometry(), discFillMat)
discFill.renderOrder = 3
const discRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: dark ? 0xe8e6e2 : 0x2c2c2c, roughness: 0.6 }))
const saddleMat = new THREE.MeshStandardMaterial({ color: INK.companion, roughness: 0.5 })
const saddles = new THREE.Group()
stage.scene.add(discFill, discRing, saddles)

const wallU = (psi: number): Cx => disc.wallAt(psi, C_TUBE)

function updateDisc3D(): void {
  disc.at(discPhi)
  const NR = 6, NA = 72
  const pos: number[] = [], idx: number[] = [], ring: number[] = []
  for (let a = 0; a <= NA; a++) {
    const w = wallU((2 * Math.PI * a) / NA)
    for (let r = 0; r <= NR; r++) pos.push(...project4(disc.picture4([(w[0] * r) / NR, (w[1] * r) / NR]), M4))
    ring.push(...project4(disc.picture4(w), M4))
  }
  for (let a = 0; a < NA; a++) for (let r = 0; r < NR; r++) {
    const k = a * (NR + 1) + r
    idx.push(k, k + 1, k + NR + 2, k, k + NR + 2, k + NR + 1)
  }
  discFill.geometry.dispose()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  discFill.geometry = g
  discRing.geometry.dispose()
  ring.length -= 3 // closed curve: drop the repeated point
  discRing.geometry = tube(new Float64Array(ring), 0.011, 96)
}

function updateEvents(): void {
  const theta = 2 * Math.PI * turns
  if (theta === eventsTheta) return
  eventsTheta = theta
  events = reconnections(RHO_PAGES, theta, 4096).phis
  for (const c of saddles.children) (c as THREE.Mesh).geometry.dispose()
  saddles.clear()
  const geo = new THREE.SphereGeometry(0.03, 14, 10)
  for (const phi of events) {
    disc.at(phi)
    const m = new THREE.Mesh(geo, saddleMat)
    m.userData.p4 = disc.picture4(disc.crit())
    m.position.copy(P3(m.userData.p4))
    saddles.add(m)
  }
}

// ── the glass tube N(K) = {|g| ≤ Cρ⁶}: contains the cable and the whole inside piece ──
// glass: clear in the middle, denser and brighter towards the rim (a Fresnel-like opacity), clearcoated
const glassMat = s3Material(new THREE.MeshPhysicalMaterial({
  color: dark ? 0xcfe0ee : 0xdbe8f2, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04,
  specularIntensity: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide,
}), s3u, 'surface', 'glass', (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    {
      float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
      float rim = pow(1.0 - facing, 2.2);
      diffuseColor.a = mix(${dark ? '0.10' : '0.13'}, ${dark ? '0.62' : '0.7'}, rim);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${dark ? '0.9, 0.95, 1.0' : '0.62, 0.72, 0.82'}), 0.55 * rim);
    }`)
})
const glass = new THREE.Mesh(glassGeometry(), glassMat)
glass.frustumCulled = false
glass.renderOrder = 5
stage.scene.add(glass)
function glassGeometry(nu = 420, nv = 40): THREE.BufferGeometry {
  const d = new Disc(RHO_PAGES)
  const grid: number[][][] = []
  for (let i = 0; i <= nu; i++) {
    d.at((2 * Math.PI * i) / nu)
    const row: number[][] = []
    for (let j = 0; j <= nv; j++) row.push(wallPoint4(d, (2 * Math.PI * j) / nv, C_TUBE))
    grid.push(row)
  }
  const p4: number[] = [], n4: number[] = [], pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const p = grid[i][j], a = grid[(i + 1) % nu][j], b = grid[i][(j + 1) % nv]
    const a0 = grid[(i - 1 + nu) % nu][j], b0 = grid[i][(j - 1 + nv) % nv]
    p4.push(...p); pos.push(0, 0, 0)
    // outward normal: orthogonal to p and both tangents, pointing away from K
    let n = cross4(p, a.map((x, k) => x - a0[k]), b.map((x, k) => x - b0[k]))
    const c = companionPoint4((2 * Math.PI * i) / nu, RHO_PAGES)
    if (n.reduce((s2, x, k) => s2 + x * (p[k] - c[k]), 0) < 0) n = n.map((x) => -x)
    n4.push(...n)
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const k = i * (nv + 1) + j
    idx.push(k, k + nv + 1, k + nv + 2, k, k + nv + 2, k + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('p4', new THREE.Float32BufferAttribute(p4, 4))
  g.setAttribute('n4', new THREE.Float32BufferAttribute(n4, 4))
  g.setIndex(idx)
  return g
}
// the edges of the two trefoil pages on the glass: the longitudes arg g = θ/2 and θ/2 + π
const lonInkA = s3Material(new THREE.MeshStandardMaterial({ color: PAGE.a0, roughness: 0.5 }), s3u, 'tube', 'lonA')
const lonInkB = s3Material(new THREE.MeshStandardMaterial({ color: PAGE.b0, roughness: 0.5 }), s3u, 'tube', 'lonB')
const lonA = new THREE.Mesh(new THREE.BufferGeometry(), lonInkA), lonB = new THREE.Mesh(new THREE.BufferGeometry(), lonInkB)
lonA.frustumCulled = lonB.frustumCulled = false
stage.scene.add(lonA, lonB)
let lonTurns = NaN
function updateLongitudes(): void {
  if (lonTurns === turns) return
  lonTurns = turns
  const d = new Disc(RHO_PAGES)
  for (const [mesh, off] of [[lonA, 0], [lonB, Math.PI]] as [THREE.Mesh, number][]) {
    const a = Math.PI * turns + off
    mesh.geometry.dispose()
    mesh.geometry = s3TubeGeometry(sampleCurve4((u) => wallPoint4(d.at(u), a, C_TUBE), 700), 0.011)
  }
}

// the inset: the disc seen face on, in a frame turning with the trefoil's Seifert longitude (u e^{3iφ}), so the fins stay put
const discWrap = document.createElement('div')
discWrap.className = 'cb-disc'
const dcv = document.createElement('canvas')
discWrap.appendChild(dcv)
const dcap = document.createElement('div')
dcap.className = 'cb-cap'
discWrap.appendChild(dcap)
document.body.appendChild(discWrap)
{
  const st = document.createElement('style')
  st.textContent = `
    .cb-disc { position: fixed; left: 28px; top: 26px; width: 260px; pointer-events: none; }
    .cb-disc canvas { width: 260px; height: 260px; display: block; }
    @media (max-width: 640px), (max-height: 500px) {
      .cb-disc { left: 12px; top: 12px; width: 150px; }
      .cb-disc canvas { width: 150px; height: 150px; } }`
  document.head.appendChild(st)
}

function drawDisc(): void {
  const S = window.innerWidth <= 640 || window.innerHeight <= 500 ? 150 : 260 // matches the .cb-disc CSS
  const dpr = Math.min(2, window.devicePixelRatio)
  if (dcv.width !== S * dpr || dcv.height !== S * dpr) { dcv.width = S * dpr; dcv.height = S * dpr }
  const g2 = dcv.getContext('2d')!
  g2.setTransform(dpr, 0, 0, dpr, 0, 0)
  g2.clearRect(0, 0, S, S)
  disc.at(discPhi)
  const theta = 2 * Math.PI * turns
  const R = disc.wall(C_TUBE), Rv = 1.55 * R
  const rot: Cx = [Math.cos(-3 * discPhi), Math.sin(-3 * discPhi)] // u = v e^{−3iφ}
  const toU = (vx: number, vy: number): Cx => [vx * rot[0] - vy * rot[1], vx * rot[1] + vy * rot[0]]
  const toV = (u: Cx): [number, number] => [u[0] * rot[0] + u[1] * rot[1], u[1] * rot[0] - u[0] * rot[1]]
  const cx = S / 2, cy = S / 2, k = (S / 2 - 4) / Rv
  const X = (v: number) => cx + v * k, Y = (v: number) => cy - v * k
  // backdrop
  g2.save()
  g2.beginPath(); g2.arc(cx, cy, S / 2 - 3, 0, 2 * Math.PI); g2.clip()
  g2.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)'
  g2.fillRect(0, 0, S, S)
  // sample the disc
  const NG = 120
  const ct = Math.cos(theta), stt = Math.sin(theta), c2 = Math.cos(theta / 2), s2 = Math.sin(theta / 2)
  const im = new Float64Array((NG + 1) ** 2), re = new Float64Array((NG + 1) ** 2), gm = new Float64Array((NG + 1) ** 2), side = new Float64Array((NG + 1) ** 2)
  const step = (2 * Rv) / NG
  for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
    const u = toU(-Rv + i * step, -Rv + j * step), F = disc.F(u), G = disc.g(u), q = j * (NG + 1) + i
    im[q] = ct * F[1] - stt * F[0]; re[q] = ct * F[0] + stt * F[1]
    gm[q] = Math.hypot(G[0], G[1]) - C_TUBE * RHO_PAGES ** 6
    side[q] = c2 * G[0] + s2 * G[1]
  }
  const seg = (field: Float64Array, draw: (x0: number, y0: number, x1: number, y1: number, q: number) => void) => {
    for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
      const qs = [j * (NG + 1) + i, j * (NG + 1) + i + 1, (j + 1) * (NG + 1) + i + 1, (j + 1) * (NG + 1) + i]
      const ps = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
      const pts: number[][] = []
      for (let e = 0; e < 4; e++) {
        const a = qs[e], b = qs[(e + 1) % 4], fa = field[a], fb = field[b]
        if ((fa >= 0) !== (fb >= 0)) {
          const t = fa / (fa - fb)
          pts.push([ps[e][0] + t * (ps[(e + 1) % 4][0] - ps[e][0]), ps[e][1] + t * (ps[(e + 1) % 4][1] - ps[e][1])])
        }
      }
      for (let p = 0; p + 1 < pts.length; p += 2) draw(-Rv + pts[p][0] * step, -Rv + pts[p][1] * step, -Rv + pts[p + 1][0] * step, -Rv + pts[p + 1][1] * step, qs[0])
    }
  }
  // the wall (the torus |g| = Cρ⁶)
  g2.strokeStyle = dark ? 'rgba(213,211,207,0.55)' : 'rgba(44,44,44,0.45)'
  g2.lineWidth = 1.2
  g2.beginPath()
  seg(gm, (x0, y0, x1, y1) => { g2.moveTo(X(x0), Y(y0)); g2.lineTo(X(x1), Y(y1)) })
  g2.stroke()
  // the page: arg F = θ (Im = 0, Re > 0), inked by region
  const inks = [css(PAGE.a0), css(PAGE.b0), css(PAGE.c0)]
  g2.lineWidth = S > 200 ? 3 : 2.2
  g2.lineCap = 'round'
  seg(im, (x0, y0, x1, y1, q) => {
    if (re[q] < 0) return
    g2.strokeStyle = gm[q] < 0 ? inks[2] : side[q] >= 0 ? inks[0] : inks[1]
    g2.beginPath(); g2.moveTo(X(x0), Y(y0)); g2.lineTo(X(x1), Y(y1)); g2.stroke()
  })
  // the cable's two points: zeros of F
  const a7 = (() => { const s = disc.s; let r: Cx = [1, 0]; for (let i = 0; i < 7; i++) r = [r[0] * s[0] - r[1] * s[1], r[0] * s[1] + r[1] * s[0]]; return r })()
  const m = Math.sqrt(Math.hypot(a7[0], a7[1])), an = Math.atan2(a7[1], a7[0]) / 2
  g2.fillStyle = css(INK.cable)
  for (const sg of [1, -1]) {
    const z0 = disc.zero([sg * m * Math.cos(an), sg * m * Math.sin(an)])
    const [vx, vy] = toV(z0)
    g2.beginPath(); g2.arc(X(vx), Y(vy), S > 200 ? 5 : 3.6, 0, 2 * Math.PI); g2.fill()
  }
  // the centre (critical point), ringed when the arcs reconnect there
  const [ux, uy] = toV(disc.crit())
  const near = events.some((e) => { let d = Math.abs(e - discPhi); d = Math.min(d, 2 * Math.PI - d); return d < 0.012 })
  g2.fillStyle = css(INK.companion)
  g2.beginPath(); g2.arc(X(ux), Y(uy), S > 200 ? 2.6 : 2, 0, 2 * Math.PI); g2.fill()
  if (near) { g2.strokeStyle = css(INK.companion); g2.lineWidth = 1.4; g2.beginPath(); g2.arc(X(ux), Y(uy), S > 200 ? 9 : 6.5, 0, 2 * Math.PI); g2.stroke() }
  g2.restore()
  const passed = events.filter((e) => e <= discPhi + 1e-9).length
  dcap.textContent = `${passed} of 13`
}

// ── chrome ────────────────────────────────────────────────────────────────
const note = addNote()
const bar = addBar()
const pickStep = addChips(bar, [
  { label: 'one page', value: 1 }, { label: 'two pages', value: 6 }, { label: 'inside', value: 5 }, { label: 'the whole thing', value: 4 },
], (k) => setStep(k))
addSep(bar)
const play = document.createElement('button')
play.className = 'g-play'
bar.appendChild(play)
const sLabel = Object.assign(document.createElement('span'), { className: 'g-label', textContent: 'θ' })
bar.appendChild(sLabel)
const slider = document.createElement('input')
slider.type = 'range'; slider.className = 'g-range'
slider.min = '0'; slider.max = '1'; slider.step = '0.001'
bar.appendChild(slider)
// turning S³ (a uniform: nothing is re-meshed except that the cap chart joins in)
addSep(bar)
let s3dirty = true
const s3 = s3Toggle(bar, () => { s3dirty = true })
if (params.has('s3')) s3.set(Number(params.get('s3')))
// ε (step 3): log scale over weighted radii ρ ∈ [0.002, 0.2] (transversality checked up to 0.57)
const LO = Math.log(0.002), HI = Math.log(0.2)
let pendingRho = false
slider.oninput = () => {
  if (step === 3) {
    rho = Math.exp(LO + Number(slider.value) * (HI - LO))
    if (!pendingRho) { pendingRho = true; requestAnimationFrame(() => { pendingRho = false; rebuildCurves() }) }
  } else if (step === 5) {
    playing = false; syncPlay()
    discPhi = 2 * Math.PI * Number(slider.value)
  } else {
    playing = false; syncPlay()
    turns = 2 * Number(slider.value)
  }
}

let playing = FROZEN === null && FROZEN_T === null
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => { playing = !playing; syncPlay() }
syncPlay()

const NOTES: Record<number, string> = {
  1: 'the trefoil w² = z³ and a page of its fibration<span>each page: genus 1, one boundary circle</span>',
  2: 'two pages of the trefoil, opposite each other<span>arg (w² − z³) = θ/2 and θ/2 + π</span>',
  3: 'the (2, 13) cable of the trefoil<span>2 times along the trefoil, 13 times around it</span>',
  4: 'a page of the cable, arg f = θ: genus 8 = 1 + 1 + 6<span>the two trefoil pages, joined inside the tube by a genus 6 piece</span>',
  5: 'inside the tube: the cable and its page<span>a disc across the trefoil meets the page in two arcs, which reconnect 13 times along it</span>',
  6: 'two pages of the trefoil, stopped at a tube around it<span>arg (w² − z³) = θ/2 and θ/2 + π; each meets the tube in a longitude</span>',
}

/** The readout of a page step appears only once its page is on screen. */
const T0 = performance.now()
let pageUp = false // step 5 keeps θ fixed: one page is enough
function pageShown(): void {
  if (step === 5 && fine) pageUp = true
  if (note.dataset.step === String(step)) return
  note.dataset.step = String(step)
  note.innerHTML = NOTES[step]
  ;(window as unknown as { __pageReady?: number; __pageMs?: number }).__pageReady = STEP_CODES.indexOf(step) + 1
  ;(window as unknown as { __pageMs?: number }).__pageMs = performance.now() - T0
}

function setStep(k: number): void {
  step = k
  pickStep(STEP_CODES.indexOf(k))
  const link3 = k === 3
  if (k === 5) { const q = params.get('along'); if (q !== null) discPhi = 2 * Math.PI * Number(q) }
  for (const o of [cableMesh, compMesh, lonMesh, merMesh, torusMesh, marker, spokeBead, spokeLon, hub]) o.visible = link3
  chartWrap.style.display = link3 ? '' : 'none'
  pageGroup.visible = !link3
  kLink.visible = k === 1 || k === 2 || k === 6
  glass.visible = k === 5 || k === 6
  lonA.visible = lonB.visible = k === 6
  if (k === 6) { lonTurns = NaN; updateLongitudes() }
  kThin.visible = k === 4 || k === 5
  cablePage.visible = k === 4 || k === 5
  discFill.visible = discRing.visible = saddles.visible = k === 5
  discWrap.style.display = k === 5 ? '' : 'none'
  if (k === 5) { updateEvents(); updateDisc3D() }
  sLabel.textContent = link3 ? 'ε' : k === 5 ? 'along' : 'θ'
  slider.value = link3 ? String((Math.log(rho) - LO) / (HI - LO)) : k === 5 ? String(discPhi / (2 * Math.PI)) : String(turns / 2)
  note.dataset.step = ''
  note.innerHTML = k === 3 ? NOTES[3] : ''
  ;(window as unknown as { __pageReady?: number }).__pageReady = k === 3 ? 3 : 0
  for (const m of slabs) { m.geometry.dispose(); m.geometry = new THREE.BufferGeometry() }
  pageUp = false
  seq++; inFlight = false
  requestPage()
}

rebuildCurves()
markerA = 2 * Math.PI * (FROZEN ?? 0.08)
setStep(step)
stage.frame(2.5, { azimuth: 0.0, elevation: 1.38, fill: window.innerHeight < 500 ? 0.68 : 0.92 })
if (FROZEN !== null || FROZEN_T !== null) stage.controls.autoRotate = false

window.addEventListener('resize', drawChart)
stage.onFrame((dt) => {
  if (s3.step(dt) || s3dirty) {
    s3dirty = false
    M4 = rot4(s3.angle())
    setRot(s3u, M4)
    for (const d of saddles.children) d.position.copy(P3(d.userData.p4))
    if (s3.angle() !== 0) requestPage() // the cap chart joins in once S³ is turned
  }
  if (step === 3) {
    if (playing) markerA = (markerA + (2 * Math.PI * dt) / LAP_SECONDS) % (2 * Math.PI)
    marker.position.copy(P3(cablePoint(markerA, rho).p4))
    const phi = 2 * markerA
    const c = P3(companionPoint4(phi, rho))
    const l = P3(torusPoint4(phi, -(seifert ? FRAMING_SHIFT : 0) * phi, rho))
    hub.position.copy(c); hub.scale.setScalar(1.5 * tubeR)
    setRod(spokeBead, c, marker.position, 0.6 * tubeR)
    setRod(spokeLon, c, l, 0.5 * tubeR)
    drawChart()
  } else if (step === 5) {
    if (playing) discPhi = (discPhi + (2 * Math.PI * dt) / DISC_SECONDS) % (2 * Math.PI)
    slider.value = String(discPhi / (2 * Math.PI))
    updateDisc3D()
    drawDisc()
    if (!pageUp) requestPage()
  } else {
    if (playing) turns = (turns + dt / TURN_SECONDS) % 2
    slider.value = String(turns / 2)
    if (step === 6) updateLongitudes()
    requestPage()
  }
})
