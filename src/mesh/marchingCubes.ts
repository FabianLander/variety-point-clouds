// Marching cubes on a ScalarField. "Inside" = value < isolevel, so for an
// unsigned distance field the isosurface at value `radius` wraps the cloud.
// Vertices are welded by grid-edge id (one shared vertex per crossed edge) and
// per-vertex normals come from the field gradient (smooth shading).

import type { ScalarField } from './distanceField';
import type { TriMesh } from './types';
import { EDGE_TABLE, TRI_TABLE } from './mcTables';

// Standard corner numbering and the 12 edges as corner pairs.
const CORNER: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
  [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
];
const EDGE_CORNERS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export function marchingCubes(field: ScalarField, isolevel: number): TriMesh {
  const { data, nx, ny, nz, origin, h } = field;
  const M = nx * ny * nz;
  const lin = (x: number, y: number, z: number) => (z * ny + y) * nx + x;

  // Central-difference gradient at a grid vertex (forward/backward at edges).
  const grad = (x: number, y: number, z: number, out: [number, number, number]) => {
    const xm = x > 0 ? x - 1 : x, xp = x < nx - 1 ? x + 1 : x;
    const ym = y > 0 ? y - 1 : y, yp = y < ny - 1 ? y + 1 : y;
    const zm = z > 0 ? z - 1 : z, zp = z < nz - 1 ? z + 1 : z;
    out[0] = (data[lin(xp, y, z)] - data[lin(xm, y, z)]) / ((xp - xm) * h || 1);
    out[1] = (data[lin(x, yp, z)] - data[lin(x, ym, z)]) / ((yp - ym) * h || 1);
    out[2] = (data[lin(x, zp, z)] - data[lin(x, zm, z)]) / ((zp - zm) * h || 1);
  };

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const edgeVertex = new Map<number, number>();
  const cornerVal = new Float64Array(8);
  const cornerGrid: Array<[number, number, number]> = CORNER.map(() => [0, 0, 0]);
  const ga: [number, number, number] = [0, 0, 0];
  const gb: [number, number, number] = [0, 0, 0];

  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        let cubeIndex = 0;
        for (let c = 0; c < 8; c++) {
          const gx = x + CORNER[c][0], gy = y + CORNER[c][1], gz = z + CORNER[c][2];
          cornerGrid[c][0] = gx; cornerGrid[c][1] = gy; cornerGrid[c][2] = gz;
          const v = data[lin(gx, gy, gz)];
          cornerVal[c] = v;
          if (v < isolevel) cubeIndex |= 1 << c;
        }
        const edges = EDGE_TABLE[cubeIndex];
        if (edges === 0) continue;

        const vidx = new Array<number>(12);
        for (let e = 0; e < 12; e++) {
          if ((edges & (1 << e)) === 0) continue;
          const [ca, cb] = EDGE_CORNERS[e];
          const ag = cornerGrid[ca], bg = cornerGrid[cb];
          const ai = lin(ag[0], ag[1], ag[2]);
          const bi = lin(bg[0], bg[1], bg[2]);
          const key = ai < bi ? ai * M + bi : bi * M + ai;
          let vi = edgeVertex.get(key);
          if (vi === undefined) {
            const va = cornerVal[ca], vb = cornerVal[cb];
            const denom = vb - va;
            let t = denom !== 0 ? (isolevel - va) / denom : 0.5;
            if (t < 0) t = 0; else if (t > 1) t = 1;
            const wax = origin[0] + ag[0] * h, way = origin[1] + ag[1] * h, waz = origin[2] + ag[2] * h;
            const wbx = origin[0] + bg[0] * h, wby = origin[1] + bg[1] * h, wbz = origin[2] + bg[2] * h;
            vi = positions.length / 3;
            positions.push(wax + t * (wbx - wax), way + t * (wby - way), waz + t * (wbz - waz));
            grad(ag[0], ag[1], ag[2], ga);
            grad(bg[0], bg[1], bg[2], gb);
            let nxn = ga[0] + t * (gb[0] - ga[0]);
            let nyn = ga[1] + t * (gb[1] - ga[1]);
            let nzn = ga[2] + t * (gb[2] - ga[2]);
            const len = Math.hypot(nxn, nyn, nzn) || 1;
            normals.push(nxn / len, nyn / len, nzn / len);
            edgeVertex.set(key, vi);
          }
          vidx[e] = vi;
        }

        const tri = TRI_TABLE[cubeIndex];
        for (let i = 0; tri[i] !== -1; i += 3) {
          indices.push(vidx[tri[i]], vidx[tri[i + 1]], vidx[tri[i + 2]]);
        }
      }
    }
  }

  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
    normals: new Float32Array(normals),
  };
}
