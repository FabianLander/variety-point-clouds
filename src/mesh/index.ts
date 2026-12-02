// Point-cloud meshing: turn an R^3 cloud into a downloadable triangle mesh.
//
//   'marching-cubes' — unsigned distance field + MC. Works on any cloud
//                      (curves -> tubes, surfaces -> shells). Always watertight.
//   'ball-pivoting'  — connects the actual sample points into a faithful
//                      surface. Surface clouds only; needs decent uniformity.
//   'knn-graph'      — per-point local Delaunay + voting. Connects only nearby
//                      points (no bridging), density-adaptive. Surface clouds.

import type { TriMesh } from './types';
import { buildDistanceField, medianNearestNeighbor } from './distanceField';
import { marchingCubes } from './marchingCubes';
import { estimateNormals } from './normals';
import { ballPivoting } from './ballPivoting';
import { knnTriangulate } from './knnTriangulate';
import { fillHoles } from './fillHoles';
import { SpatialGrid } from './spatialGrid';

export type { TriMesh, Vec3 } from './types';
export { vertexCount, triangleCount } from './types';
export { buildDistanceField, medianNearestNeighbor } from './distanceField';
export { marchingCubes } from './marchingCubes';
export { estimateNormals } from './normals';
export { ballPivoting } from './ballPivoting';
export { knnTriangulate } from './knnTriangulate';
export { fillHoles } from './fillHoles';
export { SpatialGrid } from './spatialGrid';
export { voxelDownsample, voxelDownsampleToTarget, type DownsampleResult } from './downsample';

export type MeshMethod = 'marching-cubes' | 'ball-pivoting' | 'knn-graph';

export interface MeshOptions {
  method: MeshMethod;
  /** Isosurface / ball radius. Defaults to ~1.5x median nearest-neighbour spacing. */
  radius?: number;
  /** Marching cubes: grid resolution along the longest axis. */
  resolution?: number;
  /** Neighbours for PCA normals (ball pivoting / knn graph) and the knn-graph star size. */
  normalK?: number;
  /** Ball pivoting: extra radius multipliers tried after `radius` (e.g. [1.5, 2]). */
  extraRadii?: number[];
  /** knn graph: reject triangles with an edge longer than this × median spacing (default 2.5). */
  maxEdgeMult?: number;
  /** Fill boundary loops up to this many edges (interior holes). 0 disables. Default 30 for knn graph. */
  fillHoleMaxEdges?: number;
  /**
   * knn graph: keep this many largest boundary loops open (the genuine surface
   * boundary) and fill all other holes regardless of size. Overrides
   * fillHoleMaxEdges when set. 0 = fill everything (watertight).
   */
  keepBoundaryLoops?: number;
}

/** Mesh a flat R^3 point cloud (3 floats per point). */
export function meshPointCloud(points: Float32Array, count: number, opts: MeshOptions): TriMesh {
  const spacing = medianNearestNeighbor(points, count);
  const radius = opts.radius ?? 1.5 * spacing;
  if (!(radius > 0)) throw new Error('meshPointCloud: could not determine a positive radius');

  if (opts.method === 'marching-cubes') {
    const field = buildDistanceField(points, count, { resolution: opts.resolution ?? 64, radius });
    return marchingCubes(field, radius);
  }

  // Point-connecting methods need oriented normals + a neighbour grid.
  const k = opts.normalK ?? 16;
  const grid = new SpatialGrid(points, count, Math.max(radius, 1e-6));
  const normals = estimateNormals(points, count, grid, { k });

  if (opts.method === 'knn-graph') {
    // Cap edge length at a few times the local spacing to forbid bridging.
    const maxEdge = (opts.maxEdgeMult ?? 2.5) * spacing;
    let mesh = knnTriangulate(points, count, normals, grid, { k: Math.max(k, 12), maxEdge });
    if (opts.keepBoundaryLoops !== undefined) {
      mesh = fillHoles(mesh, { keepLargest: opts.keepBoundaryLoops });
    } else {
      const hole = opts.fillHoleMaxEdges ?? 30;
      if (hole > 0) mesh = fillHoles(mesh, { maxLoopEdges: hole });
    }
    return mesh;
  }

  // ball-pivoting
  const radii = [radius, ...(opts.extraRadii ?? []).map((m) => radius * m)];
  return ballPivoting(points, count, normals, { radii });
}
