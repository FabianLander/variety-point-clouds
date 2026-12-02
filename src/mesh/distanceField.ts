// Build an unsigned-distance scalar field from a point cloud by splatting:
// each point writes min-distance into the voxels within `radius` of it. The
// field is capped (distances beyond the band are clamped), which is all the
// isosurface at value `radius` needs. Fast: cost ~ count * (radius/h)^3.

import { SpatialGrid } from './spatialGrid';
import type { Vec3 } from './types';

export interface FieldOptions {
  /** Grid resolution along the longest bounding-box axis. */
  resolution: number;
  /** Isosurface radius; also the splat band half-width. */
  radius: number;
}

export interface ScalarField {
  data: Float32Array;        // nx*ny*nz, index = (z*ny + y)*nx + x
  nx: number; ny: number; nz: number;
  origin: Vec3;              // world position of voxel (0,0,0)
  h: number;                 // voxel spacing
}

export function fieldIndex(f: ScalarField, x: number, y: number, z: number): number {
  return (z * f.ny + y) * f.nx + x;
}

export function buildDistanceField(points: Float32Array, count: number, opts: FieldOptions): ScalarField {
  const { resolution, radius } = opts;
  if (count === 0) throw new Error('buildDistanceField: empty point cloud');

  // Bounding box.
  let minx = Infinity, miny = Infinity, minz = Infinity;
  let maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
    if (x < minx) minx = x; if (y < miny) miny = y; if (z < minz) minz = z;
    if (x > maxx) maxx = x; if (y > maxy) maxy = y; if (z > maxz) maxz = z;
  }

  const extent = Math.max(maxx - minx, maxy - miny, maxz - minz, 1e-9);
  const h = extent / Math.max(1, resolution);
  // Pad by the splat band plus a couple voxels so the isosurface closes off.
  const pad = radius + 2 * h;

  const origin: Vec3 = [minx - pad, miny - pad, minz - pad];
  const nx = Math.ceil((maxx - minx + 2 * pad) / h) + 1;
  const ny = Math.ceil((maxy - miny + 2 * pad) / h) + 1;
  const nz = Math.ceil((maxz - minz + 2 * pad) / h) + 1;

  const cap = radius + 2 * h; // capped "far" value
  const data = new Float32Array(nx * ny * nz).fill(cap);

  const band = radius + h; // splat each point out to here
  const span = Math.ceil(band / h);

  for (let i = 0; i < count; i++) {
    const px = points[i * 3], py = points[i * 3 + 1], pz = points[i * 3 + 2];
    // Voxel containing the point.
    const cx = Math.floor((px - origin[0]) / h);
    const cy = Math.floor((py - origin[1]) / h);
    const cz = Math.floor((pz - origin[2]) / h);
    const loz = Math.max(0, cz - span), hiz = Math.min(nz - 1, cz + span);
    const loy = Math.max(0, cy - span), hiy = Math.min(ny - 1, cy + span);
    const lox = Math.max(0, cx - span), hix = Math.min(nx - 1, cx + span);
    for (let z = loz; z <= hiz; z++) {
      const wz = origin[2] + z * h - pz;
      const wz2 = wz * wz;
      for (let y = loy; y <= hiy; y++) {
        const wy = origin[1] + y * h - py;
        const wyz2 = wz2 + wy * wy;
        let idx = (z * ny + y) * nx + lox;
        for (let x = lox; x <= hix; x++, idx++) {
          const wx = origin[0] + x * h - px;
          const d = Math.sqrt(wyz2 + wx * wx);
          if (d < data[idx]) data[idx] = d;
        }
      }
    }
  }

  return { data, nx, ny, nz, origin, h };
}

/** Median nearest-neighbour distance — a good default isosurface radius / ball radius. */
export function medianNearestNeighbor(points: Float32Array, count: number, sampleCap = 2000): number {
  if (count < 2) return 0;
  // Build a grid with a guess cell size from the bounding-box diagonal.
  let minx = Infinity, miny = Infinity, minz = Infinity;
  let maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
    if (x < minx) minx = x; if (y < miny) miny = y; if (z < minz) minz = z;
    if (x > maxx) maxx = x; if (y > maxy) maxy = y; if (z > maxz) maxz = z;
  }
  const diag = Math.hypot(maxx - minx, maxy - miny, maxz - minz) || 1;
  const cell = diag / Math.cbrt(count) * 2;
  const grid = new SpatialGrid(points, count, cell);

  const step = Math.max(1, Math.floor(count / sampleCap));
  const dists: number[] = [];
  for (let i = 0; i < count; i += step) {
    const nn = grid.kNearest(i, 1);
    if (nn.length === 0) continue;
    const j = nn[0];
    const dx = points[j * 3] - points[i * 3];
    const dy = points[j * 3 + 1] - points[i * 3 + 1];
    const dz = points[j * 3 + 2] - points[i * 3 + 2];
    dists.push(Math.hypot(dx, dy, dz));
  }
  if (dists.length === 0) return cell;
  dists.sort((a, b) => a - b);
  return dists[dists.length >> 1];
}
