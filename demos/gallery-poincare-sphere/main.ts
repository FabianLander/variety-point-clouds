/**
 * gallery-poincare-sphere — the link of the E₈ singularity x² + y³ + z⁵ = 0,
 * K = V ∩ S⁵ ⊂ C³ (the Poincaré homology sphere), seen through a moving slice.
 *
 * Fix one coordinate, say x = c. Then K ∩ {x = c} is the curve
 *     y³ + z⁵ = −c²   on the 3-sphere   |y|² + |z|² = ρ² = 1 − |c|²,
 * which we rescale to the unit 3-sphere and draw by stereographic projection.
 * As |c| runs from 0 to its maximum the slices sweep out the part of K with
 * x ≥ 0 real; slices with the same |c| differ by the unitary map
 * (x, y, z) ↦ (t¹⁵x, t¹⁰y, t⁶z), so |c| is the only parameter. At c = 0 the
 * slice is the circle K ∩ {x = 0}, the (3, 5) torus knot, which is the
 * exceptional Seifert fibre of order 2. Likewise y = c starts from the (2, 5)
 * torus knot (order 3) and z = c from the trefoil (order 5).
 *
 * The slices are exact, not sampled. Write the remaining coordinates (v, w)
 * with exponents p < q and W = −c^e. With a = |v|, b = |w| = √(ρ² − a²) the
 * equation vᵖ + w^q = W says the three complex numbers aᵖe^{iθ₁}, b^q e^{iθ₂}
 * and −W close up into a triangle; this fixes θ₁, θ₂ (up to reflection) on the
 * a-intervals where the triangle inequality holds, and then v, w up to the
 * p-th and q-th roots of unity. Each (reflection, root, root, interval) is an
 * arc; the arcs join at degenerate triangles into closed curves.
 *
 * Stereographic projection is from the point (v, w) = (1, 0), which no slice
 * meets; the rotations w ↦ e^{2πik/q}w, symmetries of every slice, fix that
 * pole and appear as a q-fold rotation about the vertical axis.
 *
 * `?look=dark`, `?slice=x|y|z`, `?r=<fraction of the maximum>` freezes |c|.
 */
import * as THREE from 'three'

import { evaluate } from '../../src/math/polynomial'
import { cAbs } from '../../src/math/complex'
import { SING_E8_C3 } from '../../src/examples/singularities'
import { NAME, project, sliceLoops, slicing, type Slicing } from './slices'
import { addBar, addChips, addNote, addSep, installHouseStyle, lookFromUrl, makeStage, oklch } from '../_gallery/house'

const params = new URLSearchParams(location.search)
const LOOK = lookFromUrl()
const dark = LOOK === 'dark'
const FROZEN = params.has('r') ? Math.min(1, Math.max(0, Number(params.get('r')))) : null

const ORDER = [2, 3, 5] // order of the exceptional fibre {coordinate = 0}
const KNOT = ['(3, 5) torus knot', '(2, 5) torus knot', 'trefoil']
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const SWEEP_SECONDS = 26 // 0 → max → 0

installHouseStyle(LOOK)
const stage = makeStage(LOOK)

// ── a tube through closed polylines, rebuilt in place every frame ──────────

const RADIAL = 12
const MAX_RINGS = 14000
const tubeGeom = new THREE.BufferGeometry()
const tPos = new Float32Array(MAX_RINGS * (RADIAL + 1) * 3)
const tNor = new Float32Array(MAX_RINGS * (RADIAL + 1) * 3)
const tIdx = new Uint32Array(MAX_RINGS * RADIAL * 6)
tubeGeom.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage))
tubeGeom.setAttribute('normal', new THREE.BufferAttribute(tNor, 3).setUsage(THREE.DynamicDrawUsage))
tubeGeom.setIndex(new THREE.BufferAttribute(tIdx, 1).setUsage(THREE.DynamicDrawUsage))

const TUBE_R = 0.03
const SPACING = 0.011

function buildTubes(loops: Float64Array[]): void {
  let ring = 0, nIdx = 0
  // project, then resample each loop at roughly even arc length
  const projected = loops.map((L) => {
    const n = L.length / 4, P = new Float64Array(3 * n)
    for (let k = 0; k < n; k++) project(L, 4 * k, P, 3 * k)
    return P
  })
  let total = 0
  const lens = projected.map((P) => {
    const n = P.length / 3
    let len = 0
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n
      len += Math.hypot(P[3 * m] - P[3 * k], P[3 * m + 1] - P[3 * k + 1], P[3 * m + 2] - P[3 * k + 2])
    }
    total += len
    return len
  })
  const ds = Math.max(SPACING, total / (MAX_RINGS - 8 * loops.length))
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), Tp = new THREE.Vector3(), tmp = new THREE.Vector3()
  projected.forEach((P, li) => {
    const n = P.length / 3
    const M = Math.max(8, Math.round(lens[li] / ds))
    if (lens[li] < 1e-4) return
    // resample
    const S = new Float64Array(3 * M)
    let k = 0, acc = 0
    for (let m = 0; m < M; m++) {
      const target = (m * lens[li]) / M
      for (;;) {
        const k1 = (k + 1) % n
        const seg = Math.hypot(P[3 * k1] - P[3 * k], P[3 * k1 + 1] - P[3 * k + 1], P[3 * k1 + 2] - P[3 * k + 2])
        if (acc + seg >= target || k >= n - 1) {
          const t = seg > 0 ? Math.min(1, Math.max(0, (target - acc) / seg)) : 0
          for (let c = 0; c < 3; c++) S[3 * m + c] = P[3 * k + c] + t * (P[3 * k1 + c] - P[3 * k + c])
          break
        }
        acc += seg; k++
      }
    }
    const tangent = (m: number, out: THREE.Vector3) => {
      const a = ((m - 1 + M) % M) * 3, b = ((m + 1) % M) * 3
      return out.set(S[b] - S[a], S[b + 1] - S[a + 1], S[b + 2] - S[a + 2]).normalize()
    }
    // parallel transport, then spread the closing twist evenly
    const normals: THREE.Vector3[] = []
    tangent(0, T)
    N.set(1, 0, 0); if (Math.abs(T.x) > 0.9) N.set(0, 1, 0)
    N.addScaledVector(T, -N.dot(T)).normalize()
    normals.push(N.clone())
    Tp.copy(T)
    for (let m = 1; m <= M; m++) {
      tangent(m % M, T)
      tmp.crossVectors(Tp, T)
      const s = tmp.length()
      if (s > 1e-9) { tmp.divideScalar(s); N.applyAxisAngle(tmp, Math.asin(Math.min(1, s)) * (Tp.dot(T) < 0 ? -1 : 1)) }
      N.addScaledVector(T, -N.dot(T)).normalize()
      normals.push(N.clone())
      Tp.copy(T)
    }
    tangent(0, T)
    const n0 = normals[0], nM = normals[M]
    let twist = Math.acos(Math.min(1, Math.max(-1, n0.dot(nM))))
    if (tmp.crossVectors(nM, n0).dot(T) < 0) twist = -twist
    const base = ring
    for (let m = 0; m < M; m++) {
      tangent(m, T)
      N.copy(normals[m]).applyAxisAngle(T, (twist * m) / M)
      B.crossVectors(T, N)
      for (let r = 0; r <= RADIAL; r++) {
        const ang = (2 * Math.PI * r) / RADIAL, cs = Math.cos(ang), sn = Math.sin(ang)
        const nx = cs * N.x + sn * B.x, ny = cs * N.y + sn * B.y, nz = cs * N.z + sn * B.z
        const o = 3 * (ring * (RADIAL + 1) + r)
        tNor[o] = nx; tNor[o + 1] = ny; tNor[o + 2] = nz
        tPos[o] = S[3 * m] + TUBE_R * nx; tPos[o + 1] = S[3 * m + 1] + TUBE_R * ny; tPos[o + 2] = S[3 * m + 2] + TUBE_R * nz
      }
      ring++
    }
    for (let m = 0; m < M; m++) {
      const r0 = base + m, r1 = base + ((m + 1) % M)
      for (let r = 0; r < RADIAL; r++) {
        const a = r0 * (RADIAL + 1) + r, b = r1 * (RADIAL + 1) + r
        tIdx[nIdx++] = a; tIdx[nIdx++] = a + 1; tIdx[nIdx++] = b
        tIdx[nIdx++] = a + 1; tIdx[nIdx++] = b + 1; tIdx[nIdx++] = b
      }
    }
  })
  tubeGeom.setDrawRange(0, nIdx)
  for (const name of ['position', 'normal'] as const) {
    const at = tubeGeom.getAttribute(name) as THREE.BufferAttribute
    at.clearUpdateRanges(); at.addUpdateRange(0, ring * (RADIAL + 1) * 3); at.needsUpdate = true
  }
  const ix = tubeGeom.getIndex()!
  ix.clearUpdateRanges(); ix.addUpdateRange(0, nIdx); ix.needsUpdate = true
}

const INKS = dark
  ? [oklch(0.72, 0.17, 25), oklch(0.72, 0.14, 250), oklch(0.76, 0.15, 150)]
  : [oklch(0.52, 0.17, 24), oklch(0.46, 0.15, 258), oklch(0.5, 0.13, 155)]
// drawn after the dust (which writes no depth), so the current slice is never veiled by its neighbours
const tubeMat = new THREE.MeshPhysicalMaterial({ color: INKS[0], roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, transparent: true, opacity: 1 })
const tube = new THREE.Mesh(tubeGeom, tubeMat)
tube.frustumCulled = false
tube.renderOrder = 2
stage.scene.add(tube)


// the sweep so far / still to come: every slice 0 ≤ |c| ≤ max, as faint dust (the part of K with c ≥ 0 real)
const dustMat = new THREE.PointsMaterial({ size: dark ? 1.6 : 1.4, sizeAttenuation: false, transparent: true, opacity: dark ? 0.2 : 0.42, depthWrite: false })
const dust = new THREE.Points(new THREE.BufferGeometry(), dustMat)
dust.frustumCulled = false
dust.renderOrder = 1
stage.scene.add(dust)
const sweepCentre = new THREE.Vector3()
let sweepRadius = 2
function buildDust(s: Slicing, ink: THREE.Color): void {
  const pos: number[] = []
  const P = new Float64Array(3)
  const STEPS = 180, GAP = 0.026
  for (let n = 1; n < STEPS; n++) {
    for (const L of sliceLoops(s, (n / STEPS) * s.rMax, 40)) {
      // points evenly spaced along the projected curve
      const m = L.length / 4
      let carry = 0, px = 0, py = 0, pz = 0
      for (let k = 0; k <= m; k++) {
        project(L, 4 * (k % m), P, 0)
        if (k > 0) {
          const seg = Math.hypot(P[0] - px, P[1] - py, P[2] - pz)
          let t = GAP - carry
          while (t <= seg) {
            const u = t / seg
            pos.push(px + u * (P[0] - px), py + u * (P[1] - py), pz + u * (P[2] - pz))
            t += GAP
          }
          carry = seg - (t - GAP)
        }
        px = P[0]; py = P[1]; pz = P[2]
      }
    }
  }
  dust.geometry.dispose()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  dust.geometry = g
  const bg = new THREE.Color(dark ? 0x1e1d1b : 0xf7f5f0).convertSRGBToLinear()
  dustMat.color.copy(ink).lerp(bg, dark ? 0.55 : 0.4)
  // bounding sphere of the whole sweep, for framing
  const box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)
  box.getCenter(sweepCentre)
  sweepRadius = 0
  for (let k = 0; k < pos.length; k += 3) sweepRadius = Math.max(sweepRadius, Math.hypot(pos[k] - sweepCentre.x, pos[k + 1] - sweepCentre.y, pos[k + 2] - sweepCentre.z))
}

// ── chrome ────────────────────────────────────────────────────────────────

const note = addNote()
const bar = addBar()
const pick = addChips(bar, NAME.map((nm, i) => ({ label: `${nm} = c`, value: i })), (i) => setSlicing(i))
addSep(bar)
const play = document.createElement('button')
play.className = 'g-play'
bar.appendChild(play)
bar.appendChild(Object.assign(document.createElement('span'), { className: 'g-label', textContent: '|c|' }))
const scrub = document.createElement('input')
scrub.type = 'range'; scrub.className = 'g-range'
scrub.min = '0'; scrub.max = '1'; scrub.step = '0.001'
bar.appendChild(scrub)

let S = slicing(0)
let playing = FROZEN === null
let phase = 0.218 // sweep position in [0,1): |c| = rMax · (1 − cos 2π·phase)/2; starts near 0.4 · rMax
let frac = FROZEN ?? (1 - Math.cos(2 * Math.PI * phase)) / 2
let shown = -1
const syncPlay = () => { play.textContent = playing ? '❚❚' : '▶' }
play.onclick = () => {
  playing = !playing
  if (playing) phase = Math.acos(1 - 2 * frac) / (2 * Math.PI)
  syncPlay()
}
scrub.oninput = () => { playing = false; syncPlay(); frac = Number(scrub.value) }
syncPlay()

function setSlicing(i: number): void {
  pick(i)
  S = slicing(i)
  tubeMat.color.copy(INKS[i])
  buildDust(S, INKS[i])
  shown = -1
  reframe()
}

// depth: the far side of the picture recedes into the paper
const fog = new THREE.Fog(new THREE.Color(dark ? 0x1e1d1b : 0xf7f5f0), 1, 10)
stage.scene.fog = fog
function fogTo(): void {
  const camDist = stage.camera.position.distanceTo(stage.controls.target)
  fog.near = camDist - 0.3 * sweepRadius
  fog.far = camDist + 3 * sweepRadius
}

// Keep the viewing direction, centre on the current sweep. Phones: lift the picture
// above the readout and the bar (portrait), or shrink it to clear the bar (landscape).
function reframe(): void {
  const w = window.innerWidth, h = window.innerHeight
  const portraitPhone = w < 640 && h > w, shortScreen = h < 560
  if (portraitPhone) stage.camera.setViewOffset(w, h, 0, Math.round(h * 0.09), w, h)
  else if (shortScreen) stage.camera.setViewOffset(w, h, 0, Math.round(h * 0.08), w, h)
  else stage.camera.clearViewOffset()
  const d = stage.camera.position.clone().sub(stage.controls.target)
  const az = d.lengthSq() > 0 ? Math.atan2(d.x, d.z) : 0.4
  const el = d.lengthSq() > 0 ? Math.asin(d.y / d.length()) : 0.85
  stage.frame(sweepRadius, { azimuth: az, elevation: el, fill: shortScreen ? 0.8 : 1.0, target: sweepCentre.clone() })
  fogTo()
}
window.addEventListener('resize', reframe)

const fmt = (x: number) => x.toFixed(2)

function show(f: number): void {
  if (f === shown) return
  shown = f
  const r = f * S.rMax
  buildTubes(sliceLoops(S, r))
  const c = S.v, w = S.w, nm = NAME[S.i]
  const sphere = `|${c}|² + |${w}|² = 1 − |c|²`
  if (r < 5e-4) {
    note.innerHTML = `${nm} = 0<span>the exceptional fibre of order ${ORDER[S.i]},</span><span>a ${KNOT[S.i]}</span>`
  } else if (f > 0.9995) {
    note.innerHTML = `${nm} = ${fmt(r)}<span>the slice shrinks to ${S.p} points</span>`
  } else {
    note.innerHTML = `${nm} = ${fmt(r)}<span>${c}${SUP[S.p]} + ${w}${SUP[S.q]} = −${nm === 'x' ? 'c²' : nm === 'y' ? 'c³' : 'c⁵'}</span><span>on the 3-sphere ${sphere}</span>`
  }
}

stage.camera.position.set(0, 0, 0) // first setSlicing uses the default direction
const init = ['x', 'y', 'z'].indexOf(params.get('slice') ?? 'x')
setSlicing(init < 0 ? 0 : init)
if (FROZEN !== null) stage.controls.autoRotate = false
stage.controls.autoRotateSpeed = 0.3

stage.onFrame((dt) => {
  if (playing) {
    phase = (phase + dt / SWEEP_SECONDS) % 1
    frac = (1 - Math.cos(2 * Math.PI * phase)) / 2
  }
  scrub.value = String(frac)
  show(Math.round(frac * 2000) / 2000)
})

// sanity check against the repo's polynomial: every drawn point lies on x² + y³ + z⁵ = 0, |·| = 1
{
  let worst = 0
  for (let i = 0; i < 3; i++) {
    const s = slicing(i)
    for (const f of [0, 0.37, 0.81]) {
      const r = f * s.rMax, rho = Math.sqrt(1 - r * r)
      for (const L of sliceLoops(s, r, 20)) {
        for (let k = 0; k < L.length; k += 12) {
          const pt = [{ re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }]
          const [j, kk] = [0, 1, 2].filter((m) => m !== i)
          pt[i] = { re: r, im: 0 }
          pt[j] = { re: rho * L[k], im: rho * L[k + 1] }
          pt[kk] = { re: rho * L[k + 2], im: rho * L[k + 3] }
          worst = Math.max(worst, cAbs(evaluate(SING_E8_C3.F, pt)))
        }
      }
    }
  }
  console.log(`[poincare-sphere] max |x² + y³ + z⁵| on drawn slices: ${worst.toExponential(2)}`)
}
