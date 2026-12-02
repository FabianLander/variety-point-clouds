# `src/` architecture

The code is organized into small, focused layers. Each file has a one-line header explaining what it contains.

## Layers

```
math/         Pure math primitives. No Three.js, no DOM.
solvers/      Numerical solvers: root finder + Newton-based variety samplers (poly + real).
embeddings/   High-dimensional embeddings CP^n → bigger space.
projections/  Pure functions CPnPoint → R^3, plus random projection matrices.
mesh/         Point-cloud → triangle mesh in R^3 (marching cubes, ball pivoting, knn graph). Pure, no Three.js.
viewer/       Three.js infrastructure (Scene, PointBuffer, loadCloud, stats HUD, mesh panel).
export/       Composable sample-and-embed pipeline + CSV / NPY / metadata writers.
examples/     The variety catalog: polynomial varieties by category (curves, surfaces, …,
              singularities, intersections) + real systems (fig8), with one id registry.
io/           Precomputed-cloud format (Float32 encode/decode + manifest). No fs, no DOM.
```

The dependency direction is strict: `math/` knows about nothing else; `solvers/`, `embeddings/`, `projections/` use `math/`; `examples/` defines data; `io/` is pure; `viewer/` and `export/` sit on top.

The solver boundary is the **System contract** (`math/system.ts`): a smooth
F: K^n → K^k presented by `evaluate` + optional `jacobian`. Three ways to
fulfill it — `polySystem` (symbolic derivatives, exact), `adSystem`
(forward-mode automatic differentiation via `math/dual.ts`, exact even for
trig/exp/matrix words), or a plain closure (finite-difference fallback).
Solvers never know which they were given.

## Data flow

The typical demo pipeline:

```
define polynomial         (math/polynomial.ts)
  ↓
sample variety            (solvers/{hypersurface,intersection,link}.ts)
  ↓
CPnPoint[]               (math/point.ts)
  ↓ optionally apply U(n) rotation each frame (math/unitary.ts)
  ↓
project to R^3            (projections/{affine,stereographic,linear,slice}.ts)
  ↓
write to GPU buffer       (viewer/PointBuffer.ts)
```

Alternatively, for ML data export:

```
define polynomial → sample variety → embeddings/{veronese,projector}.ts → CSV (export/csv.ts)
```

## File index

### `math/`
- `complex.ts` — Complex type and arithmetic
- `random.ts` — Box-Muller normal sampler
- `point.ts` — CPnPoint = Complex[], normalize, lineAt, sphere ops
- `polynomial.ts` — Poly type, `poly()` constructor, evaluate, symbolic `derivative`/gradient, restrictToLine. Intentionally minimal; see [`docs/polynomials.md`](../docs/polynomials.md)
- `algebra.ts` — polynomial algebra on the term list: `vars`/`add`/`mul`/`pow`/`eq`, `substitute`, `equals`, `format`. How `examples/` are authored; see [`docs/polynomials.md`](../docs/polynomials.md)
- `system.ts` — the solver-boundary contract: `ComplexSystem` / `RealSystem` (evaluate + optional jacobian), `polySystem` adapter, finite-difference fallbacks
- `dual.ts` — forward-mode automatic differentiation: `Scalar<S>` formula interface, dual numbers, `adSystem` (exact Jacobians for non-polynomial systems)
- `linalg.ts` — dense k×k solves (real + complex Gaussian elimination), used by the Newton solvers on their Gram matrices
- `unitary.ts` — U(n) matrices and plane-rotation generators
- `color.ts` — phase01 and hueToRgb for point cloud coloring

### `solvers/`
All samplers share a unified API: `sampleX(F, { numPoints })` returns `CPnPoint[]`.
- `rootfind.ts` — Durand-Kerner univariate complex root finder
- `hypersurface.ts` — sampleHypersurface, sampleHypersurfaceReal (random walk via line intersection)
- `intersection.ts` — sampleCompleteIntersection: damped (Levenberg–Marquardt) Gauss–Newton for any `ComplexSystem` (Poly list or closure); handles overdetermined / rank-deficient systems (e.g. the twisted cubic)
- `link.ts` — sampleLink, sampleFiber (sphere-constrained Newton, any single-equation `ComplexSystem`)
- `realsystem.ts` — sampleRealSystem: the real twin of intersection.ts for any `RealSystem` (trig, exp, matrix words), box starts + the same damped step
- `_newton.ts` (internal) — shared Newton scaffold, tolerance table, and LM damping constants

### `embeddings/`
- `veronese.ts` — ν_d : CP^n → CP^N, multinomial-weighted monomials
- `projector.ts` — CP^{k-1} → R^{k²} via rank-1 Hermitian projector

### `projections/`
- `affine.ts` — affineChart, realAffineChart, full affine coord helpers
- `stereographic.ts` — S^3 ⊂ C^2 → R^3 from the north pole
- `linear.ts` — apply a target×source projection matrix
- `randomMatrix.ts` — randomOrthoMatrix for random projections to R³
- `slice.ts` — sliceVisibility, displayAxesOrthogonalTo, and `makeSlicer` (slab slice R^d → R³ with boundary fade)
- `compactify.ts` — ball compactification v ↦ v·scale/(scale+|v|)
- `tumble.ts` — slow multi-plane rotation through SO(n) for animating projections

### `mesh/`
Pure R³ geometry (no Three.js): turn a sampled cloud into a triangle mesh.
- `index.ts` — `meshPointCloud(points, count, opts)` dispatcher over the three methods
- `types.ts` — `TriMesh` (positions/indices/normals) + counts
- `spatialGrid.ts` — uniform hash grid for neighbor queries
- `distanceField.ts` — unsigned distance field + `medianNearestNeighbor` spacing estimate
- `marchingCubes.ts` / `mcTables.ts` — isosurface extraction from the distance field
- `normals.ts` — PCA normal estimation with orientation propagation
- `ballPivoting.ts` — ball-pivoting surface reconstruction
- `knnTriangulate.ts` — per-point local Delaunay + voting ("knn graph")
- `fillHoles.ts` — boundary-loop detection and hole filling
- `downsample.ts` — voxel downsampling to a target seed count

### `viewer/`
- `Scene.ts` — Three.js boilerplate: renderer, camera, OrbitControls, animation loop
- `PointBuffer.ts` — thin THREE.Points wrapper exposing positions/colors (and optional custom attributes)
- `overlay.ts` — DOM panel helpers (createPanel, addSlider, addDropdown, addCheckbox, addButton)
- `loadCloud.ts` — browser loader for precomputed clouds: `loadCloud(id)` fetches `data/<id>.{meta.json,f32}` (relative paths), returns `null` if absent
- `stats.ts` — `Hud`: top-right FPS / frame-time / point-count overlay, `hud.tick(dt, extra)` per frame
- `meshPanel.ts` — `attachMeshPanel`: reusable overlay section wiring the mesh/ pipeline (downsample → mesh → OBJ download) to a point source; also `slugify`
- `sliceControls.ts` — `addSliceSliders`: per-hyperplane + thickness sliders wired to a `Slicer`

### `export/`
- `pipeline.ts` — `sampleVariety(ex)`, `embedPoints(points, opts)`, `embeddingDim(numVars, opts)`, `sourceVars(ex)`
- `csv.ts` — `toCsv`, `downloadCsv`
- `npy.ts` — `toNpy`, `downloadNpy` (NumPy v1.0 binary)
- `obj.ts` — `toObj`, `downloadObj` (Wavefront OBJ for a `TriMesh`)
- `metadata.ts` — sidecar JSON descriptor (variety + sampling + embedding + shape)

### `examples/`
The variety catalog: predefined varieties, exported both as named constants and
as collection arrays, with one registry of stable ids.
- `types.ts` — `Example` discriminated union (`hypersurface | intersection | singularity | real-system`)
- `registry.ts` — `ALL_EXAMPLES`, `REAL_SYSTEMS`, `getExample(id)`, `getRealSystem(id)`; consumed by the export CLI, the precompute CLI, and the cloud viewer
- `curves.ts` — CP² / RP² (Fermat, Weierstrass, Klein, nodal/cuspidal, hyperelliptic, …)
- `surfaces.ts` — CP³ / RP³ (Fermat cubic, K3, Steiner)
- `threefolds.ts` — CP⁴ / RP⁴ (Fermat quintic Calabi-Yau, real quartic 3-fold)
- `singularities.ts` — isolated singularities in C² and C³ (A_k, E_6, E_8, …)
- `intersections.ts` — complete intersection systems in CP³/CP⁴/CP⁵
- `fig8.ts` — figure-8 knot convex projective structures (real system, 6 vars / 9 eqns): SL₂(ℝ) matrix words written as a `Scalar<S>` formula, so the Jacobian is exact via AD

### `io/`
- `cloud.ts` — `encodeCloud`/`decodeCloud` (Float32, row-major `count × numVars`) + `CloudManifest` type. Pure: the CLI supplies fs, the browser supplies fetch.

## How to write a new demo

The typical pattern is ~30 lines. See [`demos/weierstrass-cubic/main.ts`](../demos/weierstrass-cubic/main.ts) for a full reference (sampling + rotation + export controls).

Minimal template:

```ts
import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { sampleHypersurface } from '../../src/solvers/hypersurface';
import { KLEIN_QUARTIC } from '../../src/examples/curves';
// ...other imports

const scene = new Scene();
const samples = sampleHypersurface(KLEIN_QUARTIC.F, { numPoints: 10000 });
const buffer = new PointBuffer({ capacity: samples.length });
scene.add(buffer);

scene.addAnimateCallback((dt) => {
  // For each frame: write positions/colors into buffer.positions/buffer.colors,
  // call buffer.setVisibleCount(n) and buffer.markUpdated().
});

scene.start();
```

For one-shot rendering (no animation), just write the buffer once and call `scene.start()` without registering a callback.

For UI: use `createPanel()` from `viewer/overlay.ts` to build sliders/dropdowns/checkboxes without re-doing the styling boilerplate.

For custom shaders or per-point sizes, pass a `THREE.ShaderMaterial` as `material` to PointBuffer, plus `extraAttributes` for per-point shader inputs — see [`demos/seifert-surface/main.ts`](../demos/seifert-surface/main.ts).

## Design principles

- **Pure functions over classes.** Projections, embeddings, and slice helpers return plain data (`[number, number, number] | null`, `Float64Array`). The viewer composes them.
- **Buffers exposed, not hidden.** `PointBuffer` exposes `positions` and `colors` arrays directly. Demos write to them in their per-frame logic.
- **No barrel exports.** Demos import from the specific file (`solvers/link`, not a barrel). Makes dependencies explicit.
- **Each layer can be used independently.** You can use `embeddings/` without `viewer/` (for export), or `viewer/` without `solvers/` (for rendering an existing point cloud).
