/**
 * House style for gallery demos (stevejtrettel.site), adapted from
 * elliptic-curve-viz/demos/_gallery/house.ts. Same palette, type, title block
 * and pill bar; the studio is rebuilt here in plain three.js (gradient
 * environment, soft key + fill, ACES) since this repo has no studio module.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export type Look = 'paper' | 'dark'

export const lookFromUrl = (): Look => (new URLSearchParams(location.search).get('look') === 'dark' ? 'dark' : 'paper')

const PALETTE = {
  paper: { bg: '#f7f5f0', ink: '#2c2c2c', secondary: '#6b6b6b', accent: '#3d5a80', border: '#ddd9d2', card: 'rgba(247,245,240,0.8)', onAccent: '#fff' },
  dark: { bg: '#1e1d1b', ink: '#d5d3cf', secondary: '#9a9894', accent: '#7a9abb', border: '#383735', card: 'rgba(30,29,27,0.72)', onAccent: '#1e1d1b' },
}

export const palette = (look: Look) => PALETTE[look]

/** Fonts, base CSS, and the shared component classes (.g-title, .g-bar, .g-chip, …). */
export function installHouseStyle(look: Look): void {
  const p = palette(look)
  const fonts = document.createElement('link')
  fonts.rel = 'stylesheet'
  fonts.href = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=IBM+Plex+Sans:wght@400;500&display=swap'
  document.head.appendChild(fonts)

  const css = document.createElement('style')
  css.textContent = `
    body { margin: 0; overflow: hidden; background: ${p.bg}; }
    canvas { display: block; touch-action: none; }
    .g-title { position: fixed; left: 28px; top: 24px; color: ${p.ink}; pointer-events: none; }
    .g-title h1 { margin: 0; font: 500 22px/1.2 'EB Garamond', Georgia, serif; letter-spacing: 0.01em; }
    .g-title p { margin: 4px 0 0; font: italic 16px/1.35 'EB Garamond', Georgia, serif; color: ${p.secondary}; max-width: 34ch; }
    .g-card { background: ${p.card}; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid ${p.border}; }
    .g-bar { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%);
      display: flex; align-items: center; gap: 14px; padding: 8px 14px; border-radius: 999px;
      font: 400 13px/1 'IBM Plex Sans', 'Helvetica Neue', sans-serif; color: ${p.ink}; white-space: nowrap; }
    .g-chips { display: flex; gap: 2px; }
    .g-chip { border: 0; background: none; font: inherit; color: ${p.secondary}; padding: 6px 10px; border-radius: 999px; cursor: pointer; }
    .g-chip.on { color: ${p.onAccent}; background: ${p.accent}; }
    .g-sep { width: 1px; height: 18px; background: ${p.border}; }
    .g-play { width: 28px; height: 28px; border-radius: 50%; border: 1px solid ${p.border}; background: none; color: ${p.ink}; cursor: pointer; font-size: 11px; flex: none; }
    .g-range { -webkit-appearance: none; appearance: none; width: 160px; height: 2px; background: ${p.border}; outline: none; }
    .g-range::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%; background: ${p.accent}; cursor: pointer; }
    .g-range::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 50%; background: ${p.accent}; cursor: pointer; }
    .g-label { color: ${p.secondary}; font-size: 12px; }
    .g-readout { font: italic 17px/1.3 'EB Garamond', Georgia, serif; color: ${p.ink}; }
    .g-note { position: fixed; right: 28px; top: 26px; text-align: right; pointer-events: none;
      font: italic 17px/1.35 'EB Garamond', Georgia, serif; color: ${p.ink}; }
    .g-note span { display: block; color: ${p.secondary}; font-size: 15px; }
    @media (max-width: 640px) {
      .g-bar { flex-wrap: wrap; justify-content: center; border-radius: 16px; width: calc(100% - 32px); box-sizing: border-box; bottom: 16px; gap: 8px 12px; }
      .g-sep { display: none; }
      .g-title { left: 16px; top: 16px; right: 16px; }
      .g-title p { max-width: none; }
      .g-note { right: auto; left: 16px; top: auto; bottom: 150px; text-align: left; } }
  `
  document.head.appendChild(css)
}

export function addTitle(title: string, caption: string): void {
  const el = document.createElement('div')
  el.className = 'g-title'
  const h = document.createElement('h1')
  h.textContent = title
  const c = document.createElement('p')
  c.textContent = caption
  el.append(h, c)
  document.body.appendChild(el)
}

/** The bottom pill bar; append controls to it. */
export function addBar(): HTMLDivElement {
  const bar = document.createElement('div')
  bar.className = 'g-bar g-card'
  document.body.appendChild(bar)
  return bar
}

export function addChips<T>(bar: HTMLElement, items: { label: string; value: T }[], onPick: (v: T, i: number) => void): (i: number) => void {
  const wrap = document.createElement('div')
  wrap.className = 'g-chips'
  bar.appendChild(wrap)
  const chips = items.map((it, i) => {
    const b = document.createElement('button')
    b.className = 'g-chip'
    b.innerHTML = it.label
    b.onclick = () => { sync(i); onPick(it.value, i) }
    wrap.appendChild(b)
    return b
  })
  const sync = (i: number) => chips.forEach((c, k) => c.classList.toggle('on', k === i))
  return sync
}

export function addSep(bar: HTMLElement): void {
  bar.appendChild(Object.assign(document.createElement('div'), { className: 'g-sep' }))
}

/** A note in the top-right corner (a readout of the current choice). */
export function addNote(): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'g-note'
  document.body.appendChild(el)
  return el
}

/** OKLCH → linear-sRGB THREE.Color (for shader uniforms and material colours). */
export function oklch(L: number, C: number, hDeg: number): THREE.Color {
  const h = (hDeg * Math.PI) / 180
  const a = C * Math.cos(h), b = C * Math.sin(h)
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  const clamp = (x: number) => Math.min(1, Math.max(0, x))
  return new THREE.Color(clamp(r), clamp(g), clamp(bl)) // linear working space
}

/** Equirect gradient (top → bottom) used as a soft studio environment. */
function gradientEnvironment(top: THREE.Color, bottom: THREE.Color, exponent: number): THREE.DataTexture {
  const W = 64, H = 32
  const data = new Uint8Array(W * H * 4)
  for (let j = 0; j < H; j++) {
    const v = j / (H - 1) // 0 bottom … 1 top (flipY false → row 0 is bottom)
    const t = Math.pow(Math.max(0, Math.min(1, v)), 1 / exponent)
    const c = bottom.clone().lerp(top, t)
    for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 4
      data[k] = Math.round(c.r * 255); data[k + 1] = Math.round(c.g * 255); data[k + 2] = Math.round(c.b * 255); data[k + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, W, H)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

export interface Stage {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  /** Called every frame with dt (s). */
  onFrame: (cb: (dt: number) => void) => void
  /** Place the camera so a sphere of this radius fills the view. */
  frame: (radius: number, opts?: { azimuth?: number; elevation?: number; fill?: number; target?: THREE.Vector3 }) => void
}

/** Renderer, paper studio, orbit controls with a slow drift that stops on grab. */
export function makeStage(look: Look): Stage {
  const p = palette(look)
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = look === 'dark' ? 1.0 : 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  document.body.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(p.bg)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = look === 'dark'
    ? gradientEnvironment(new THREE.Color(0x5a5856), new THREE.Color(0x1a1918), 2)
    : gradientEnvironment(new THREE.Color(0xffffff), new THREE.Color(0xe8e4dc), 2)
  scene.environment = pmrem.fromEquirectangular(env).texture
  scene.environmentIntensity = look === 'dark' ? 0.7 : 0.6
  env.dispose()

  const key = new THREE.DirectionalLight(0xfff1e0, look === 'dark' ? 2.2 : 2.0)
  key.position.set(-1.4, 2.2, 1.4)
  const fill = new THREE.DirectionalLight(0xdde8ff, 0.8)
  fill.position.set(1.8, 1.4, 0.8)
  const rim = new THREE.DirectionalLight(0xffffff, 0.5)
  rim.position.set(0.2, -1.0, -1.6)
  const amb = new THREE.AmbientLight(0xffffff, 0.25)
  // Lights ride with the camera so the shading stays studio-like as it drifts.
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.02, 200)
  camera.add(key, fill, rim)
  scene.add(camera, amb)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.autoRotate = true
  controls.autoRotateSpeed = 0.45
  controls.addEventListener('start', () => { controls.autoRotate = false })

  const callbacks: ((dt: number) => void)[] = []
  let last = performance.now()
  const tick = (now: number) => {
    requestAnimationFrame(tick)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    for (const cb of callbacks) cb(dt)
    controls.update()
    renderer.render(scene, camera)
  }
  requestAnimationFrame(tick)

  let framed = { radius: 1, fill: 0.7 }
  const distanceFor = (radius: number, fillFrac: number) => {
    const vfov = (camera.fov * Math.PI) / 180
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
    const fov = Math.min(vfov, hfov)
    return radius / Math.sin((fov / 2) * fillFrac)
  }
  const frame: Stage['frame'] = (radius, opts = {}) => {
    framed = { radius, fill: opts.fill ?? 0.7 }
    const az = opts.azimuth ?? 0.6, el = opts.elevation ?? 0.35
    const d = distanceFor(radius, framed.fill)
    const target = opts.target ?? new THREE.Vector3()
    controls.target.copy(target)
    camera.position.set(
      target.x + d * Math.cos(el) * Math.sin(az),
      target.y + d * Math.sin(el),
      target.z + d * Math.cos(el) * Math.cos(az),
    )
    camera.lookAt(target)
    controls.update()
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
    // keep the same fill when the window changes shape (phones rotating, etc.)
    const dir = camera.position.clone().sub(controls.target).normalize()
    camera.position.copy(controls.target).addScaledVector(dir, distanceFor(framed.radius, framed.fill))
  })

  return { renderer, scene, camera, controls, onFrame: (cb) => callbacks.push(cb), frame }
}
