# `src/` architecture

The code is organized into small, focused layers. Each file has a one-line header explaining what it contains.

## Layers

```
math/         Pure math primitives. No Three.js, no DOM.
solvers/      Numerical solvers: root finder + Newton-based variety samplers.
embeddings/   High-dimensional embeddings CP^n → bigger space.
projections/  Pure functions CPnPoint → R^3, plus random projection matrices.
viewer/       Three.js infrastructure (Scene, PointBuffer).
export/       Composable sample-and-embed pipeline + CSV / NPY / metadata writers.
examples/     Predefined varieties split by category (curves, surfaces, …, singularities, intersections).
```

The dependency direction is strict: `math/` knows about nothing else; `solvers/`, `embeddings/`, `projections/` use `math/`; `examples/` uses `math/`; `viewer/` and `export/` sit on top.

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
- `polynomial.ts` — Poly type, `poly()` constructor, evaluate, gradient, restrictToLine. Intentionally minimal; see [`docs/polynomials.md`](../docs/polynomials.md)
- `unitary.ts` — U(n) matrices and plane-rotation generators
- `color.ts` — phase01 and hueToRgb for point cloud coloring

### `solvers/`
All samplers share a unified API: `sampleX(F, { numPoints })` returns `CPnPoint[]`.
- `rootfind.ts` — Durand-Kerner univariate complex root finder
- `hypersurface.ts` — sampleHypersurface, sampleHypersurfaceReal (random walk via line intersection)
- `intersection.ts` — sampleCompleteIntersection (non-square Newton for k equations)
- `link.ts` — sampleLink, sampleFiber (sphere-constrained Newton)
- `_newton.ts` (internal) — shared Newton scaffold and tolerance constants used by link/intersection

### `embeddings/`
- `veronese.ts` — ν_d : CP^n → CP^N, multinomial-weighted monomials
- `projector.ts` — CP^{k-1} → R^{k²} via rank-1 Hermitian projector

### `projections/`
- `affine.ts` — affineChart, realAffineChart, full affine coord helpers
- `stereographic.ts` — S^3 ⊂ C^2 → R^3 from the north pole
- `linear.ts` — apply a target×source projection matrix
- `randomMatrix.ts` — randomOrthoMatrix for random projections to R³
- `slice.ts` — sliceVisibility, displayAxesOrthogonalTo
- `compactify.ts` — ball compactification v ↦ v·scale/(scale+|v|)

### `viewer/`
- `Scene.ts` — Three.js boilerplate: renderer, camera, OrbitControls, animation loop
- `PointBuffer.ts` — thin THREE.Points wrapper exposing positions/colors (and optional custom attributes)
- `overlay.ts` — DOM panel helpers (createPanel, addSlider, addDropdown, addCheckbox, addButton)

### `export/`
- `pipeline.ts` — `sampleVariety(ex)`, `embedPoints(points, opts)`, `embeddingDim(numVars, opts)`, `sourceVars(ex)`
- `csv.ts` — `toCsv`, `downloadCsv`
- `npy.ts` — `toNpy`, `downloadNpy` (NumPy v1.0 binary)
- `metadata.ts` — sidecar JSON descriptor (variety + sampling + embedding + shape)

### `examples/`
Predefined varieties, exported both as named constants and as collection arrays.
- `types.ts` — `Example` discriminated union (`hypersurface | intersection | singularity`)
- `curves.ts` — CP² / RP² (Fermat, Weierstrass, Klein, nodal/cuspidal, hyperelliptic, …)
- `surfaces.ts` — CP³ / RP³ (Fermat cubic, K3, Steiner)
- `threefolds.ts` — CP⁴ / RP⁴ (Fermat quintic Calabi-Yau, real quartic 3-fold)
- `singularities.ts` — isolated singularities in C² and C³ (A_k, E_6, E_8, …)
- `intersections.ts` — complete intersection systems in CP³/CP⁴/CP⁵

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
