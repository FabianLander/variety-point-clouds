// Linear projections R^n → R^3 (or R^k → R^m more generally).

/**
 * Apply a target×source projection matrix (row-major) to a source vector.
 * Writes result of length `targetDim` into `out`. Returns the result.
 */
export function applyLinear(
  matrix: Float64Array,
  sourceDim: number,
  v: number[],
  targetDim = 3,
): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (let r = 0; r < targetDim; r++) {
    let s = 0;
    for (let i = 0; i < sourceDim; i++) s += matrix[r * sourceDim + i] * v[i];
    out[r] = s;
  }
  return out;
}
