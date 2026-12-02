// Reusable "Mesh" control section for any demo that has a single R^3 point
// cloud. Adds lights, a mesh object, a seed-point buffer, and the controls to
// downsample -> mesh -> view -> download an OBJ. Wire it up by passing a
// callback that returns the current cloud (3 floats per point).

import * as THREE from 'three';
import type { Scene } from './Scene';
import type { Panel } from './overlay';
import { PointBuffer } from './PointBuffer';
import {
  meshPointCloud, medianNearestNeighbor, voxelDownsampleToTarget,
  triangleCount, vertexCount, type MeshMethod, type TriMesh,
} from '../mesh';
import { downloadObj } from '../export/obj';

/** Turn a human label into a safe OBJ filename stem. */
export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mesh';
}

export interface MeshPanelOptions {
  scene: Scene;
  panel: Panel;
  /** Returns the current R^3 cloud to mesh (3 floats per point). */
  getPoints: () => Float32Array;
  /** Base filename (without extension) for the downloaded OBJ. */
  fileName: () => string;
  /** Approximate number of seed points to downsample to (default 4000). */
  defaultSeedTarget?: number;
  /**
   * Hole-fill control shown. Default is "keep" mode (keep the N largest boundary
   * loops open, fill the rest; 0 = watertight) — good for closed surfaces or
   * ones with a known small boundary. Provide defaultFillHoleMaxEdges to switch
   * to "size" mode (fill interior holes up to N edges, keep ALL larger
   * boundaries) — better for open surfaces with many/clip boundaries.
   */
  defaultKeepBoundaries?: number;
  defaultFillHoleMaxEdges?: number;
  /** Extra controls inserted right after the section label (e.g. a source picker). */
  extraControls?: (panel: Panel) => void;
}

export interface MeshPanelHandle {
  /** Hide and forget the current mesh + seeds (call when the cloud changes). */
  clearMesh: () => void;
}

export function attachMeshPanel(opts: MeshPanelOptions): MeshPanelHandle {
  const { scene, panel, getPoints, fileName } = opts;

  // Lights for the mesh (points are unlit; a Standard material needs them).
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.9); keyLight.position.set(3, 5, 4); scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x88aaff, 0.4); fillLight.position.set(-4, -2, -3); scene.add(fillLight);

  const meshMat = new THREE.MeshStandardMaterial({
    color: 0x9ab4ff, roughness: 0.55, metalness: 0.0, side: THREE.DoubleSide, flatShading: false,
  });
  const meshObj = new THREE.Mesh(new THREE.BufferGeometry(), meshMat);
  meshObj.visible = false;
  scene.add(meshObj);

  const seedBuffer = new PointBuffer({ capacity: 1, size: 0.02, opacity: 1.0 });
  seedBuffer.visible = false;
  scene.add(seedBuffer);

  let currentMesh: TriMesh | null = null;
  let method: MeshMethod = 'knn-graph';
  let seedTarget = opts.defaultSeedTarget ?? 4000;
  let maxEdgeMult = 2.5;
  const sizeMode = opts.defaultFillHoleMaxEdges !== undefined;
  let keepBoundaryLoops = opts.defaultKeepBoundaries ?? 0;
  let fillHoleMaxEdges = opts.defaultFillHoleMaxEdges ?? 60;
  let radiusMult = 1.5;
  let resolution = 64;
  let normalK = 16;
  let showMesh = true;
  let showSeeds = false;

  function clearMesh(): void {
    currentMesh = null;
    meshObj.visible = false;
    seedBuffer.visible = false;
  }

  function showSeedPoints(seeds: Float32Array, n: number): void {
    seedBuffer.reset(n);
    for (let i = 0; i < n; i++) {
      seedBuffer.positions[i * 3] = seeds[i * 3];
      seedBuffer.positions[i * 3 + 1] = seeds[i * 3 + 1];
      seedBuffer.positions[i * 3 + 2] = seeds[i * 3 + 2];
      seedBuffer.colors[i * 3] = 1.0; seedBuffer.colors[i * 3 + 1] = 0.85; seedBuffer.colors[i * 3 + 2] = 0.2;
    }
    seedBuffer.setVisibleCount(n);
    seedBuffer.markUpdated();
    seedBuffer.visible = showSeeds;
  }

  function uploadMesh(mesh: TriMesh): void {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
    if (mesh.normals && mesh.normals.length === mesh.positions.length) {
      geom.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
    }
    geom.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    if (!mesh.normals) geom.computeVertexNormals();
    meshObj.geometry.dispose();
    meshObj.geometry = geom;
    meshObj.visible = showMesh;
  }

  function generate(setStatus: (s: string) => void): void {
    const cloud = getPoints();
    const n = cloud.length / 3;
    if (!n) { setStatus('no points to mesh'); return; }
    setStatus('downsampling…');
    requestAnimationFrame(() => {
      try {
        const t0 = performance.now();
        const ds = voxelDownsampleToTarget(cloud, n, seedTarget);
        const seeds = ds.points, sn = ds.count;
        showSeedPoints(seeds, sn);
        const spacing = medianNearestNeighbor(seeds, sn);
        const radius = (radiusMult || 1.5) * spacing;
        setStatus(`meshing ${sn.toLocaleString()} seeds…`);
        const mesh = meshPointCloud(seeds, sn, {
          method, radius, resolution, normalK, maxEdgeMult,
          ...(sizeMode ? { fillHoleMaxEdges } : { keepBoundaryLoops }),
        });
        currentMesh = mesh;
        uploadMesh(mesh);
        const ms = Math.round(performance.now() - t0);
        setStatus(`${sn.toLocaleString()} seeds → ${triangleCount(mesh).toLocaleString()} tris · ${vertexCount(mesh).toLocaleString()} verts · ${ms} ms`);
      } catch (err) {
        setStatus(`error: ${(err as Error).message}`);
      }
    });
  }

  // --- controls ---
  panel.addLabel('Mesh');
  const status = panel.addInfo('not generated');
  if (opts.extraControls) opts.extraControls(panel);
  panel.addDropdown<MeshMethod>([
    { value: 'knn-graph', label: 'knn graph (local Delaunay)' },
    { value: 'ball-pivoting', label: 'ball pivoting (surface)' },
    { value: 'marching-cubes', label: 'marching cubes (tube/shell)' },
  ], method, (v) => { method = v; });
  panel.addSlider('seed pts', { min: 500, max: 20000, step: 500, initial: seedTarget, format: (v) => `~${(v / 1000).toFixed(1)}k` },
    (v) => { seedTarget = v; });
  panel.addSlider('max edge ×', { min: 1.5, max: 5, step: 0.1, initial: maxEdgeMult, format: (v) => `${v.toFixed(1)}×` },
    (v) => { maxEdgeMult = v; });
  if (sizeMode) {
    panel.addSlider('fill holes ≤', { min: 0, max: 300, step: 10, initial: fillHoleMaxEdges, format: (v) => v === 0 ? 'off' : `${v} edges` },
      (v) => { fillHoleMaxEdges = v; });
  } else {
    panel.addSlider('keep boundary', { min: 0, max: 6, step: 1, initial: keepBoundaryLoops, format: (v) => v === 0 ? 'fill all' : `${v} loop${v > 1 ? 's' : ''}` },
      (v) => { keepBoundaryLoops = v; });
  }
  panel.addSlider('radius ×', { min: 0.5, max: 6, step: 0.1, initial: radiusMult, format: (v) => `${v.toFixed(1)}×` },
    (v) => { radiusMult = v; });
  panel.addSlider('mc res', { min: 24, max: 160, step: 8, initial: resolution, format: (v) => v.toFixed(0) },
    (v) => { resolution = v; });
  panel.addSlider('normal k', { min: 6, max: 40, step: 1, initial: normalK, format: (v) => v.toFixed(0) },
    (v) => { normalK = v; });
  panel.addCheckbox('Show mesh', showMesh, (v) => { showMesh = v; meshObj.visible = v && currentMesh != null; });
  panel.addCheckbox('Show seeds', showSeeds, (v) => { showSeeds = v; seedBuffer.visible = v && currentMesh != null; });
  panel.addButton('Generate mesh', () => generate((s) => { status.textContent = s; }));
  panel.addButton('Download OBJ', () => {
    if (currentMesh) downloadObj(currentMesh, `${fileName()}.obj`);
    else status.textContent = 'generate a mesh first';
  });

  return { clearMesh };
}
