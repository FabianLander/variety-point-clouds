// Shared mesh types for the point-cloud meshing pipeline.

export type Vec3 = [number, number, number];

/**
 * Indexed triangle mesh.
 * - positions: 3 floats per vertex (x, y, z)
 * - indices:   3 uint per triangle (into positions)
 * - normals:   optional 3 floats per vertex
 */
export interface TriMesh {
  positions: Float32Array;
  indices: Uint32Array;
  normals?: Float32Array;
}

/** Number of vertices in a mesh. */
export function vertexCount(m: TriMesh): number {
  return m.positions.length / 3;
}

/** Number of triangles in a mesh. */
export function triangleCount(m: TriMesh): number {
  return m.indices.length / 3;
}
