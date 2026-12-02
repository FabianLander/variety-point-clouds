/**
 * Marching cubes for the level set F(x, y, z) = x² + y² + z² − xyz = k inside a
 * ball of radius R (the picture is cut there). The field is sampled on a
 * uniform grid over [−R − m, R + m]³; every crossed grid edge gets one welded
 * vertex, placed by linear interpolation and then pulled onto the true surface
 * by two Newton steps along ∇F, with the exact gradient as its normal.
 * Triangles are wound so that their face normal agrees with ∇F (front side =
 * the side where F > k).
 */
import { EDGE_TABLE, TRI_TABLE } from '../../src/mesh/mcTables'

export interface MarkovMesh { positions: Float32Array; normals: Float32Array; indices: Uint32Array }

export const F = (x: number, y: number, z: number) => x * x + y * y + z * z - x * y * z

// cube edge e → (corner offset, axis) of the grid edge it lies on
const EDGE_AT: [number, number, number, number][] = [
  [0, 0, 0, 0], [1, 0, 0, 1], [0, 1, 0, 0], [0, 0, 0, 1],
  [0, 0, 1, 0], [1, 0, 1, 1], [0, 1, 1, 0], [0, 0, 1, 1],
  [0, 0, 0, 2], [1, 0, 0, 2], [1, 1, 0, 2], [0, 1, 0, 2],
]

export function meshLevelSet(k: number, R: number, N: number): MarkovMesh {
  const m = 2.5 * (2 * R) / (N - 1)
  const B = R + m
  const h = (2 * B) / (N - 1)
  const NN = N * N
  const field = new Float32Array(N * NN)
  for (let iz = 0; iz < N; iz++) {
    const z = -B + iz * h
    for (let iy = 0; iy < N; iy++) {
      const y = -B + iy * h
      let o = iz * NN + iy * N
      for (let ix = 0; ix < N; ix++, o++) {
        const x = -B + ix * h
        field[o] = x * x + y * y + z * z - x * y * z - k
      }
    }
  }
  const vid = [new Int32Array(N * NN).fill(-1), new Int32Array(N * NN).fill(-1), new Int32Array(N * NN).fill(-1)]
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  const R2 = (R + 2 * h) * (R + 2 * h)

  const vertex = (ix: number, iy: number, iz: number, axis: number): number => {
    const o = iz * NN + iy * N + ix
    let v = vid[axis][o]
    if (v >= 0) return v
    const o2 = o + (axis === 0 ? 1 : axis === 1 ? N : NN)
    const a = field[o], b = field[o2]
    const t = a / (a - b)
    let x = -B + ix * h, y = -B + iy * h, z = -B + iz * h
    if (axis === 0) x += t * h; else if (axis === 1) y += t * h; else z += t * h
    let gx = 0, gy = 0, gz = 0
    for (let s = 0; s < 3; s++) {
      gx = 2 * x - y * z; gy = 2 * y - x * z; gz = 2 * z - x * y
      const g2 = gx * gx + gy * gy + gz * gz
      if (g2 < 1e-10) break
      const f = F(x, y, z) - k
      const step = f / g2
      // never move further than a cell (keeps the welded mesh sane near nodes)
      const len = Math.abs(step) * Math.sqrt(g2)
      const c = len > h ? h / len : 1
      x -= c * step * gx; y -= c * step * gy; z -= c * step * gz
    }
    gx = 2 * x - y * z; gy = 2 * y - x * z; gz = 2 * z - x * y
    const gl = Math.hypot(gx, gy, gz) || 1
    v = pos.length / 3
    pos.push(x, y, z)
    nor.push(gx / gl, gy / gl, gz / gl)
    vid[axis][o] = v
    return v
  }

  const vi = new Int32Array(12)
  for (let iz = 0; iz < N - 1; iz++) {
    const zc = -B + (iz + 0.5) * h
    for (let iy = 0; iy < N - 1; iy++) {
      const yc = -B + (iy + 0.5) * h
      for (let ix = 0; ix < N - 1; ix++) {
        const xc = -B + (ix + 0.5) * h
        if (xc * xc + yc * yc + zc * zc > R2) continue
        const o = iz * NN + iy * N + ix
        let ci = 0
        if (field[o] < 0) ci |= 1
        if (field[o + 1] < 0) ci |= 2
        if (field[o + 1 + N] < 0) ci |= 4
        if (field[o + N] < 0) ci |= 8
        if (field[o + NN] < 0) ci |= 16
        if (field[o + 1 + NN] < 0) ci |= 32
        if (field[o + 1 + N + NN] < 0) ci |= 64
        if (field[o + N + NN] < 0) ci |= 128
        const edges = EDGE_TABLE[ci]
        if (edges === 0) continue
        for (let e = 0; e < 12; e++) {
          if (edges & (1 << e)) { const E = EDGE_AT[e]; vi[e] = vertex(ix + E[0], iy + E[1], iz + E[2], E[3]) }
        }
        const tri = TRI_TABLE[ci]
        for (let i = 0; tri[i] !== -1; i += 3) {
          let a = vi[tri[i]], b = vi[tri[i + 1]], c = vi[tri[i + 2]]
          // orient by ∇F
          const ax = pos[3 * a], ay = pos[3 * a + 1], az = pos[3 * a + 2]
          const ux = pos[3 * b] - ax, uy = pos[3 * b + 1] - ay, uz = pos[3 * b + 2] - az
          const wx = pos[3 * c] - ax, wy = pos[3 * c + 1] - ay, wz = pos[3 * c + 2] - az
          const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx
          const d = fx * (nor[3 * a] + nor[3 * b] + nor[3 * c]) + fy * (nor[3 * a + 1] + nor[3 * b + 1] + nor[3 * c + 1]) + fz * (nor[3 * a + 2] + nor[3 * b + 2] + nor[3 * c + 2])
          if (d < 0) { const t = b; b = c; c = t }
          if (a === b || b === c || a === c) continue
          idx.push(a, b, c)
        }
      }
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nor), indices: new Uint32Array(idx) }
}
