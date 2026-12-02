/**
 * gallery-markov-surface — the real cubic surfaces x² + y² + z² − xyz = k in R³
 * (the Markov / Fricke family), with k on a slider.
 *
 * Each level set is meshed by marching cubes in a Web Worker (./mesher.ts) and
 * cut at a sphere of radius R; the cut is a clean per-fragment discard with a
 * hairline along it. Topology (checked by meshing and counting components,
 * Euler characteristics and boundary circles, see the report):
 *   k < 0      four unbounded sheets, each a plane
 *   k = 0      the same, plus the origin as an isolated (singular) point
 *   0 < k < 4  a compact sphere inside [−2, 2]³ and four sheets
 *   k = 4      Cayley's cubic: the sphere meets each sheet at a node (±2, ±2, ±2), xyz > 0
 *   k > 4      one connected surface, a sphere with four punctures
 * The compact component is inked separately while it exists. At k = 0 the
 * integer points (3a, 3b, 3c) for Markov triples a² + b² + c² = 3abc (with an
 * even number of signs flipped) are marked.
 *
 * `?look=dark`, `?k=<value>` opens at k (and stops the sweep).
 */
import * as THREE from 'three'

import { addBar, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'
import MeshWorker from './mesh.worker.ts?worker&inline'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'

const R = 7.6       // cut sphere
const N = 150       // grid points per axis
const K_MIN = -2, K_MAX = 8
const SNAPS = [0, 4]

installHouseStyle(LOOK)
const stage = makeStage(LOOK)

// ── surface ───────────────────────────────────────────────────────────────
const uniforms = {
  uR: { value: R },
  uPillow: { value: 1 },
  uHorn: { value: dark ? oklch(0.64, 0.15, 245) : oklch(0.54, 0.16, 245) },
  uSphere: { value: dark ? oklch(0.74, 0.15, 45) : oklch(0.66, 0.17, 40) },
  uBack: { value: dark ? oklch(0.8, 0.04, 85) : oklch(0.9, 0.03, 85) },
  uLine: { value: dark ? oklch(0.92, 0.02, 85) : oklch(0.22, 0.02, 250) },
}
const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.48, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide })
mat.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n varying vec3 vP;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vP;
      uniform float uR; uniform float uPillow;
      uniform vec3 uHorn; uniform vec3 uSphere; uniform vec3 uBack; uniform vec3 uLine;`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float rr = length(vP);
      if (rr > uR) discard;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        // the compact component lies in the cube [-2, 2]^3 and the sheets miss it (0 < k < 4)
        float m = max(abs(vP.x), max(abs(vP.y), abs(vP.z)));
        vec3 ink = mix(uHorn, uSphere, uPillow * step(m, 2.0));
        if (!gl_FrontFacing) ink = mix(ink, uBack, 0.45);
        float cut = 1.0 - smoothstep(0.6, 1.8, (uR - rr) / max(fwidth(rr), 1e-5));
        diffuseColor.rgb = mix(ink, uLine, 0.9 * cut);
      }`)
}
mat.customProgramCacheKey = () => 'markov-surface-v1'

// math (x, y, z) → three.js with z up
const world = new THREE.Group()
world.rotation.x = -Math.PI / 2
stage.scene.add(world)
const surface = new THREE.Mesh(new THREE.BufferGeometry(), mat)
surface.frustumCulled = false
world.add(surface)

// ── marked points ─────────────────────────────────────────────────────────
const dotMat = new THREE.MeshPhysicalMaterial({ color: dark ? oklch(0.95, 0.01, 85) : oklch(0.2, 0.02, 250), roughness: 0.35, clearcoat: 0.5 })
const dotGeo = new THREE.SphereGeometry(1, 24, 16)
function dots(pts: number[][], r: number): THREE.Group {
  const g = new THREE.Group()
  for (const p of pts) { const s = new THREE.Mesh(dotGeo, dotMat); s.position.set(p[0], p[1], p[2]); s.scale.setScalar(r); g.add(s) }
  g.visible = false
  world.add(g)
  return g
}
// Markov triples a ≤ b ≤ c (a² + b² + c² = 3abc) by Vieta jumping; keep the multiples by 3 inside the cut
function markovPoints(): number[][] {
  const out: number[][] = [], key = new Set<string>()
  const add = (p: number[]) => { const s = p.join(','); if (!key.has(s) && Math.hypot(p[0], p[1], p[2]) < R - 0.25) { key.add(s); out.push(p) } }
  const stack = [[1, 1, 1]], seen = new Set<string>()
  while (stack.length) {
    const t = stack.pop()!
    const s = [...t].sort((a, b) => a - b).join(',')
    if (seen.has(s) || 3 * Math.max(...t) > 3 * R) continue
    seen.add(s)
    const [a, b, c] = t
    for (const perm of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]])
      for (const sg of [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]) add(perm.map((v, i) => 3 * v * sg[i]))
    stack.push([3 * b * c - a, b, c], [a, 3 * a * c - b, c], [a, b, 3 * a * b - c])
  }
  return out
}
const markov = dots([[0, 0, 0], ...markovPoints()], 0.11)
const nodes = dots([[2, 2, 2], [2, -2, -2], [-2, 2, -2], [-2, -2, 2]], 0.11)

// ── chrome ────────────────────────────────────────────────────────────────
const note = addNote()
const bar = addBar()
const play = document.createElement('button')
play.className = 'g-play'
bar.appendChild(play)
addSep(bar)
bar.appendChild(Object.assign(document.createElement('span'), { className: 'g-label', textContent: 'k' }))
const scrub = document.createElement('input')
scrub.type = 'range'; scrub.className = 'g-range'
scrub.min = String(K_MIN); scrub.max = String(K_MAX); scrub.step = '0.01'
bar.appendChild(scrub)
const readout = Object.assign(document.createElement('span'), { className: 'g-readout' })
readout.style.minWidth = '3.2em'
bar.appendChild(readout)

const fmt = (k: number) => (SNAPS.includes(k) ? String(k) : k.toFixed(2)).replace('-', '−')

function describe(k: number): string {
  const eq = `x² + y² + z² − xyz = ${fmt(k)}`
  let s: string
  if (k === 0) s = 'four sheets and the isolated point 0<span>integer points: 3 × Markov triples</span>'
  else if (k < 0) s = 'four sheets'
  else if (k < 4) s = 'a sphere and four sheets'
  else if (k === 4) s = 'Cayley’s cubic, four nodes<span>the compact part meets each sheet in a node</span>'
  else s = 'one surface: a sphere with four punctures'
  return `${eq}<span>${s}</span>`
}

// ── meshing (latest request wins) ─────────────────────────────────────────
const worker = new MeshWorker()
let busy = false, pending: number | null = null, shownK = NaN
function request(k: number): void {
  if (busy) { pending = k; return }
  busy = true
  worker.postMessage({ id: 0, k, R, N })
}
worker.onmessage = (e: MessageEvent<{ k: number; positions: Float32Array; normals: Float32Array; indices: Uint32Array }>) => {
  const { positions, normals, indices } = e.data
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  g.setIndex(new THREE.BufferAttribute(indices, 1))
  surface.geometry.dispose()
  surface.geometry = g
  shownK = e.data.k
  applyK(shownK)
  busy = false
  if (pending !== null && pending !== shownK) { const p = pending; pending = null; request(p) } else pending = null
}

// colouring and marks follow the k actually on screen
function applyK(k: number): void {
  uniforms.uPillow.value = k < 4 ? 1 : Math.max(0, 1 - (k - 4) / 0.25)
  markov.visible = k === 0
  nodes.visible = k === 4
  note.innerHTML = describe(k)
}

let k = 2
function setK(v: number, fromSlider = false): void {
  if (fromSlider) for (const s of SNAPS) if (Math.abs(v - s) < 0.08) v = s
  k = v
  scrub.value = String(k)
  readout.textContent = `k = ${fmt(k)}`
  if (k !== shownK) request(k)
}

// ── the sweep: 2 → 4 → 7.5 → 4 → 0 → −1.5 → 0 → 2, resting on 0 and 4 ───────
const ROUTE = [2, 4, 7.5, 4, 0, -1.5, 0]
const REST = (v: number) => (v === 0 || v === 4 ? 1.6 : 0.4)
let leg = 0, legT = 0, resting = 0, startFrom = ROUTE[0]
let playing = !params.has('k')
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => {
  playing = !playing
  if (playing) { // resume from the nearest point of the route
    let best = 0, bd = Infinity
    ROUTE.forEach((v, i) => { const d = Math.abs(v - k); if (d < bd) { bd = d; best = i } })
    leg = best; legT = 0; resting = 0
    startFrom = k
  }
  syncPlay()
}
scrub.oninput = () => { playing = false; syncPlay(); setK(Number(scrub.value), true) }
syncPlay()

stage.onFrame((dt) => {
  if (!playing) return
  if (resting > 0) { resting -= dt; return }
  const a = startFrom, b = ROUTE[(leg + 1) % ROUTE.length]
  const dur = Math.abs(b - a) / 0.55 + 0.8
  legT += dt / dur
  if (legT >= 1) {
    setK(b)
    leg = (leg + 1) % ROUTE.length; legT = 0; startFrom = b
    resting = REST(b)
    return
  }
  const s = legT * legT * (3 - 2 * legT)
  setK(Math.round((a + (b - a) * s) * 100) / 100)
})

const init = params.has('k') ? Number(params.get('k')) : 2
setK(Number.isFinite(init) ? Math.min(K_MAX, Math.max(K_MIN, init)) : 2)
if (params.has('k')) stage.controls.autoRotate = false
stage.frame(R, { azimuth: Math.PI / 2 + 0.3, elevation: 0.12, fill: 0.95 })

// Keep the picture clear of the control bar: shift the view up by half the bar's
// footprint and size the cut sphere to the space that is left.
function fit(): void {
  const w = window.innerWidth, h = window.innerHeight
  const reserve = Math.min(h * 0.3, h - bar.getBoundingClientRect().top + 10)
  const cam = stage.camera
  cam.setViewOffset(w, h, 0, reserve / 2, w, h)
  const vfov = (cam.fov * Math.PI) / 180
  const half = Math.min(Math.tan(vfov / 2) * (h - reserve) / h, Math.tan(vfov / 2) * cam.aspect)
  const dist = R / Math.sin(Math.atan(half) * 0.97)
  const dir = cam.position.clone().sub(stage.controls.target).normalize()
  cam.position.copy(stage.controls.target).addScaledVector(dir, dist)
  cam.updateProjectionMatrix()
}
fit()
window.addEventListener('resize', fit)
