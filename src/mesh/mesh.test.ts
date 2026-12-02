import { describe, it, expect } from 'vitest';
import { buildDistanceField } from './distanceField';
import { marchingCubes } from './marchingCubes';
import { estimateNormals } from './normals';
import { ballPivoting } from './ballPivoting';
import { SpatialGrid } from './spatialGrid';
import { meshPointCloud, type TriMesh } from './index';
import { voxelDownsampleToTarget } from './downsample';
import { fillHoles } from './fillHoles';
import { toObj } from '../export/obj';

/** N points spread evenly on the unit sphere (Fibonacci lattice). */
function fibSphere(n: number): Float32Array {
  const pts = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    pts[i * 3] = Math.cos(theta) * r;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = Math.sin(theta) * r;
  }
  return pts;
}

/** Edge -> incidence count over all triangles. */
function edgeCounts(m: TriMesh): Map<string, number> {
  const counts = new Map<string, number>();
  const bump = (a: number, b: number) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  for (let t = 0; t < m.indices.length; t += 3) {
    const a = m.indices[t], b = m.indices[t + 1], c = m.indices[t + 2];
    bump(a, b); bump(b, c); bump(c, a);
  }
  return counts;
}

describe('marching cubes', () => {
  it('extracts a watertight shell around a sphere point cloud', () => {
    const pts = fibSphere(1200);
    const radius = 0.15;
    const h = 2.4 / 48; // field cell size (extent ~2.4 with padding)
    const field = buildDistanceField(pts, 1200, { resolution: 48, radius });
    const mesh = marchingCubes(field, radius);

    expect(mesh.indices.length).toBeGreaterThan(0);
    expect(mesh.positions.length).toBeGreaterThan(0);

    // Every vertex sits in the distance band |r - 1| <= radius (+ a couple cells).
    const nv = mesh.positions.length / 3;
    for (let i = 0; i < nv; i++) {
      const r = Math.hypot(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
      expect(Math.abs(r - 1)).toBeLessThanOrEqual(radius + 3 * h);
    }

    // Closed manifold: every edge shared by exactly two triangles.
    for (const [, n] of edgeCounts(mesh)) expect(n).toBe(2);

    // Indices in range.
    for (const idx of mesh.indices) expect(idx).toBeLessThan(nv);
  });
});

describe('normal estimation', () => {
  it('produces near-radial, consistently oriented normals on a sphere', () => {
    const n = 800;
    const pts = fibSphere(n);
    const grid = new SpatialGrid(pts, n, 0.2);
    const normals = estimateNormals(pts, n, grid, { k: 14 });
    let aligned = 0;
    for (let i = 0; i < n; i++) {
      // On the unit sphere the outward normal equals the position.
      const dot = pts[i * 3] * normals[i * 3] + pts[i * 3 + 1] * normals[i * 3 + 1] + pts[i * 3 + 2] * normals[i * 3 + 2];
      if (dot > 0.9) aligned++;
    }
    // Vast majority should point outward (radial) after orientation propagation.
    expect(aligned / n).toBeGreaterThan(0.95);
  });
});

describe('ball pivoting', () => {
  it('triangulates a sphere point cloud into a near-closed surface', () => {
    const n = 1500;
    const pts = fibSphere(n);
    const grid = new SpatialGrid(pts, n, 0.2);
    const normals = estimateNormals(pts, n, grid, { k: 16 });
    const spacing = Math.sqrt((4 * Math.PI) / n);
    const mesh = ballPivoting(pts, n, normals, { radii: [spacing * 1.6, spacing * 2.4] });

    const nv = mesh.positions.length / 3;
    const nf = mesh.indices.length / 3;
    expect(nf).toBeGreaterThan(0);

    // Most points should be incorporated.
    expect(nv / n).toBeGreaterThan(0.8);

    // For a closed triangulation F ~ 2V. Allow a generous band for boundaries.
    expect(nf).toBeGreaterThan(1.5 * nv);
    expect(nf).toBeLessThan(2.5 * nv);

    // Vertices are original samples -> all lie on the unit sphere.
    for (let i = 0; i < nv; i++) {
      const r = Math.hypot(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
      expect(Math.abs(r - 1)).toBeLessThan(1e-4);
    }

    // Manifold-ish: few boundary edges (count 1), no edge used >2.
    const counts = edgeCounts(mesh);
    let boundary = 0, bad = 0;
    for (const [, c] of counts) {
      if (c === 1) boundary++;
      if (c > 2) bad++;
    }
    expect(bad).toBe(0);
    expect(boundary / counts.size).toBeLessThan(0.1);
  });
});

describe('voxel downsample', () => {
  it('reduces a dense sphere cloud to roughly the target count, fairly uniformly', () => {
    const pts = fibSphere(20000);
    const ds = voxelDownsampleToTarget(pts, 20000, 3000);
    // Within ~2x of target either way (voxel quantization is coarse).
    expect(ds.count).toBeGreaterThan(1500);
    expect(ds.count).toBeLessThan(6000);

    // Seeds still lie on (near) the unit sphere — centroids of thin voxels.
    for (let i = 0; i < ds.count; i++) {
      const r = Math.hypot(ds.points[i * 3], ds.points[i * 3 + 1], ds.points[i * 3 + 2]);
      expect(Math.abs(r - 1)).toBeLessThan(0.1);
    }

    // Uniformity: nearest-neighbour spacings should be tightly clustered
    // (max gap not wildly larger than the median).
    const grid = new SpatialGrid(ds.points, ds.count, ds.voxelSize * 2);
    const sp: number[] = [];
    for (let i = 0; i < ds.count; i++) {
      const nn = grid.kNearest(i, 1);
      if (!nn.length) continue;
      const j = nn[0];
      sp.push(Math.hypot(
        ds.points[j * 3] - ds.points[i * 3],
        ds.points[j * 3 + 1] - ds.points[i * 3 + 1],
        ds.points[j * 3 + 2] - ds.points[i * 3 + 2],
      ));
    }
    sp.sort((a, b) => a - b);
    const median = sp[sp.length >> 1];
    const max = sp[sp.length - 1];
    expect(max).toBeLessThan(median * 4);
  });

  it('returns the cloud unchanged when already under target', () => {
    const pts = fibSphere(200);
    const ds = voxelDownsampleToTarget(pts, 200, 3000);
    expect(ds.count).toBe(200);
  });
});

describe('knn-graph triangulation', () => {
  it('produces a closed manifold sphere with no long or non-manifold edges', () => {
    const n = 2000;
    const pts = fibSphere(n);
    const spacing = Math.sqrt((4 * Math.PI) / n);
    const mesh = meshPointCloud(pts, n, { method: 'knn-graph', normalK: 18, maxEdgeMult: 2.5 });

    const nv = mesh.positions.length / 3;
    const nf = mesh.indices.length / 3;
    expect(nf).toBeGreaterThan(0);
    expect(nv / n).toBeGreaterThan(0.95);

    // Closed-ish: F ~ 2V for a sphere.
    expect(nf).toBeGreaterThan(1.8 * nv);
    expect(nf).toBeLessThan(2.2 * nv);

    const counts = edgeCounts(mesh);
    let boundary = 0, bad = 0;
    for (const [, c] of counts) {
      if (c === 1) boundary++;
      if (c > 2) bad++;
    }
    expect(bad).toBe(0);                       // manifold
    expect(boundary / counts.size).toBeLessThan(0.02); // essentially closed

    // No edge longer than the cap.
    for (let t = 0; t < mesh.indices.length; t += 3) {
      for (const [u, w] of [[0, 1], [1, 2], [2, 0]]) {
        const a = mesh.indices[t + u], b = mesh.indices[t + w];
        const len = Math.hypot(
          mesh.positions[a * 3] - mesh.positions[b * 3],
          mesh.positions[a * 3 + 1] - mesh.positions[b * 3 + 1],
          mesh.positions[a * 3 + 2] - mesh.positions[b * 3 + 2],
        );
        expect(len).toBeLessThanOrEqual(2.5 * spacing + 1e-5);
      }
    }
  });
});

describe('fill holes', () => {
  it('re-closes a hole punched in an octahedron, staying manifold', () => {
    // Octahedron: 6 vertices, 8 faces.
    const positions = new Float32Array([
      1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1,
    ]);
    const faces = [
      [0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4],
      [0, 5, 2], [2, 5, 1], [1, 5, 3], [3, 5, 0],
    ];
    // Drop one face -> a triangular hole (3 boundary edges).
    const kept = faces.slice(1);
    const indices = new Uint32Array(kept.flat());
    const normals = new Float32Array(positions); // radial ~ position on unit-ish octahedron

    const before = edgeCounts({ positions, indices, normals });
    let boundaryBefore = 0;
    for (const [, c] of before) if (c === 1) boundaryBefore++;
    expect(boundaryBefore).toBe(3);

    const filled = fillHoles({ positions, indices, normals }, { maxLoopEdges: 30 });
    const after = edgeCounts(filled);
    let boundaryAfter = 0, bad = 0;
    for (const [, c] of after) { if (c === 1) boundaryAfter++; if (c > 2) bad++; }
    expect(boundaryAfter).toBe(0); // hole closed
    expect(bad).toBe(0);            // still manifold
  });
});

describe('meshPointCloud + OBJ', () => {
  it('round-trips vertex/face counts through OBJ', () => {
    const pts = fibSphere(600);
    const mesh = meshPointCloud(pts, 600, { method: 'marching-cubes', resolution: 32 });
    const obj = toObj(mesh);
    const vLines = obj.split('\n').filter((l) => l.startsWith('v ')).length;
    const fLines = obj.split('\n').filter((l) => l.startsWith('f ')).length;
    expect(vLines).toBe(mesh.positions.length / 3);
    expect(fLines).toBe(mesh.indices.length / 3);
  });
});
