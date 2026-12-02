/**
 * gallery-milnor-general — the Milnor fibration of plane curve singularities
 * that are not of Brieskorn type: the pages F_θ = {f/|f| = e^{iθ}} of the
 * fibration of S³_ε ∖ L, drawn in stereographic projection, turning around
 * the link L = {f = 0} ∩ S³_ε as θ goes once round the circle.
 *
 * There is no circle action to turn a page with, so every page is meshed
 * afresh as the implicit surface Im(e^{−iθ} f) = 0, cut along Re(e^{−iθ} f) = 0
 * (which is the link) and along the sphere |x| = R where the pages run off to
 * infinity; see pages.ts. f is sampled once on a grid split into slabs, one per
 * Web Worker, and each worker meshes its slab of the page for every θ.
 *
 * The meshes live on S³ ⊂ R⁴ (each page is meshed in two charts and lifted, see
 * worker.ts); the projection, a rotation of S³ ("turn S³") and the cut at the
 * sphere |x| = R happen in the vertex/fragment shaders (s3view.ts), so turning
 * S³ costs nothing — only a change of θ, of one/two pages or of the example re-meshes.
 *
 * `?look=dark`, `?f=lines|trefoils|cable`, `?theta=<turns>` freezes θ, `?n=` grid size, `?s3=<angle>` rotates S³.
 */
import * as THREE from 'three'

import { addBar, addChips, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'
import type { PageMesh } from './pages'
import { branchCurve4 } from './pages'
import { makeS3Uniforms, rot4, s3Material, s3TubeGeometry, s3Toggle, setRot } from './s3view'
import { SINGULARITIES, type SingularitySpec } from './singularities'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'
const FROZEN = params.has('theta') ? Number(params.get('theta')) : null
const phone = Math.min(window.innerWidth, window.innerHeight) < 600
const N = Number(params.get('n')) || (phone ? 112 : 136)
const TURN_SECONDS = 20

/** Verified invariants (see verify.ts): μ, number of link components r, page genus g = (μ − r + 1)/2. */
const FACTS: Record<string, { mu: number; r: number }> = {
  lines: { mu: 4, r: 3 },
  lines4: { mu: 9, r: 4 },
  zwzw2: { mu: 6, r: 3 },
  unk2: { mu: 3, r: 2 },
  axis: { mu: 7, r: 2 },
  trefoils: { mu: 11, r: 2 },
  trefcinq: { mu: 17, r: 2 },
  sqtref: { mu: 17, r: 2 },
  cable: { mu: 16, r: 1 },
}
let both = params.get('pages') === '2'

installHouseStyle(LOOK)
const stage = makeStage(LOOK)
stage.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio))

// ── page material ─────────────────────────────────────────────────────────
const pageU = {
  uInkA: { value: dark ? oklch(0.62, 0.15, 250) : oklch(0.54, 0.15, 250) },
  uInkB: { value: dark ? oklch(0.7, 0.13, 195) : oklch(0.64, 0.12, 190) },
  uBack: { value: dark ? oklch(0.84, 0.06, 215) : oklch(0.92, 0.05, 215) },
  // the opposite page F_{θ+π}
  uInkC: { value: dark ? oklch(0.62, 0.14, 300) : oklch(0.54, 0.14, 300) },
  uInkD: { value: dark ? oklch(0.7, 0.13, 345) : oklch(0.63, 0.13, 345) },
  uBack2: { value: dark ? oklch(0.85, 0.06, 320) : oklch(0.92, 0.045, 320) },
  uLine: { value: dark ? oklch(0.2, 0.01, 250) : oklch(0.22, 0.02, 250) },
  uBackMix: { value: 0.32 },
  uSpacing: { value: 0.55 },
}
const s3u = makeS3Uniforms(3, dark ? oklch(0.85, 0.02, 85) : oklch(0.3, 0.02, 260))
const pageMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide })
s3Material(pageMat, s3u, 'surface', 'milnor-page-v3', (shader) => {
  Object.assign(shader.uniforms, pageU)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec3 attr; varying vec3 vAttr;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAttr = attr;`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vAttr;
      uniform vec3 uInkA; uniform vec3 uInkB; uniform vec3 uBack; uniform vec3 uInkC; uniform vec3 uInkD; uniform vec3 uBack2; uniform vec3 uLine; uniform float uBackMix; uniform float uSpacing;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        bool second = vAttr.z > 0.5;
        vec3 ink = second ? mix(uInkC, uInkD, smoothstep(0.1, 0.9, vAttr.x)) : mix(uInkA, uInkB, smoothstep(0.1, 0.9, vAttr.x));
        if (!gl_FrontFacing) ink = mix(ink, second ? uBack2 : uBack, uBackMix);
        // level curves of log|f|: they run parallel to the link, crowding towards it
        float x = vAttr.y / uSpacing;
        float fw = fwidth(x);
        float d = abs(fract(x - 0.5) - 0.5);
        float l = 1.0 - smoothstep(0.2 * fw, 1.4 * fw, d);
        l *= 1.0 - smoothstep(0.12, 0.3, fw); // fade where they crowd
        ink = mix(ink, uLine, 0.3 * l);
        diffuseColor.rgb = ink;
      }`)
})

const pageGroup = new THREE.Group()
stage.scene.add(pageGroup)

// ── link ──────────────────────────────────────────────────────────────────
const linkInks = dark
  ? [oklch(0.72, 0.17, 30), oklch(0.78, 0.14, 85), oklch(0.72, 0.15, 150), oklch(0.88, 0.02, 85)]
  : [oklch(0.55, 0.19, 28), oklch(0.62, 0.15, 75), oklch(0.5, 0.13, 155), oklch(0.3, 0.03, 260)]
const linkMats = linkInks.map((c, i) => s3Material(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }), s3u, 'tube', `link-${i}`))
const link = new THREE.Group()
stage.scene.add(link)


// ── workers: one slab of the grid each ────────────────────────────────────
const K = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1))
const workers = Array.from({ length: K }, () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }))
const slabMeshes = Array.from({ length: K }, () => {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), pageMat)
  m.frustumCulled = false
  pageGroup.add(m)
  return m
})

let gen = 0 // bumps on every change of singularity
let seq = 0
let ready = 0
let pending: (PageMesh | null)[] = []
let inFlight = false
let wantTheta = 0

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
let meshedKey = '' // what is on screen (θ, one/two, example): unchanged → no re-mesh
let pendingKey = ''

function request(): void {
  if (ready < K || inFlight) return
  const cap = s3.angle() !== 0
  const key = `${gen}|${wantTheta}|${both}|${cap}`
  if (key === meshedKey) return
  pendingKey = key
  inFlight = true
  seq++
  pending = new Array(K).fill(null)
  const theta = 2 * Math.PI * wantTheta
  for (const w of workers) w.postMessage({ type: 'extract', theta, both, cap, seq, gen })
}

workers.forEach((w, k) => {
  w.onmessage = (ev) => {
    const d = ev.data
    if (d.gen !== gen) return
    if (d.type === 'ready') { ready++; request(); return }
    if (d.type === 'mesh' && d.seq === seq) {
      pending[k] = d.mesh
      if (pending.every(Boolean)) {
        // swap all slabs at once
        pending.forEach((m, j) => {
          slabMeshes[j].geometry.dispose()
          slabMeshes[j].geometry = geometryOf(m!)
        })
        inFlight = false
        meshedKey = pendingKey
        request()
      }
    }
  }
})

// ── chrome ────────────────────────────────────────────────────────────────
const note = addNote()
const bar = addBar()
// the singularity: a native select in the bar's pill style
const css = document.createElement('style')
css.textContent = `
  .g-select { -webkit-appearance: none; appearance: none; border: 0; font: inherit; color: inherit; max-width: 56vw;
    padding: 6px 24px 6px 10px; border-radius: 999px; cursor: pointer; background-color: transparent;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
    background-position: calc(100% - 12px) 54%, calc(100% - 8px) 54%; background-size: 4px 4px; background-repeat: no-repeat; }
  .g-select:focus-visible { outline: 1px solid currentColor; }
  .g-select option { color: #2c2c2c; background: #f7f5f0; }`
document.head.appendChild(css)
const select = document.createElement('select')
select.className = 'g-select'
select.setAttribute('aria-label', 'singularity')
for (const s of SINGULARITIES) select.appendChild(Object.assign(document.createElement('option'), { value: s.id, textContent: s.label }))
select.onchange = () => setSingularity(SINGULARITIES.find((s) => s.id === select.value)!)
bar.appendChild(select)
addSep(bar)
const pickPages = addChips(bar, [{ label: 'one page', value: false }, { label: 'two', value: true }], (v) => {
  both = v; seq++; inFlight = false; meshedKey = ''; note.innerHTML = describe(current.id); request()
})
pickPages(both ? 1 : 0)
addSep(bar)
const play = document.createElement('button')
play.className = 'g-play'
bar.appendChild(play)
bar.appendChild(Object.assign(document.createElement('span'), { className: 'g-label', textContent: 'θ' }))
const scrub = document.createElement('input')
scrub.type = 'range'; scrub.className = 'g-range'
scrub.min = '0'; scrub.max = '1'; scrub.step = '0.001'
bar.appendChild(scrub)

let playing = FROZEN === null
let turns = FROZEN ?? 0.12
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => { playing = !playing; syncPlay() }
scrub.oninput = () => { playing = false; syncPlay(); turns = Number(scrub.value) }
syncPlay()

function describe(id: string): string {
  const { mu, r } = FACTS[id]
  if (both) return `pages θ and θ + π: a closed surface of genus ${mu}<span>Milnor number ${mu}</span>`
  const g = (mu - r + 1) / 2
  const bd = r === 1 ? 'one boundary circle' : `${r} boundary circles`
  return `each page: genus ${g}, ${bd}<span>Milnor number ${mu}</span>`
}

let current = SINGULARITIES[0]

function setSingularity(spec: SingularitySpec): void {
  current = spec
  select.value = spec.id
  gen++; ready = 0; inFlight = false
  for (const m of slabMeshes) { m.geometry.dispose(); m.geometry = new THREE.BufferGeometry() }
  if (params.has('eps')) spec.eps = Number(params.get('eps'))
  meshedKey = ''
  workers.forEach((w, k) => w.postMessage({ type: 'init', id: spec.id, eps: spec.eps, n: N, k, K, gen }))
  for (const c of link.children) (c as THREE.Mesh).geometry.dispose()
  link.clear()
  spec.branches.forEach((_, k) => {
    const m = new THREE.Mesh(s3TubeGeometry(branchCurve4(spec, k), 0.032, 14), linkMats[k % linkMats.length])
    m.frustumCulled = false
    link.add(m)
  })
  s3u.uClip.value = (spec.clipR ** 2 - 1) / (spec.clipR ** 2 + 1)
  note.innerHTML = describe(spec.id)
  stage.frame(spec.frame, { azimuth: spec.view[0], elevation: spec.view[1], fill: window.innerHeight < 500 ? 0.74 : 0.9 }) // short landscape screens: leave room for the bar
  if (FROZEN !== null) stage.controls.autoRotate = false
}

// turning S³ (a uniform: no re-meshing)
addSep(bar)
let s3dirty = true
const s3 = s3Toggle(bar, () => { s3dirty = true })
if (params.has('s3')) s3.set(Number(params.get('s3')))

const init = SINGULARITIES.find((s) => s.id === params.get('f')) ?? SINGULARITIES[0]
setSingularity(init)

stage.onFrame((dt) => {
  if (s3.step(dt) || s3dirty) { setRot(s3u, rot4(s3.angle())); s3dirty = false }
  if (playing) turns = (turns + dt / TURN_SECONDS) % 1
  scrub.value = String(turns)
  wantTheta = turns
  request()
})
