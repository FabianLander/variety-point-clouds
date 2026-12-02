import { meshLevelSet } from './mesher'

self.onmessage = (e: MessageEvent<{ id: number; k: number; R: number; N: number }>) => {
  const { id, k, R, N } = e.data
  const m = meshLevelSet(k, R, N)
  ;(self as unknown as Worker).postMessage({ id, k, ...m }, [m.positions.buffer, m.normals.buffer, m.indices.buffer])
}
