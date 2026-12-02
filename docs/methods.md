# Choice of sampling method

Sampling a variety V is not a single problem — different methods work
better for different V. This doc maps the landscape so the right tool is
reachable for each case. As we add solvers, each one becomes another file
in `src/solvers/`; the export pipeline dispatches on what's appropriate,
not on what's been implemented.

## Methods we have

### `sampleHypersurface` — line intersection + random walk

For a single polynomial F. Walks along random complex lines, solving the
resulting univariate polynomial by Durand-Kerner. By Bezout, a degree-d
hypersurface meets a generic line in d points, so each line yields up to
d new samples.

- ✅ Codimension 1, low-to-moderate degree, smooth.
- ❌ Codimension > 1 (generic line misses V entirely).
- ❌ Very high degree (univariate solver accumulates spurious roots near
  the disk boundary).
- ⚠️ Bias toward components in "large" basins on the projective sphere.

### `sampleCompleteIntersection` — damped non-square Newton

For a system `F_1, ..., F_k`. Random starts on the sphere, corrected by
the damped minimum-norm step `Δz = J* (J J* + λI)^{-1} F` with adaptive
Levenberg–Marquardt λ and step acceptance (the complex twin of
`sampleRealSystem` below).

- ✅ Codimension k > 1, smooth.
- ✅ Overdetermined / rank-deficient systems (e.g. the twisted cubic in
  CP³: codim 2 cut by 3 quadrics) — the `+λI` keeps the Gram solve well
  defined where `J J*` is singular on V.
- ❌ Small components — random starts rarely hit small basins.
- ❌ Systems where Bezout number ≫ true component count: many random
  starts converge to the same isolated point.

### `sampleLink` / `sampleFiber` — sphere-projected Newton

For singularities (`F: C^n → C, df(0) = 0`). Random sphere points,
Newton-corrected with reprojection to the sphere. Link samples
`V(F) ∩ S^{2n-1}_ε`; fiber enforces `arg F = θ` on the sphere.

- ✅ Isolated singularities at small ε. Topology of the singularity is
  faithfully captured.
- ❌ Non-isolated singularities: dimension of the link is > expected,
  Newton may converge to arbitrary points.

### `sampleRealSystem` — Levenberg–Marquardt Gauss–Newton (real, closure-based)

For an arbitrary smooth real system `F: R^n → R^k` given as a JavaScript
closure (trig, exp, matrix words — not tied to the `Poly` representation).
Random starts are drawn from a per-variable box and projected onto
`V = F⁻¹(0)` by the damped step `Δx = Jᵀ(JJᵀ + λI)⁻¹F`, with adaptive λ
(Levenberg–Marquardt) and step acceptance. An optional `keep` predicate
restricts the cloud to an inequality region (e.g. angle bounds), applied
after correction since Newton may carry a point outside the start box.

The point: the `+λI` regularization keeps the step well-defined where
`rank(J) < k` — the **overdetermined / rank-deficient** case, more
equations than the true codimension, with a positive-dimensional solution
set. (`intersection.ts` now uses the same damped step over C.) Lives in
`solvers/realsystem.ts`; systems are catalogued in `src/examples/` as the
`real-system` kind. Jacobians: exact via forward-mode AD when the residual
is written as a `Scalar<S>` formula (`math/dual.ts`, see fig8), analytic if
supplied, finite differences otherwise — a residual closure alone is enough.

- ✅ Positive-dimensional real varieties; rank-deficient / overdetermined
  systems; non-polynomial (transcendental) equations.
- ✅ Each random start lands on a different point of `V`, so the cloud sweeps
  the whole component (same idea as the link sampler, generalized).
- ❌ Small or thin components — random box starts rarely hit small basins,
  so the accept rate (and wall-clock) suffers as the dimension drops.
- ⚠️ Sampling density is non-uniform w.r.t. the variety's volume form (fine
  for visualization; for ML, add volume-form rejection — see below).

## Methods we'd add

### Improved Newton (low-hanging fruit, near-term)

These are tactical improvements to the existing solvers, not new methods:

- **Armijo line search / damped Newton.** After computing Δz, halve the
  step if the residual didn't decrease, up to ~10 retries. ~15 lines.
  Expands the basin of attraction considerably; should be on by default.
- **Levenberg–Marquardt damping.** ✅ Done in `intersection.ts` (and
  `realsystem.ts`, which always had it): solve `(JJ* + λI) w = F` with
  adaptive λ and step acceptance. Still to do for `link.ts`/`fiber`,
  whose single-equation step has no Gram solve but would benefit from
  step acceptance.
- **Stratified starts.** Partition the sphere into cells; draw one start
  per cell. Reduces variance in basin coverage.

These belong inside the existing solver files. The interface doesn't
change.

### Homotopy continuation (medium-term, separate solver)

The standard tool of numerical algebraic geometry. To solve `F = 0`,
construct a parameterized family `H(z, t) = (1-t) G(z) + t F(z)` where
G is a "start system" with known solutions. Track each solution of
G = 0 from t = 0 to t = 1; the tracked endpoint is a solution of F = 0.

**Why it matters here.**
- Each path computed *independently* finds a distinct solution. No
  basin-of-attraction lottery.
- A square system's full solution set: Bezout-many paths give all
  isolated solutions.
- Singular endpoints can be handled with **endgames** (Cauchy, Newton
  series, power series).
- Combined with witness sets (below), it's the workhorse for
  positive-dim components and irreducible decomposition.

**What's involved.**
- A path tracker: predictor (Euler / RK4 step in t) + corrector (Newton
  step in z). Step-size adaptation: shrink when corrector doesn't
  converge fast, grow when it does.
- A start system. Two standard families:
  - **Bezout**: G_i(z) = z_i^{d_i} − c_i (one univariate per equation).
    Easy to enumerate solutions; many paths.
  - **Polyhedral**: Newton polytope based; fewer paths, more setup.
- Endgames for singular endpoints.

A minimal first version: straight-line homotopy, fixed-step Euler
predictor, Newton corrector, no endgames. Maybe 200 lines.

**References.**
- Sommese & Wampler, *The Numerical Solution of Systems of Polynomials
  Arising in Engineering and Science*, World Scientific 2005. The
  standard textbook.
- Bertini (binary): https://bertini.nd.edu/
- HomotopyContinuation.jl (Julia, modern, very readable code):
  https://www.juliahomotopycontinuation.org/

### Witness sets (medium-term, the right unifying abstraction)

A **witness set** for a d-dim irreducible component `C ⊂ V(F)` is the
triple `(F, L, W)` where:
- F is the defining system.
- L is a generic linear subspace of complementary codimension d.
- `W = C ∩ L` is a finite set of points cut out by L.

A positive-dim component is represented by sample points from a generic
slice, not by an explicit parameterization. Sampling *more* points on C
means moving L to L', and tracking the witness points from W to W' via
homotopy. This is the standard way to sample positive-dim components in
numerical algebraic geometry.

**What it unifies.**
- A hypersurface = witness set with `codim L = 1`.
- A codim-k complete intersection = witness set with `codim L = k`.
- A reducible variety = disjoint union of witness sets, one per
  irreducible component.
- A singular variety's smooth and singular strata = witness sets at
  different dimensions.

A sketch of the type:

```ts
export type WitnessSet = {
  system: Poly[];           // F
  sliceNormals: number[][]; // L: rows of a generic real/complex matrix
  slicePoints: CPnPoint[];  // W = V(F) ∩ L
  dim: number;              // implicit: numVars - rank(system) - L.length
};
```

Sampling more points on the component means computing
`W' = V(F) ∩ L'` from W via homotopy, where L → L' is a path of
slicing hyperplanes. Each path is a single homotopy continuation run.

This is the abstraction to grow into. The current dispatch
(`hypersurface | intersection | singularity`) in
[`src/examples/types.ts`](../src/examples/types.ts) is a stopgap — fine
for now, but once we have witness sets, several of the current solvers
collapse into one.

### Volume-form rejection sampling (for ML datasets)

Each sampled point z carries a weight inversely proportional to the
probability we sampled it. Accept with probability proportional to
`(volume of V at z) / (sampling probability)` to recover *uniform*
sampling w.r.t. the natural Riemannian volume form.

For V cut out by `F_1, ..., F_k` in CP^n with Fubini-Study metric, the
volume form is `det(J J*)^{-1/2}` times the ambient FS volume — modulo
careful tracking of the slice if we're sampling via line/sphere
intersection.

Concretely: take any biased sampler we have, compute the weight per
point, normalize, and accept-reject. The result is much smoother
distributions on V. Important for ML pipelines where input distribution
matters; less important for visualization.

### Deflation for isolated singularities

For an isolated singular point where rank(J) drops, the Newton iteration
degrades. Leykin–Verschelde–Zhao deflation adds auxiliary variables
encoding the rank deficiency, restoring a square system with a smooth
solution at the deflated singularity. Then Newton converges quadratically.

Standard in numerical algebraic geometry. Probably the right way to make
`sampleCompleteIntersection` work on, say, the cone over a smooth variety
or a nodal threefold.

### Other tools to consider

- **Real algebraic sampling** (Cylindrical Algebraic Decomposition, CAD):
  exact but slow, mostly for small examples. Not a priority.
- **Tropical / polyhedral methods** (T. Theobald, T. de Wolff): useful
  when the polytope structure is special. Specialized.
- **Bertini's Cascade / Numerical irreducible decomposition**: decompose
  V into irreducible components without knowing them in advance.
  Builds on witness sets. Worth aiming for once witness sets exist.

## A target file layout

```
src/solvers/
  hypersurface.ts          line walk            ← existing
  intersection.ts          non-square Newton    ← existing
  link.ts                  sphere-projected     ← existing
  homotopy.ts              path tracker         ← planned
  witness.ts               WitnessSet ops       ← planned
  deflation.ts             singularity handler  ← planned (maybe)
```

Each file exports `sample<X>(input, opts)` returning `CPnPoint[]` or
`WitnessSet`. The caller picks the right one for the variety at hand.
The export pipeline dispatches on variety kind and quality of result, not
on which solver implementation is at hand.

## Working agreement for adding a new method

1. Land a 1-paragraph description in this file *before* code, including
   what it's good and bad at.
2. Write the math in [math.md](math.md) (one section under "Samplers").
3. Add `solvers/<name>.ts` with the function and its tests.
4. Open the pipeline dispatch to it.

The goal: a collaborator should be able to *choose* a method by reading
this file and pick the right tool, not by reading the source.
