# Polynomial system: design

The polynomial layer in this repo is deliberately **tiny**. It exists to be
the thing solvers consume, and nothing else. This doc captures the current
state, the requirements a richer system has to meet, and — as of June 2026 —
a **concrete proposal** ("algebra on the canonical term list", below),
with the original menu of alternatives kept underneath for the record.

A collaborator should read this, push back on anything that looks wrong,
and propose alternatives. We commit to a direction *together*. The
proposal is not implemented; nothing lands until it survives discussion.

## What exists now

`src/math/polynomial.ts` is intentionally minimal. Public surface:

- `Poly` — `{ numVars: number, terms: Monomial[] }`. Term list.
- `Monomial` — `{ exponents: number[], coeff: Complex }`.
- `poly(numVars, terms)` — minimal constructor. Each term is
  `[e_0, ..., e_{numVars-1}, coeff]`. Used by examples; the only way to
  build a Poly today.
- `evaluate(F, z) → Complex`.
- `derivative(F, k) → Poly`. Symbolic ∂F/∂z_k on the term list. Exact.
- `gradient(F, z) → Complex[]`. Evaluates the cached symbolic
  derivatives. (The old divide-by-z_k version silently dropped terms on
  coordinate hyperplanes; that bug is gone.)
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

**Done** (see the proposal below and `math/algebra.ts`):
`add(pow(X, 3), pow(Y, 3), pow(Z, 3), pow(W, 3))` with
`const [X, Y, Z, W] = vars(4)`, plus `eq(lhs, rhs)` so a definition reads
the way the equation is written. The old positional
`poly(4, [[3,0,0,0,1],...])` constructor remains as the low-level form
the algebra compiles into.

### Symbolic differentiation

**Done** (see `derivative` in polynomial.ts): `∂F/∂z_k` as a Poly,
cached per F in a WeakMap; `gradient(F, z)` is n evaluations of the
precomputed gradient-polys. Trivial on a term list, hard to get wrong,
fast. Whatever richer system we build must keep this property.

### Programmatic construction

Code that *generates* polynomials from other polynomials:

- Homotopy continuation: `H(z, t) = (1-t) G(z) + t F(z)` per path.
- Veronese composition as substitution (cleaner than the current bespoke
  embedding code).
- UI sliders building parameterized families.
- Numerical integration over a parameter, etc.

This needs some primitive algebra (add, multiply, scale, compose). Not
necessarily as a public DSL — just as something usable from within the
library. **Done**: `math/algebra.ts` (see proposal below); e.g. the
quartic 3-fold's 15-term expansion is now written as
`sub(pow(Q, 2), mul(3, ...))` and the hyperelliptic family is generated
from its affine equation y² = f(x).

### Polynomial substitution

`substitute(F, σ_0, ..., σ_{n-1})` returns the polynomial obtained by
replacing each z_i with σ_i. Subsumes `restrictToLine`, Veronese
composition, coordinate changes. **Done** (`substitute` in
`math/algebra.ts`); `restrictToLine` stays as the optimized special
case, tested against it.

### Non-polynomial varieties

**Done** (see `math/system.ts`): the solvers take a `System` interface
(`evaluate` + optional `jacobian`). `polySystem` implements it
symbolically from a Poly list; `adSystem` (`math/dual.ts`) implements it
for closed-form transcendental systems with exact forward-mode AD
Jacobians; a bare closure falls back to finite differences. Whatever
richer polynomial system we build must keep the `polySystem` adapter
trivial.

### Serialization / display

Polys round-trip to and from a human-readable form. Pretty-print to a
string (for tests, error messages, dataset metadata sidecars). Maybe
LaTeX output for docs.

## Proposal: algebra on the canonical term list

*Status: approved and implemented 2026-06-10 (`src/math/algebra.ts`; all of
`src/examples/` now authored with it, guarded by an exact-equality snapshot
test against the pre-migration term lists). One deliberate deviation from
the text below: `restrictToLine` keeps its optimized univariate
implementation — it sits on the hypersurface sampler's hot path — and is
instead verified against `substitute` by a test, so the general engine and
the special case can never drift apart.*

One representation — the existing term list — plus ~120 lines of algebra
in a new `src/math/algebra.ts`. No parser, no expression trees, no
generic rings. This is Direction B with the second representation
removed: since every constructor immediately normalizes into the
canonical term list, the "tree" is just the nesting of ordinary function
calls, and there is nothing to keep in sync.

`polynomial.ts` stays the minimal solver contract (`Poly`, `evaluate`,
`derivative`/`gradient`, `restrictToLine`); `algebra.ts` is construction
and manipulation on top of it. The solvers and the `polySystem` adapter
(math/system.ts) are untouched.

### The API

```ts
type PolyLike = Poly | number | Complex;   // scalars promote to constants

function vars(numVars: number): Poly[];    // the generators z_0, ..., z_{n-1}
function constant(c: number | Complex, numVars: number): Poly;

function add(...terms: PolyLike[]): Poly;
function mul(...factors: PolyLike[]): Poly;
function neg(p: PolyLike): Poly;
function sub(a: PolyLike, b: PolyLike): Poly;     // a − b
function eq(lhs: PolyLike, rhs: PolyLike): Poly;  // lhs − rhs; reads as "lhs = rhs"
function pow(p: PolyLike, e: number): Poly;       // e a non-negative integer

function substitute(F: Poly, sigma: Poly[]): Poly; // z_i ↦ sigma[i]
function degree(F: Poly): number;                  // max total degree
function equals(F: Poly, G: Poly, tol?: number): boolean;
function format(F: Poly, names?: string[]): string; // "Y^2·Z - X^3 + X·Z^2 - Z^3"
```

`add` and `mul` are variadic and accept scalars anywhere (the ambient
variable count is inferred from the first `Poly` argument; at least one
argument must be a `Poly`). Mixing variable counts throws with a message
naming both counts. `eq(lhs, rhs)` is just `sub` under a name that lets a
definition read the way the mathematics is written.

### What the examples look like

```ts
const [X, Y, Z] = vars(3);

// before:  poly(3, [[3,0,0,1],[0,3,0,1],[0,0,3,1]])
const FERMAT_CUBIC = add(pow(X, 3), pow(Y, 3), pow(Z, 3));

// before:  poly(3, [[0,2,1,1],[3,0,0,-1],[1,0,2,1],[0,0,3,-1]])
// label:   "Y²Z = X³ − XZ² + Z³"  — eq() makes the code match the label
const WEIERSTRASS = eq(mul(pow(Y, 2), Z),
                       add(pow(X, 3), mul(-1, X, pow(Z, 2)), pow(Z, 3)));

// before:  poly(3, [[3,1,0,1],[0,3,1,1],[1,0,3,1]])
const KLEIN_QUARTIC = add(mul(pow(X, 3), Y), mul(pow(Y, 3), Z), mul(pow(Z, 3), X));
```

Adding a variable no longer shifts every term; a typo'd exponent is a
visible `pow(X, 3)` rather than a misplaced integer in a row of zeros.

### Semantics (the decisions that matter)

- **Normalization.** Every constructor returns a canonical term list:
  like monomials collected, terms with coefficient exactly 0 dropped
  (no epsilon — we don't silently change the mathematics), terms sorted
  by exponent vector (descending lex). Canonical form makes `equals`
  with `tol = 0` meaningful and regression tests deterministic.
- **Scalar promotion.** `number | Complex` arguments become constant
  polynomials in the inferred variable count. `mul(-1, X, pow(Z, 2))`
  is the idiomatic "−XZ²".
- **`substitute` is the one engine.** `restrictToLine(F, p, q)` becomes
  a 5-line wrapper: substitute z_i ↦ p_i + t·q_i (a degree-1 poly in
  one variable t) and read off the univariate coefficients. Veronese
  pull-backs and coordinate changes are the same call. One engine, one
  set of tests.
- **Errors are loud.** Mismatched numVars, negative or fractional
  exponents, wrong-length substitution lists: all throw immediately at
  construction time, with `format()`-ed context where possible.
- **Performance is a non-issue by construction.** All of this runs once,
  at variety-definition time. The solver hot loops consume the same
  term lists they consume today.

### What it buys beyond authoring

- **Homotopy-ready.** `H(z, t) = (1−t)·G(z) + t·F(z)` is `add(mul(...))`
  on polys with t adjoined as an extra variable — exactly the
  construction the path tracker (methods.md) needs, with ∂H/∂z and
  ∂H/∂t falling out of the existing symbolic `derivative`.
- **`format` for free.** Dataset metadata sidecars, error messages, and
  test failure output can finally show the polynomial instead of a term
  dump. (LaTeX output is a later variant of the same function.)
- **Parameterized families.** UI sliders and generated examples
  (hyperelliptic y² = f(x) of varying genus) build f by algebra instead
  of by exponent bookkeeping.

### Deliberately out of scope

- **A string parser.** `parse("X^3 + Y^3")` is *sugar* that can be added
  on top of this algebra later (Direction A's parser would compile to
  these very calls). It is not foundation, and we don't block on it.
- **Generic coefficient rings** (Direction C). If exact arithmetic ever
  matters, it's a new decision; nothing here forecloses it.
- **Non-polynomial expressions.** That escape hatch already exists and
  is shipped: the `System` contract + AD (`math/system.ts`,
  `math/dual.ts`). The algebra stays honestly polynomial.

### Migration plan (each step lands green)

1. `algebra.ts` with constructors + normalization, tested against
   algebraic identities ((F+G)·H = F·H + G·H, substitution composes,
   d/dz commutes with add/mul via the product rule, …).
2. `format` + `equals`, tested by round-tripping the existing catalog.
3. `substitute`; reimplement `restrictToLine` on top of it (existing
   solver tests are the guard).
4. Migrate `examples/` file by file. **Invariant test per file:** the
   new definition `equals` the old term list exactly (`tol = 0`) —
   stronger than comparing samples, and deterministic.
5. `poly()` stays: it is the low-level constructor the algebra compiles
   into, and remains right for machine-generated polynomials.

### Open questions for discussion

1. Is `eq(lhs, rhs)` a good idea, or too cute? (Drop it and write
   `sub` explicitly?)
2. Naming: `sub` = subtract vs. `substitute` spelled out — acceptable,
   or rename subtract to `minus`?
3. Should `format` use unicode superscripts (`X³Y`) or ASCII (`X^3*Y`)?
   Proposal: ASCII canonical (greppable, round-trippable later), unicode
   as an option.
4. Term order: descending lex is simplest; do we anticipate wanting
   grevlex (Gröbner conventions) badly enough to start there?

## Alternatives considered (the original menu)

Several distinct architectures could meet the requirements above. We
should pick one *deliberately* rather than re-implementing the previous
one. This section is the menu the proposal was chosen from.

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
2. **No correctness traps.** (The old `gradient` silently dropped terms
   on coordinate hyperplanes; the symbolic one fixed that.) Whatever we
   build keeps exact symbolic gradients — never silent failure.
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
