# Math notes

The math that the code assumes, in one place. Read this before adding a new
sampler or example so you don't have to re-derive the conventions.

## Points and coordinates

A **`CPnPoint`** is `Complex[]` — homogeneous coordinates in CP^{n-1}, or
equivalently a point in `C^n` mod scalar. Two CPnPoints represent the same
point in CP^{n-1} iff they differ by a nonzero complex scalar.

For real-locus sampling we still use `CPnPoint`, with `im = 0` throughout. A
real point in RP^{n-1} is a `CPnPoint` with all imaginary parts zero, modulo
real scaling.

Most code normalizes to `|p|^2 = Σ |p_k|^2 = 1`. This is a choice — any
nonzero rescaling represents the same projective point — but it's the
natural one because the Fubini-Study metric on CP^{n-1} is invariant under
U(n), and sphere-normalization picks a representative on the U(n)-orbit.

## Homogeneity

A polynomial `F(z_1, ..., z_n)` is **homogeneous of degree d** if every term
has exponents summing to d. Equivalent: `F(λ z) = λ^d F(z)` for all scalar
λ. If F is homogeneous and F(z) = 0, then F(λ z) = 0, so the zero set
V(F) ⊂ CP^{n-1} is well-defined.

Use `parseHomo(degree, expr, varNames)` or `homoPoly(degree, numVars, terms)`
to construct one with a runtime homogeneity check. Use `parse(expr, varNames)`
or `poly(numVars, terms)` for unrestricted polynomials (e.g., singularities,
which work in C^n affinely, not projectively).

## Gradients

`gradient(F, z)` returns the holomorphic gradient `(∂F/∂z_1, ..., ∂F/∂z_n)`
at z. For polynomials these are themselves polynomials.

For a real point z (im = 0 throughout) and a real-coefficient polynomial F,
the holomorphic gradient `∂F/∂z_k` coincides with the real partial
derivative `∂F/∂x_k`, with zero imaginary part. So Newton-correcting a real
sample using the holomorphic gradient still produces real steps.

## Residuals

The squared residual of a single equation is `|F(z)|^2`. For a system
`F_1, ..., F_k` it's `Σ_i |F_i(z)|^2`. The relevant tolerances live in
[`src/solvers/_newton.ts`](../src/solvers/_newton.ts):

- `ACCEPT_RESIDUAL2 = 1e-12` — keep a corrected sample if its squared
  residual is below this. Comfortably above double-precision noise; tight
  enough that "accepted" really means "on the variety".
- `CONVERGED_RESIDUAL2 = 1e-26` — Newton's inner loop exits early. Roughly
  machine precision squared.
- `DEGEN_GRADIENT2 = 1e-30` — gradient-norm cutoff below which a step is
  considered undefined and the iteration aborts.

These are tuned for double-precision arithmetic. If you find yourself
loosening them, the root cause is usually a non-converging Newton
iteration, not the tolerance.

## Samplers

### `sampleHypersurface` — line intersection + random walk

For a single polynomial F in n+1 homogeneous variables (so V(F) ⊂ CP^n):

1. Pick a random projective line `L = {p + t q : t ∈ C}`.
2. Restrict F to L: `F(p + t q)` is a degree-d univariate polynomial in t.
3. Solve via Durand-Kerner — get d roots (with multiplicity).
4. Each root yields a point on `V(F) ∩ L`.
5. Walk: from each new point, draw another random direction and repeat.

By Bezout, a generic line meets a degree-d hypersurface in exactly d
points, so each step expands the sample by up to d.

**Real version**: pick a real direction, keep only real roots. Real lines
meet a real hypersurface in some number ≤ d of real points (the rest are
complex conjugate pairs).

**What this method can't do**: codimension > 1 (a generic line in CP^n
misses V entirely if codim V > 1). Hence the separate complete-intersection
solver.

**Bias**: the walk is not uniform with respect to any natural measure.
Points near "small" features (cusps, narrow components) are systematically
under-sampled. For visualization this is fine; for ML datasets it can
matter. See [methods.md](methods.md) on volume-form rejection sampling.

### `sampleCompleteIntersection` — non-square Newton

For `k > 1` polynomials `F_1, ..., F_k` in n variables, line intersection
fails. Instead:

1. Pick a random starting point z_0 on the sphere in C^n.
2. Newton-correct: `z ← z - J* (J J*)^{-1} F`,
   where J is the k×n complex Jacobian whose i-th row is ∇F_i.

The step `Δz = J* (J J*)^{-1} F` is the **minimum-norm** solution of the
linearized underdetermined system `J Δz = F`. Equivalent to: minimize
‖Δz‖ subject to `J Δz = F`. This is the Moore-Penrose pseudoinverse of
the (k × n, k < n) Jacobian.

After Newton, accept if the squared residual is below `ACCEPT_RESIDUAL2`,
else discard.

**Conditioning**: near singular points of V, the Jacobian J drops rank
and `J J*` becomes ill-conditioned. The current Gaussian elimination
"skips" such columns, which produces inaccurate steps — see
[`src/solvers/_newton.ts`](../src/solvers/_newton.ts) and the corresponding
TODO in [performance.md](performance.md). The medium-term fix is
Levenberg–Marquardt damping; the long-term fix is a deflation step.

**Bias**: each component of V has a basin of attraction in C^n; random
starts hit basins in proportion to their measure on the sphere. Small
components are under-sampled.

### `sampleLink` — sphere-projected Newton

For `F : C^n → C` with isolated singularity at 0, the link
`V(F) ∩ S^{2n-1}_ε ⊂ S^{2n-1}` carries the topological information of the
singularity (Milnor's theorem):

1. Pick a random unit vector on the sphere of radius ε.
2. Newton-correct toward V(F), reprojecting to the sphere after each step.

For an isolated singularity and small ε, V(F) is transverse to the sphere,
so the constrained Newton converges fast.

### `sampleFiber` — Milnor fiber

For the same F, the Milnor fiber `arg F = θ` on the sphere. Imposed as one
real equation `Im(e^{-iθ} F) = 0` plus the sphere constraint; accepted
only if also `Re(e^{-iθ} F) > 0` (the correct ray, not the antipodal one).

## Embeddings

### Veronese `ν_d`

For homogeneous polynomial degree d, n variables:
`ν_d : CP^{n-1} → CP^{N-1}` where `N = C(n + d - 1, d)`, the number of
degree-d monomials. In coordinates:

```
ν_d(z) = ( √(d!/α!) · z^α )_α
```

over all monomials z^α with `|α| = d`, with `α! = α_1! α_2! ... α_n!`.

The multinomial weights make ν_d an **isometry** of the Fubini-Study metric:
`|ν_d(z)|^2 = |z|^(2d)`, and the FS metric on CP^{N-1} pulls back to the FS
metric on CP^{n-1}. So if z is unit-normalized, so is ν_d(z).

Why use it: ν_d "linearizes degree d". A degree-d hypersurface in CP^{n-1}
becomes a hyperplane (codimension 1 linear subspace) in the image of ν_d.

**Limitation**: the multinomial coefficient `d!/α!` overflows for d > ~20.
For larger degrees, work in log-space or use the projector embedding
directly without prior Veronese.

### Rank-1 projector `[v] ↦ vv*`

For a unit vector `v ∈ C^k`, the Hermitian matrix `P = v v*` has trace 1,
rank 1, and depends only on `[v] ∈ CP^{k-1}` (up to a phase that cancels).
So the map `[v] ↦ P` is a well-defined embedding
`CP^{k-1} → R^{k^2}` (Hermitian matrices, as a real `k^2`-dim space).

This gives a coordinate-free embedding of CP^{k-1} into Euclidean space
with no chart singularities. Composed with `ν_d`, any complex projective
variety embeds into `R^N` as an algebraic subset. Suitable for ML
pipelines: no charts, no discontinuities, isometric.

The image of `[v] ↦ vv*` is a real-algebraic variety in `R^{k^2}` cut out
by `P^2 = P`, `P^* = P`, `tr P = 1`. It's a smooth manifold (no
singularities) diffeomorphic to CP^{k-1}.

## Conventions

- **Sphere**: `|p|^2 = Σ|p_k|^2 = 1`.
- **Affine chart**: usually dehomogenize by the last coordinate.
  `affineChart(p)` returns three of the n complex affine coords as
  `[Re X_0, Im X_0, Re X_1]` (so a CP^n point lands in R^3 in a
  natural way); for CP^1 → S^2 the last coordinate is missing.
- **Sign of unitary**: `apply(M, p) = M · p` (left action of U(n) on
  column vectors).
- **CSV row order**: row-major. One point per row, columns are the
  components of the embedded vector. The sidecar `*.meta.json` is
  authoritative for column semantics.

## What we don't (yet) do

- Uniform sampling w.r.t. a natural volume form.
- Witness-set representation of positive-dim components.
- Homotopy continuation for finding *all* solutions of square systems.
- Singularity-aware sampling (deflation, endgames).
- Higher-precision arithmetic.

See [methods.md](methods.md) for the sampling-method roadmap.
