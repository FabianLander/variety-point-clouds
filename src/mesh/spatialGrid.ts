// Uniform spatial-hash grid over a set of R^3 points. Buckets points into cubic
// cells of side `cellSize`; supports radius queries and k-nearest lookups.
// Used by distance-field splatting, PCA normal estimation, and ball pivoting.

import type { Vec3 } from './types';

export class SpatialGrid {
  readonly points: Float32Array; // 3 per point
  readonly count: number;
  readonly cellSize: number;
  readonly inv: number;
  readonly min: Vec3;
  readonly dim: [number, number, number];
  // CSR-style buckets: cellStart[c]..cellStart[c+1] index into cellItems.
  private cellStart: Int32Array;
  private cellItems: Int32Array;

  constructor(points: Float32Array, count: number, cellSize: number) {
    if (cellSize <= 0) throw new Error('SpatialGrid: cellSize must be positive');
    this.points = points;
    this.count = count;
    this.cellSize = cellSize;
    this.inv = 1 / cellSize;

    let minx = Infinity, miny = Infinity, minz = Infinity;
    let maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
    for (let i = 0; i < count; i++) {
      const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2];
      if (x < minx) minx = x; if (y < miny) miny = y; if (z < minz) minz = z;
      if (x > maxx) maxx = x; if (y > maxy) maxy = y; if (z > maxz) maxz = z;
    }
    if (count === 0) { minx = miny = minz = 0; maxx = maxy = maxz = 0; }
    this.min = [minx, miny, minz];
    this.dim = [
      Math.max(1, Math.floor((maxx - minx) * this.inv) + 1),
      Math.max(1, Math.floor((maxy - miny) * this.inv) + 1),
      Math.max(1, Math.floor((maxz - minz) * this.inv) + 1),
    ];

    const nCells = this.dim[0] * this.dim[1] * this.dim[2];
    // Counting sort of points into cells.
    const counts = new Int32Array(nCells + 1);
    const cellOf = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      const c = this.cellIndex(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
      cellOf[i] = c;
      counts[c + 1]++;
    }
    for (let c = 0; c < nCells; c++) counts[c + 1] += counts[c];
    this.cellStart = counts;
    this.cellItems = new Int32Array(count);
    const cursor = counts.slice();
    for (let i = 0; i < count; i++) {
      const c = cellOf[i];
      this.cellItems[cursor[c]++] = i;
    }
  }

  private clampCell(v: number, axis: number): number {
    if (v < 0) return 0;
    if (v >= this.dim[axis]) return this.dim[axis] - 1;
    return v;
  }

  cellCoord(x: number, y: number, z: number): [number, number, number] {
    return [
      this.clampCell(Math.floor((x - this.min[0]) * this.inv), 0),
      this.clampCell(Math.floor((y - this.min[1]) * this.inv), 1),
      this.clampCell(Math.floor((z - this.min[2]) * this.inv), 2),
    ];
  }

  private cellIndex(x: number, y: number, z: number): number {
    const [cx, cy, cz] = this.cellCoord(x, y, z);
    return (cz * this.dim[1] + cy) * this.dim[0] + cx;
  }

  /** Invoke cb(pointIndex) for every point within `radius` of (x,y,z). */
  forEachInRadius(x: number, y: number, z: number, radius: number, cb: (i: number) => void): void {
    const r2 = radius * radius;
    const span = Math.ceil(radius * this.inv);
    const [cx, cy, cz] = this.cellCoord(x, y, z);
    const [dx, dy, dz] = this.dim;
    const loz = Math.max(0, cz - span), hiz = Math.min(dz - 1, cz + span);
    const loy = Math.max(0, cy - span), hiy = Math.min(dy - 1, cy + span);
    const lox = Math.max(0, cx - span), hix = Math.min(dx - 1, cx + span);
    for (let gz = loz; gz <= hiz; gz++) {
      for (let gy = loy; gy <= hiy; gy++) {
        const rowBase = (gz * dy + gy) * dx;
        for (let gx = lox; gx <= hix; gx++) {
          const c = rowBase + gx;
          const start = this.cellStart[c], end = this.cellStart[c + 1];
          for (let k = start; k < end; k++) {
            const i = this.cellItems[k];
            const px = this.points[i * 3] - x;
            const py = this.points[i * 3 + 1] - y;
            const pz = this.points[i * 3 + 2] - z;
            if (px * px + py * py + pz * pz <= r2) cb(i);
          }
        }
      }
    }
  }

  /**
   * Indices of the k nearest neighbours of point `i` (excluding i itself),
   * sorted ascending by distance. Grows the search radius until k are found.
   */
  kNearest(i: number, k: number): number[] {
    const x = this.points[i * 3], y = this.points[i * 3 + 1], z = this.points[i * 3 + 2];
    let radius = this.cellSize;
    const maxRadius = (this.dim[0] + this.dim[1] + this.dim[2]) * this.cellSize;
    // Collect candidates, expanding until we have enough (plus margin) or run out of space.
    for (;;) {
      const found: Array<{ j: number; d2: number }> = [];
      this.forEachInRadius(x, y, z, radius, (j) => {
        if (j === i) return;
        const px = this.points[j * 3] - x;
        const py = this.points[j * 3 + 1] - y;
        const pz = this.points[j * 3 + 2] - z;
        found.push({ j, d2: px * px + py * py + pz * pz });
      });
      if (found.length >= k || radius >= maxRadius) {
        found.sort((a, b) => a.d2 - b.d2);
        return found.slice(0, k).map((f) => f.j);
      }
      radius *= 2;
    }
  }
}
