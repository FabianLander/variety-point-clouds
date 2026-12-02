/**
 * singularity-link — the link of a plane curve singularity: f = 0 meets a small
 * 3-sphere about the origin in a knot or link, shown by stereographic projection.
 *
 * The catalogue is in links.ts (checked by verify.ts). For zᵃ + wᵇ the modulus
 * |z| is pinned at r₁ on the link, so the link lies on the torus |z| = r₁, where
 * it is the line aα − bβ = π of the angles α = arg z, β = arg w. That torus is
 * drawn, with its two core circles (z = 0, the vertical axis through infinity,
 * and w = 0, the ring). For the two satellites of the trefoil the torus drawn is
 * the one around the trefoil that the link lies on. Other links get no surface.
 *
 * `?look=dark`, `?f=<id>` picks the singularity (ids in links.ts; `?ab=3,4` still works).
 */
import * as THREE from 'three'

import { project, projectNormal, tubeThrough, linkRadii } from '../_gallery/brieskorn'
import { addBar, addNote, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'
import { LINKS, type LinkEntry } from './links'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'

installHouseStyle(LOOK)

const stage = makeStage(LOOK)

// ── the torus |z| = r₁ that carries a torus link ──────────────────────────

function torusGeometry(r1: number, r2: number, nu = 256, nv = 128): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = []
  const P = new THREE.Vector3(), N = new THREE.Vector3()
  for (let j = 0; j <= nv; j++) {
    const beta = (2 * Math.PI * j) / nv
    for (let i = 0; i <= nu; i++) {
      const alpha = (2 * Math.PI * i) / nu
      const p = [r1 * Math.cos(alpha), r1 * Math.sin(alpha), r2 * Math.cos(beta), r2 * Math.sin(beta)]
      const n = [r2 * Math.cos(alpha), r2 * Math.sin(alpha), -r1 * Math.cos(beta), -r1 * Math.sin(beta)]
      project(p, P); projectNormal(p, n, N)
      pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z); uv.push(i / nu, j / nv)
    }
  }
  return indexed(pos, nor, uv, nu, nv)
}

/** The torus around a satellite's companion: (φ, θ) ↦ point of S³, projected; uv = (φ, θ)/2π. */
function satelliteGeometry(point: NonNullable<LinkEntry['satellite']>['point'], nu = 600, nv = 48): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = []
  const P = new THREE.Vector3()
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    project(point((2 * Math.PI * i) / nu, (2 * Math.PI * j) / nv), P)
    pos.push(P.x, P.y, P.z); uv.push(i / nu, j / nv)
  }
  const g = indexed(pos, null, uv, nu, nv)
  g.computeVertexNormals()
  return g
}

function indexed(pos: number[], nor: number[] | null, uv: number[], nu: number, nv: number): THREE.BufferGeometry {
  const idx: number[] = []
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * (nu + 1) + i
    idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/** Hairline lattice: 4b lines across u and 4a across v, so a curve winding (b, a) crosses the cells corner to corner. */
function latticeTexture(a: number, b: number): THREE.CanvasTexture {
  const S = 2048
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = dark ? '#3a3936' : '#ffffff'
  ctx.fillRect(0, 0, S, S)
  ctx.strokeStyle = dark ? 'rgba(230,226,218,0.35)' : 'rgba(44,44,44,0.35)'
  ctx.lineWidth = 3
  const na = 4 * b, nb = 4 * a
  for (let i = 0; i <= na; i++) { const x = (i / na) * S; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke() }
  for (let j = 0; j <= nb; j++) { const y = (j / nb) * S; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke() }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

const torusMat = new THREE.MeshPhysicalMaterial({
  color: dark ? oklch(0.7, 0.05, 245) : oklch(0.86, 0.06, 245),
  roughness: 0.45, clearcoat: 0.2, transparent: true, opacity: dark ? 0.36 : 0.38,
  side: THREE.DoubleSide, depthWrite: false,
})
const torus = new THREE.Mesh(new THREE.BufferGeometry(), torusMat)
torus.renderOrder = 2

const knotInks = dark
  ? [oklch(0.72, 0.17, 30), oklch(0.74, 0.15, 85), oklch(0.7, 0.15, 150), oklch(0.7, 0.14, 300)]
  : [oklch(0.55, 0.19, 28), oklch(0.6, 0.15, 75), oklch(0.5, 0.13, 160), oklch(0.5, 0.15, 300)]
const knotMats = knotInks.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }))
const knot = new THREE.Group()

// core circles of the torus: w = 0 (the ring) and z = 0 (the vertical axis, through infinity)
const coreMat = new THREE.MeshStandardMaterial({ color: dark ? 0x9a9894 : 0x8a8781, roughness: 0.8 })
const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 256), coreMat)
ring.rotation.x = Math.PI / 2
const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2 * 1.9, 8), coreMat)
// z = 0 as a component of the link (z(z² + w³)): the same axis, in the link's ink
const axisLink = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2 * 2.05, 16), knotMats[1])

stage.scene.add(knot, ring, axis, axisLink, torus)

// ── chrome: the function, and a label naming the link ─────────────────────

const note = addNote()
const bar = addBar()
const css = document.createElement('style')
css.textContent = `
  .g-select { -webkit-appearance: none; appearance: none; border: 0; font: inherit; color: inherit; max-width: 80vw;
    padding: 6px 24px 6px 10px; border-radius: 999px; cursor: pointer; background-color: transparent;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
    background-position: calc(100% - 12px) 54%, calc(100% - 8px) 54%; background-size: 4px 4px; background-repeat: no-repeat; }
  .g-select:focus-visible { outline: 1px solid currentColor; }
  .g-select option { color: #2c2c2c; background: #f7f5f0; }
  .g-bar { flex-wrap: nowrap; width: auto; }`
document.head.appendChild(css)
const select = document.createElement('select')
select.className = 'g-select'
select.setAttribute('aria-label', 'singularity')
for (const e of LINKS) select.appendChild(Object.assign(document.createElement('option'), { value: e.id, textContent: `${e.f} = 0` }))
select.onchange = () => setLink(LINKS.find((e) => e.id === select.value)!)
bar.appendChild(select)

// ── switching ─────────────────────────────────────────────────────────────

const box = new THREE.Box3()
const TORUS_FRAME = 2.2 // every torus link sits on the same torus: keep one scale for all of them

function setLink(e: LinkEntry): void {
  select.value = e.id
  const comps = e.components()

  // size of the picture, for the camera and the tube radius
  box.makeEmpty()
  const P = new THREE.Vector3()
  for (const c of comps) for (let i = 0; i < c.length; i += 4) box.expandByPoint(project(c.subarray(i, i + 4), P))
  const centre = e.torus ? new THREE.Vector3() : box.getCenter(new THREE.Vector3())
  // the torus links' bounding spheres are ≈ 2.6–3.1 against TORUS_FRAME: frame the others at the same ratio
  const R = e.torus ? TORUS_FRAME : 0.84 * box.getBoundingSphere(new THREE.Sphere()).radius
  // satellites: thinner, so the torus around the companion (minor radius 0.03–0.25 in the picture) shows
  const tubeR = e.satellite ? 0.02 : 0.05 * (R / TORUS_FRAME)

  for (const c of knot.children) (c as THREE.Mesh).geometry.dispose()
  knot.clear()
  comps.forEach((c, k) => knot.add(new THREE.Mesh(tubeThrough(c, tubeR, Math.max(1200, c.length / 2), 16), knotMats[k % knotMats.length])))

  torus.geometry.dispose()
  torusMat.map?.dispose()
  if (e.torus) {
    const [a, b] = e.torus
    torus.geometry = torusGeometry(...linkRadii(a, b))
    torusMat.map = latticeTexture(a, b)
  } else if (e.satellite) {
    torus.geometry = satelliteGeometry(e.satellite.point)
    torusMat.map = latticeTexture(e.satellite.winds[1], e.satellite.winds[0])
  } else {
    torus.geometry = new THREE.BufferGeometry()
    torusMat.map = null
  }
  torusMat.needsUpdate = true
  ring.visible = !!e.torus
  axis.visible = !!e.torus && !e.axis
  axisLink.visible = !!e.axis

  note.textContent = e.name
  stage.frame(R, { azimuth: e.view[0], elevation: e.view[1], fill: 0.86, target: centre })
  const url = new URL(location.href)
  url.searchParams.set('f', e.id); url.searchParams.delete('ab')
  history.replaceState(null, '', url)
}

const ab = params.get('ab')?.replace(',', '')
setLink(LINKS.find((e) => e.id === (params.get('f') ?? ab)) ?? LINKS.find((e) => e.id === '23')!)
