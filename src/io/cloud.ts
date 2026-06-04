// On-disk format for precomputed point clouds (raw coordinates, for the viewer).
//
// Two files per cloud, written under a gitignored data/ directory:
//   data/<id>.f32        raw little-endian Float32, row-major  (count x numVars)
//   data/<id>.meta.json  CloudManifest describing the array + how it was sampled
//
// Pure functions only (no fs, no DOM): the CLI supplies file IO, the browser
// supplies fetch. Float32 keeps files small (count*numVars*4 bytes) and loads
// into a typed array with zero parsing.

export type CloudManifest = {
  /** System id (matches the filename and the registry key). */
  id: string;
  /** Number of points. */
  count: number;
  /** Coordinates per point. */
  numVars: number;
  /** Variable names, length numVars. */
  varNames: string[];
  /** Sampling parameters used. */
  sampling: { points: number; tol: number; box: { lo: number[]; hi: number[] } };
  /** Worst |F(x)|^2 over the cloud (sanity metric). */
  residualMax: number;
  /** ISO timestamp the cloud was generated. */
  createdAt: string;
  /** Format tag; currently always 'f32'. */
  format: 'f32';
};

/** Flatten points (count x numVars) into a row-major Float32 byte buffer. */
export function encodeCloud(points: number[][]): Uint8Array {
  const count = points.length;
  const numVars = count > 0 ? points[0].length : 0;
  const arr = new Float32Array(count * numVars);
  for (let i = 0; i < count; i++) {
    const p = points[i];
    for (let j = 0; j < numVars; j++) arr[i * numVars + j] = p[j];
  }
  return new Uint8Array(arr.buffer);
}

/** Reshape a Float32 buffer back into points (count x numVars). */
export function decodeCloud(buffer: ArrayBuffer, numVars: number): number[][] {
  const arr = new Float32Array(buffer);
  const count = Math.floor(arr.length / numVars);
  const points: number[][] = new Array(count);
  for (let i = 0; i < count; i++) {
    const p = new Array(numVars);
    for (let j = 0; j < numVars; j++) p[j] = arr[i * numVars + j];
    points[i] = p;
  }
  return points;
}
