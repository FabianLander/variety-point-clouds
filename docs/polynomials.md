# Polynomial system: design

The polynomial layer in this repo is deliberately **tiny**. It exists to be
the thing solvers consume, and nothing else — no parser, no DSL, no
symbolic operations. The richer system is a separate project, to be
designed and built deliberately. This doc captures the current minimal
state, the requirements that the richer system has to meet, and a
*menu* of possible designs to discuss (not a fixed plan).

A collaborator should read this, push back on anything that looks wrong,
and propose alternatives. We commit to a direction *together*.

## What exists now

`src/math/polynomial.ts` is intentionally minimal. Public surface:

- `Poly` — `{ numVars: number, terms: Monomial[] }`. Term list.
- `Monomial` — `{ exponents: number[], coeff: Complex }`.
- `poly(numVars, terms)` — minimal constructor. Each term is
  `[e_0, ..., e_{numVars-1}, coeff]`. Used by examples; the only way to
  build a Poly today.
- `evaluate(F, z) → Complex`.
- `gradient(F, z) → Complex[]`. Has a **known bug** (silently drops
  derivative terms when a coordinate is zero). Marked with a TODO.
- `restrictToLine(F, p, q) → Complex[]`. Univariate restriction.

That's everything. ~100 lines. No tests outside math + solvers (which
exercise this API end-to-end).

The solvers (`sampleHypersurface`, `sampleCompleteIntersection`,
`sampleLink`, `sampleFiber`) consume `Poly` via `evaluate`, `gradient`,
`restrictToLine`. **This is the contract we want stable** while the
generation side gets rebuilt.

## What the richer system has to do

Whatever we build, it has to support these use cases. They drive the
design.

### Hand-authoring polynomials

Currently: `poly(4, [[3,0,0,0,1],[0,3,0,0,1],...])`. Positional, terse,
but error-prone (adding a variable shifts every term) and hard to read
once expressions get long. A mathematician collaborator should be able
to write `X^3 + Y^3 + Z^3 + W^3 = 0` in *some* form that compiles to a
Poly, with sensible error messages on bad input.

### Symbolic differentiation

Replace the buggy numerical `gradient`. For polynomial F and index k,
compute `∂F/∂z_k` as a Poly, cache it. Then `gradient(F, z)` becomes
n evaluations of precomputed gradient-polys.

Trivial on a term list, hard to get wrong, fast.

### Programmatic construction

Code that *generates* polynomials from other polynomials:

- Homotopy continuation: `H(z, t) = (1-t) G(z) + t F(z)` per path.
- Veronese composition as substitution (cleaner than the current bespoke
  embedding code).
- UI sliders building parameterized families.
- Numerical integration over a parameter, etc.

This needs some primitive algebra (add, multiply, scale, compose). Not
necessarily as a public DSL — just as something usable from within the
library.

### Polynomial substitution

`substitute(F, σ_0, ..., σ_{n-1})` returns the polynomial obtained by
replacing each z_i with σ_i. Subsumes `restrictToLine`, Veronese
composition, coordinate changes.

### Non-polynomial varieties

Eventually we want solvers that handle things that aren't polynomial:
transcendental functions, user callbacks, mixed systems. The current
`Poly`-only signature of the solvers blocks this.

The natural answer: solvers take a `System` interface
(`evaluate`, `jacobian`) and `Poly` implements that interface
symbolically while a numerical wrapper implements it via finite
differences. This isn't part of the polynomial system per se, but the
polynomial system has to make adapting easy.

### Serialization / display

Polys round-trip to and from a human-readable form. Pretty-print to a
string (for tests, error messages, dataset metadata sidecars). Maybe
LaTeX output for docs.

## Possible design directions

Several distinct architectures could meet the requirements above. We
should pick one *deliberately* rather than re-implementing the previous
one. This section is a menu, not a recommendation.

### Direction A: string parser + small algebra substrate

What we had before (and just deleted):

- A parser: `parse("X^2 + Y^2 + Z^2", ["X","Y","Z"])`.
- A small internal algebra (`add`, `mul`, `pow`, `scale`) that the
  parser compiles into and that programmatic code uses directly.
- Symbolic differentiation added as a new function on `Poly`.
- Substitution added as a new function on `Poly`.
- `System` interface added at the solver boundary.

**Pros**: familiar, low-risk, the parser was already working and tested.
Code is small and focused.

**Cons**: hand-rolled parsers are conservative — adding named constants,
rationals, or extensions costs effort each time. No real expression
manipulation (no simplification, no factorization).

### Direction B: expression-tree front end, term-list canonical form

Build polynomials via an expression tree (Add / Mul / Pow / Var / Const
nodes). Canonicalize to term list when handing to solvers.

- Hand-authoring uses the tree directly:
  `add(pow(X, 2), pow(Y, 2), pow(Z, 2))`.
- The parser, if present, also outputs trees.
- A `normalize` pass expands and collects into a `Poly` term list.
- Symbolic differentiation can happen on the tree (chain rule) or on
  the term list (per-monomial); the team picks.

**Pros**: flexible, naturally handles things like `(X + Y)^d` without
expanding. Easier to add non-polynomial operators (sin, exp) later if
needed — though those would step outside the `Poly` contract on
normalization.

**Cons**: two representations to keep in sync. More surface area.
"What's the canonical form" needs a clear rule.

### Direction C: full algebraic types, exact arithmetic option

Treat polynomial coefficients as a generic ring: `Poly<K>` where K is
the coefficient type. K = `Complex` for floats; K = `Rational` for exact
arithmetic; K = polynomials in a parameter for Hensel lifting; etc.

**Pros**: opens the door to exact algorithms (Gröbner bases, exact
resultants, Hensel lifting, Newton polygons for tropical methods).
Future-compatible with research applications.

**Cons**: significant TypeScript gymnastics. Generic ring is awkward in
TS, performance penalty for `Complex` (boxing). May be over-engineering
for this project.

### Direction D: "Polynomial as a function of coordinates"

A Poly is just a `(z: CPnPoint) → Complex` plus enough metadata
(numVars, degree, name) for solvers to reason about it. Coefficients are
opaque. Hand-authoring writes JavaScript:

```ts
const FERMAT_CUBIC = {
  numVars: 3,
  degree: 3,
  F: (z) => add(pow3(z[0]), pow3(z[1]), pow3(z[2])),
  gradient: (z) => [scale3(pow2(z[0])), scale3(pow2(z[1])), scale3(pow2(z[2]))],
};
```

**Pros**: trivially fast — no term-list overhead. Easy to express
piecewise / black-box polynomials. Symbolic differentiation requires a
shim, but numerical evaluation is direct.

**Cons**: gradients have to be authored by hand or via finite
differences. Loses the symbolic structure that the algorithm folks
(homotopy, witness sets) might want later.

### Direction E: borrow from an existing library

Use an existing symbolic library: `algebrite`, `mathjs`, `nerdamer`,
the Sympy ports, etc. Adapt its output into our Poly.

**Pros**: don't reinvent the wheel. The hard problems (parsing,
substitution, simplification) are someone else's already.

**Cons**: dependency footprint. Most JS algebra libs are general-purpose
and slow for tight numerical loops. Most don't have first-class complex
coefficients. Adapter layer can be subtle.

### Hybrid combinations

Most plausible: **A or B for representation + C or A for arithmetic +
direction D as the "non-polynomial" escape hatch via the `System`
interface**. The decisions decouple.

## Constraints we care about

Whichever direction wins, it has to satisfy:

1. **Solver contract is stable.** A `Poly` (or whatever) supports
   `evaluate(F, z)`, `gradient(F, z)`, `restrictToLine(F, p, q)` — or
   the equivalent through the `System` adapter.
2. **No correctness traps.** The current `gradient` silently drops
   terms; the new one cannot. Either symbolic gradients or
   finite-difference fallback, but never silent failure.
3. **Reasonable hand-authoring ergonomics.** Adding a new example
   shouldn't be a counting-zeros exercise.
4. **Performance acceptable at 50k–300k points.** See
   [performance.md](performance.md) for the standing concerns about
   `Complex` allocation in inner loops.
5. **Symbolic differentiation is usable from the homotopy code.** This
   is the medium-term motivation; we need ∂H/∂z and ∂H/∂t for path
   tracking.

## Working agreement

- Open the design discussion in a doc PR (update this file) *before*
  writing code.
- Land the chosen direction in small steps: representation first, then
  hand-authoring, then symbolic ops, then `System`-adapter at the
  solver boundary.
- Each step has tests against the **current** invariant: existing
  examples produce identical samples (within tolerance) after the
  rewrite.
- Keep `polynomial.ts` minimal until the new system can replace it
  wholesale. Don't half-migrate.

The previous parser + DSL is not a sunk cost — it was an exploration of
Direction A. Looking at the deleted code (commits before this rewrite)
is fine if it informs the new design, but we are not committed to it.
A different and better system is fully on the table.
