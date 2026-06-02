# Performance notes

Read this *before* optimizing. The code is small and mostly fast enough;
premature optimization at the cost of math clarity is the wrong tradeoff.
This doc is a punch list, ordered by bang per buck, that you and a
collaborator can work through over time.

## Where time goes today

For a typical run (10k–100k points, polynomial degree 2–6):

1. **Newton iteration** dominates. Each iteration does O(terms · n) work for
   the function value, O(terms · n) for the gradient, and O(k³) for the
   Gram-matrix solve.
2. **Polynomial evaluation in the inner loop** — `evaluate` and `gradient`
   get called per Newton iteration per sample. They walk the term list
   every time, recomputing all the monomial values.
3. **GC pressure from `Complex` allocation** — `Complex = {re, im}`. Every
   arithmetic op allocates a fresh object. Invisible to a flat-time profile
   but shows up as minor-GC pauses, especially for clouds in the 50k+
   range or when running with high Newton iteration counts.

For sampling Barth (80k pts) or the slice-quartic 3-fold (300k pts), GC and
per-term polynomial work dominate.

## High-level constraints

The current code prioritizes:
- Math clarity — `Complex` as `{re, im}`, `Poly` as a term list, functional
  ops everywhere.
- Composability — pure functions, no in-place updates outside hot paths.
- Type safety — `CPnPoint = Complex[]`.

Faster alternatives lose some of these. Any optimization should preserve
the **public** API of `math/`, `solvers/`, etc., so demos and examples
don't have to change. Confine the unpleasant code to private helpers
(prefix with `_`) or to internal modules.

## Optimization candidates, in priority order

### 1. Precompute gradient polynomials (small change, math correctness win)

`gradient(F, z)` derives ∂F/∂z_k at each call by the "evaluate the full
monomial, then divide by z_k" trick. This trick is:

- **Buggy**: when `z_k = 0`, the divide blows up, and the current code
  silently drops the term — even though the derivative ∂/∂z_k of
  `c z_k z_v^...` at z_k = 0 is well-defined and nonzero. See the
  `if (zk2 < 1e-30) continue` in [`polynomial.ts:235`](../src/math/polynomial.ts#L235).
- **Wasteful**: the same monomial is recomputed for each variable.

The right fix: for a fixed F, build the n polynomials `∂F/∂z_0, ...,
∂F/∂z_{n-1}` once (symbolic differentiation of the term list), store them
alongside F, and let `gradient(F, z)` be n evaluations.

Probably 2× on Newton-bound runs, and removes a real correctness hole.
This should be done first.

### 2. Flat-array `Complex` inside hot loops (medium change, big win)

Keep `Complex = {re, im}` at module boundaries — it's lovely to read and
write. Internally, rewrite the hot paths to operate on `Float64Array` of
length 2n with re/im interleaved (or split into two Float64Arrays — split
is friendlier to SIMD if we ever go there). Hot paths to target:

- `evaluate`, `gradient` in `polynomial.ts`
- `apply`, `compose` in `unitary.ts`
- The Newton inner loops in `intersection.ts` and `link.ts`
- `projectorEmbed`, the Veronese inner loop

Wrap the flat helpers in functions that take/return `Complex` /
`CPnPoint`. Public API unchanged.

Expected win: 5–20× on Newton-heavy runs. Bigger change; do after #1.

### 3. Precompile term structure

`Poly.terms` is a list of `Monomial = { exponents: number[], coeff: Complex }`.
A "compiled" Poly with one `Float64Array` of coefficients (real and imag
interleaved) and one `Int32Array` of exponents (flattened, length
`terms.length * numVars`) is friendlier to V8's optimizer and to vectorized
code. Build at example construction time; transparent to callers.

### 4. Cache shared sub-monomials

For F with many terms sharing structure (e.g., Barth sextic), monomial
values can be reused. If F has both `X^3 Y` and `X^3 Z`, the value `X^3`
is computed twice. A small precomputed "monomial trie" pays off only
when terms.length is large and degrees are non-trivial.

Worth it only for high-degree, many-term polynomials.

### 5. Auto-`collect` in DSL operations

`add(F, G)` concatenates `F.terms ++ G.terms` without merging duplicates.
Long DSL expressions accumulate redundant terms; every `evaluate` then
walks them all. Either auto-`collect` inside `add`/`mul`/`scale`, or add
a warning in dev when a Poly has > k× the canonical number of terms.

Tiny, no API change.

### 6. Streaming export

[`toCsv`](../src/export/csv.ts) builds the full CSV string in memory.
For 300k × 36 doubles that's ~100 MB of string. Fine for the browser
(it has to hold the Blob anyway); the Node CLI should write through
`fs.createWriteStream` instead — eliminates a doubled-memory peak when
the user is exporting big datasets.

### 7. GPU-resident point clouds

For very large clouds (1M+ points) the Three.js attribute update is the
bottleneck in the viewer, not the sampler. WebGPU compute pipelines could
move the projection to the GPU. Not worth the complexity until cloud
sizes routinely exceed 500k.

## What NOT to optimize

- **Polynomial DSL construction**. Authoring an example is human-rate. A
  10× slowdown would be invisible.
- **CSV export precision**. The current 8 digits is fine for everything we
  care about. Don't reduce it to "save space".
- **`viewer/overlay.ts`**. DOM construction is one-time.
- **Code style for the sake of cleverness**. If you can't explain the
  optimization to a mathematician collaborator in one sentence, it's not
  worth the complexity.

## How to profile

**Browser viewer**: Chrome DevTools → Performance → record while the demo
animates. Look at the "Scripting" time. Garbage Collection entries that
total > 5% of the frame are the Complex-allocation tell.

**CLI exporter**: run with `node --inspect-brk --enable-source-maps`,
attach Chrome DevTools, and profile. Or use the simpler
`console.time('sample') / console.timeEnd('sample')` around
`sampleVariety(...)` calls in `scripts/export.ts`.

**A coarse rule**: divide total sample time by point count. If it's
worse than ~5 µs/point at degree 2–4, the sampler needs work. Below
that, look elsewhere (export, projection, viewer).

## Working agreement

Open an issue / PR / branch per item above. Each optimization should ship
with a benchmark (a test that runs `sampleX` on a fixed example and asserts
a wall-clock budget) so we don't regress.
