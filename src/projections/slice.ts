// Hyperplane slicing helper for high-dimensional point clouds.

/**
 * Check whether `coords` is within `thickness` of every slice hyperplane.
 * Returns the maximum relative distance (0..1) if visible, or -1 if not.
 * The relative distance is useful for fading near the slice boundary.
 */
export function sliceVisibility(
  coords: number[],
  normals: number[][],
  positions: number[],
  thickness: number,
): number {
  let maxRel = 0;
  for (let s = 0; s < normals.length; s++) {
    const n = normals[s];
    let dist = 0;
    for (let d = 0; d < coords.length; d++) dist += coords[d] * n[d];
    dist -= positions[s];
    const absDist = Math.abs(dist);
    if (absDist > thickness) return -1;
    const rel = absDist / thickness;
    if (rel > maxRel) maxRel = rel;
  }
  return maxRel;
}

/**
 * Build an orthonormal basis of `targetDim` display axes in R^dim,
 * orthogonal to every slice normal in `normals`.
 * Uses Gram-Schmidt starting from the standard basis.
 */
export function displayAxesOrthogonalTo(
  normals: number[][],
  dim: number,
  targetDim = 3,
): number[][] {
  const axes: number[][] = [];
  for (let i = 0; i < dim && axes.length < targetDim; i++) {
    const v = new Array(dim).fill(0);
    v[i] = 1;
    // subtract projections onto every slice normal
    for (const n of normals) {
      let dot = 0;
      for (let d = 0; d < dim; d++) dot += v[d] * n[d];
      for (let d = 0; d < dim; d++) v[d] -= dot * n[d];
    }
    // subtract projections onto existing axes
    for (const a of axes) {
      let dot = 0;
      for (let d = 0; d < dim; d++) dot += v[d] * a[d];
      for (let d = 0; d < dim; d++) v[d] -= dot * a[d];
    }
    let norm = 0;
    for (let d = 0; d < dim; d++) norm += v[d] * v[d];
    norm = Math.sqrt(norm);
    if (norm < 1e-10) continue;
    for (let d = 0; d < dim; d++) v[d] /= norm;
    axes.push(v);
  }
  return axes;
}
