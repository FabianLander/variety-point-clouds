/**
 * closed-milnor-fiber — two opposite pages of the Milnor fibration of
 * f = zᵃ + wᵇ, arg f = θ and arg f = θ + π, meet along the link and close up
 * into one smooth closed surface {Im(e^{−iθ} f) = 0} ∩ S³.
 *
 * Each page retracts onto a wedge of μ = (a − 1)(b − 1) circles, so χ = 2(1 − μ)
 * and the closed surface has genus μ (the archived point-cloud versions of this
 * are 2026/seifert-surface-point-cloud and 2026/genus2). Pages are meshed
 * exactly (../_gallery/brieskorn.ts); θ turns the pair by the circle action.
 *
 * `?look=dark`, `?ab=2,5`, `?theta=<turns>` freezes the pair.
 */
import * as THREE from 'three'

import { clipFor, fiberGeometry, fiberMesh, gcd, linkComponents, makePageUniforms, pageMaterial, tubeThrough } from '../_gallery/brieskorn'
import { addBar, addChips, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'
const FROZEN = params.has('theta') ? Number(params.get('theta')) : null

const PAIRS: [number, number][] = [[2, 2], [2, 3], [2, 4], [2, 5], [3, 4]]
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const fLabel = (a: number, b: number) => `z${SUP[a]} + w${SUP[b]}`

const CLIP_R = 2.8
const TURN_SECONDS = 24

installHouseStyle(LOOK)

const stage = makeStage(LOOK)

function inks(u: ReturnType<typeof makePageUniforms>, hueA: number, hueB: number): void {
  u.uInkA.value = dark ? oklch(0.63, 0.17, hueA) : oklch(0.53, 0.17, hueA)
  u.uInkB.value = dark ? oklch(0.7, 0.15, hueB) : oklch(0.62, 0.16, hueB)
  // both sides of a page keep its ink (lighter behind): which side faces 'outward'
  // in the picture changes whenever the surface passes through the projection pole
  u.uBack.value = dark ? oklch(0.82, 0.07, (hueA + hueB) / 2) : oklch(0.9, 0.06, (hueA + hueB) / 2)
  u.uLine.value = dark ? oklch(0.18, 0.01, 250) : oklch(0.2, 0.02, 250)
  u.uClip.value = clipFor(CLIP_R)
  u.uLines.value.set(4, 7)
  u.uSpine.value = 0.7
  u.uBackMix.value = 0.3
}
const uA = makePageUniforms(2, 3), uB = makePageUniforms(2, 3)
inks(uA, 250, 205) // page θ: blue → teal
inks(uB, 25, 70)   // page θ + π: rose → amber

const pageA = new THREE.Mesh(new THREE.BufferGeometry(), pageMaterial(uA))
const pageB = new THREE.Mesh(new THREE.BufferGeometry(), pageMaterial(uB))
pageA.frustumCulled = pageB.frustumCulled = false
stage.scene.add(pageA, pageB)

const knotMat = new THREE.MeshPhysicalMaterial({ color: dark ? oklch(0.88, 0.02, 85) : oklch(0.25, 0.02, 260), roughness: 0.35, clearcoat: 0.4 })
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
// θ / 2π. After half a turn the pair is the same surface with its two pages swapped.
let half = 0
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => { playing = !playing; syncPlay() }
scrub.oninput = () => { playing = false; syncPlay(); half = Number(scrub.value) }
syncPlay()

function setPair([a, b]: [number, number]): void {
  pick(PAIRS.findIndex(([x, y]) => x === a && y === b))
  const m = fiberMesh(a, b, a * b > 10 ? 34 : 44, 141)
  const g = fiberGeometry(m)
  pageA.geometry.dispose()
  pageA.geometry = g
  pageB.geometry = g // same page, turned by π in the shader
  uA.uAB.value.set(a, b); uB.uAB.value.set(a, b)
  for (const c of knot.children) (c as THREE.Mesh).geometry.dispose()
  knot.clear()
  for (const comp of linkComponents(a, b)) knot.add(new THREE.Mesh(tubeThrough(comp, 0.022, 1000, 10), knotMat))
  const mu = (a - 1) * (b - 1), d = gcd(a, b)
  const pageGenus = (mu - d + 1) / 2
  const pageText = pageGenus === 0 ? (d === 2 ? 'two annuli' : 'two disks') : `two pages of genus ${pageGenus}`
  note.innerHTML = `a closed surface of genus ${mu}<span>${pageText}, glued along ${d === 1 ? 'the knot' : `${d} circles`}</span><span>genus = Milnor number (a − 1)(b − 1)</span>`
}

const init = params.get('ab')?.split(',').map(Number) as [number, number] | undefined
setPair(init && init.length === 2 && PAIRS.some(([x, y]) => x === init[0] && y === init[1]) ? init : [2, 3])
half = FROZEN ?? 0.25
stage.frame(2.75, { azimuth: 0.5, elevation: 0.45, fill: 0.88 })
if (FROZEN !== null) stage.controls.autoRotate = false

stage.onFrame((dt) => {
  if (playing) half = (half + dt / TURN_SECONDS) % 1
  scrub.value = String(half)
  uA.uTheta.value = 2 * Math.PI * half
  uB.uTheta.value = 2 * Math.PI * half + Math.PI
})
