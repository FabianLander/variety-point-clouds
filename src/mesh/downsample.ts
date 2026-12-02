// Voxel-grid downsampling: partition space into cubes of side `voxelSize` and
// replace all points in each occupied cube with their centroid. Yields a
// roughly uniform subset — ideal as "seed points" for meshing, and the even
// density ball pivoting needs. Fast: O(count).

function voxelKey(ix: number, iy: number, iz: number): string {
  return `${ix},${iy},${iz}`;
}

function bboxDiagonal(points: Float32Array, count: number): number {
  let minx = Infinity, miny = Infinity, minz = Infinity;
  let maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
    if (x < minx) minx = x; if (y < miny) miny = y; if (z < minz) minz = z;
    if (x > maxx) maxx = x; if (y > maxy) maxy = y; if (z > maxz) maxz = z;
  }
  return Math.hypot(maxx - minx, maxy - miny, maxz - minz) || 1;
}

/** Number of occupied voxels at the given size (cheap; used to hit a target count). */
function countVoxels(points: Float32Array, count: number, voxelSize: number): number {
  const inv = 1 / voxelSize;
  const seen = new Set<string>();
  for (let i = 0; i < count; i++) {
    seen.add(voxelKey(
      Math.floor(points[i * 3] * inv),
      Math.floor(points[i * 3 + 1] * inv),
      Math.floor(points[i * 3 + 2] * inv),
    ));
  }
  return seen.size;
}

/** Downsample to the centroid of each occupied voxel. Returns a compact Float32Array. */
export function voxelDownsample(points: Float32Array, count: number, voxelSize: number): Float32Array {
  if (voxelSize <= 0 || count === 0) return points.slice(0, count * 3);
  const inv = 1 / voxelSize;
  const cells = new Map<string, [number, number, number, number]>(); // sx, sy, sz, n
  for (let i = 0; i < count; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
    const key = voxelKey(Math.floor(x * inv), Math.floor(y * inv), Math.floor(z * inv));
    const acc = cells.get(key);
    if (acc) { acc[0] += x; acc[1] += y; acc[2] += z; acc[3]++; }
    else cells.set(key, [x, y, z, 1]);
  }
  const out = new Float32Array(cells.size * 3);
  let n = 0;
  for (const [, acc] of cells) {
    out[n * 3] = acc[0] / acc[3];
    out[n * 3 + 1] = acc[1] / acc[3];
    out[n * 3 + 2] = acc[2] / acc[3];
    n++;
  }
  return out;
}

export interface DownsampleResult {
  points: Float32Array;
  count: number;
  voxelSize: number;
}

/**
 * Downsample to approximately `target` points by binary-searching the voxel
 * size. Returns the cloud unchanged if it already has <= target points.
 */
export function voxelDownsampleToTarget(points: Float32Array, count: number, target: number): DownsampleResult {
  if (count <= target) {
    return { points: points.slice(0, count * 3), count, voxelSize: 0 };
  }
  const diag = bboxDiagonal(points, count);
  let lo = diag / 4000; // tiny voxel -> many points
  let hi = diag;        // huge voxel -> ~1 point
  // Occupied-voxel count is (almost) monotonically decreasing in voxel size.
  for (let iter = 0; iter < 24; iter++) {
    const mid = Math.sqrt(lo * hi); // geometric midpoint
    const c = countVoxels(points, count, mid);
    if (c > target) lo = mid; else hi = mid;
  }
  const voxelSize = Math.sqrt(lo * hi);
  const out = voxelDownsample(points, count, voxelSize);
  return { points: out, count: out.length / 3, voxelSize };
}
