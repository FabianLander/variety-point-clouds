/**
 * milnor-fibration — the pages F_θ = {f/|f| = e^{iθ}} of f = zᵃ + wᵇ on S³,
 * turning around the link as θ goes once round the circle.
 *
 * Each page is meshed exactly (see ../_gallery/brieskorn.ts) and the turning is
 * the circle action (z, w) ↦ (e^{iθ/a} z, e^{iθ/b} w), applied with the
 * stereographic projection in the vertex shader. The dark curve drawn on the
 * page is its spine, the bipartite graph K_{a,b} (s ∈ [0,1] on every sheet).
 * Pages pass through the projection pole, i.e. out to infinity, so the
 * picture is cut at a sphere.
 *
 * `?look=dark`, `?ab=3,4` picks the singularity, `?theta=<turns>` freezes θ.
 */
import * as THREE from 'three'

import { clipFor, fiberGeometry, fiberMesh, gcd, linkComponents, makePageUniforms, pageMaterial, tubeThrough } from '../_gallery/brieskorn'
import { addBar, addChips, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const FROZEN = params.has('theta') ? Number(params.get('theta')) : null

const PAIRS: [number, number][] = [[2, 2], [2, 3], [2, 5], [3, 4], [3, 5]]
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const fLabel = (a: number, b: number) => `z${SUP[a]} + w${SUP[b]}`

const CLIP_R = 3.1
const TURN_SECONDS = 16

installHouseStyle(LOOK)

const stage = makeStage(LOOK)
const dark = LOOK === 'dark'

// ── inks ──────────────────────────────────────────────────────────────────
const uniforms = makePageUniforms(2, 3)
uniforms.uInkA.value = dark ? oklch(0.62, 0.17, 245) : oklch(0.52, 0.17, 245)
uniforms.uInkB.value = dark ? oklch(0.72, 0.16, 25) : oklch(0.64, 0.17, 30)
uniforms.uBack.value = dark ? oklch(0.78, 0.05, 80) : oklch(0.9, 0.035, 85)
uniforms.uLine.value = dark ? oklch(0.18, 0.01, 250) : oklch(0.2, 0.02, 250)
uniforms.uClip.value = clipFor(CLIP_R)
uniforms.uLines.value.set(4, 7)

const pageMat = pageMaterial(uniforms)
const page = new THREE.Mesh(new THREE.BufferGeometry(), pageMat)
page.frustumCulled = false
stage.scene.add(page)

const knotMat = new THREE.MeshPhysicalMaterial({
  color: dark ? oklch(0.86, 0.03, 85) : oklch(0.25, 0.02, 260), roughness: 0.35, clearcoat: 0.4,
})
const knot = new THREE.Group()
stage.scene.add(knot)

// ── chrome ────────────────────────────────────────────────────────────────
const note = addNote()
const bar = addBar()
const pick = addChips(bar, PAIRS.map(([a, b]) => ({ label: fLabel(a, b), value: [a, b] as [number, number] })), (ab) => setPair(ab))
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
let turns = 0 // θ / 2π
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => { playing = !playing; syncPlay() }
scrub.oninput = () => { playing = false; syncPlay(); turns = Number(scrub.value) }
syncPlay()

function describe(a: number, b: number): string {
  const d = gcd(a, b)
  const mu = (a - 1) * (b - 1)
  const genus = (mu - d + 1) / 2
  const surf = genus === 0 ? (d === 2 ? 'an annulus' : 'a disk') : `genus ${genus}, ${d === 1 ? 'one boundary circle' : `${d} boundary circles`}`
  return `each page: ${surf}<span>spine K<sub>${a},${b}</sub>, Milnor number ${mu}</span>`
}

function setPair([a, b]: [number, number]): void {
  pick(PAIRS.findIndex(([x, y]) => x === a && y === b))
  const m = fiberMesh(a, b, a * b > 10 ? 34 : 44, 141)
  page.geometry.dispose()
  page.geometry = fiberGeometry(m)
  uniforms.uAB.value.set(a, b)
  for (const c of knot.children) (c as THREE.Mesh).geometry.dispose()
  knot.clear()
  for (const comp of linkComponents(a, b)) knot.add(new THREE.Mesh(tubeThrough(comp, 0.04), knotMat))
  note.innerHTML = describe(a, b)
}

// Open on the trefoil, on a page that stays well away from the projection pole.
const init = params.get('ab')?.split(',').map(Number) as [number, number] | undefined
setPair(init && init.length === 2 && PAIRS.some(([x, y]) => x === init[0] && y === init[1]) ? init : [2, 3])
turns = FROZEN ?? 0.08
stage.frame(2.7, { azimuth: 0.5, elevation: 0.5, fill: 0.86 })
if (FROZEN !== null) stage.controls.autoRotate = false

stage.onFrame((dt) => {
  if (playing) turns = (turns + dt / TURN_SECONDS) % 1
  scrub.value = String(turns)
  uniforms.uTheta.value = 2 * Math.PI * turns
})
