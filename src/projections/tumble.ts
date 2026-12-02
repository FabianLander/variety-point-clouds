// A fixed set of incommensurate plane rotations in R^n: a slow "tumble"
// through SO(n) used to animate projections of high-dimensional point clouds
// (planes outside the dimension are skipped, so one table serves any n ≤ 8).

const PLANES: Array<[number, number, number]> = [
  [0, 1, 0.31], [2, 3, 0.22], [4, 5, 0.17], [6, 7, 0.13],
  [1, 4, 0.11], [0, 5, 0.07], [2, 7, 0.05], [3, 6, 0.09],
];

/** Rotate v ∈ R^dim by the tumble at time t. */
export function tumble(v: number[], t: number, dim: number): number[] {
  const out = v.slice();
  for (const [a, b, sp] of PLANES) {
    if (a >= dim || b >= dim) continue;
    const ang = t * sp;
    const c = Math.cos(ang), s = Math.sin(ang);
    const va = out[a], vb = out[b];
    out[a] = c * va - s * vb;
    out[b] = s * va + c * vb;
  }
  return out;
}
