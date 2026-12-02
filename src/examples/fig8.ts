// Figure-8 knot: convex projective structures near the hyperbolic one.
// Transcribed directly from Fig8.nb in matrix-word form (not a flattened/expanded form).
//
// Built from two SL2(R) generators:
//   R(theta)  = [[cos, -sin], [sin, cos]]            rotation
//   Trans(t)  = [[e^t, 0], [0, e^-t]]                diagonal
// E1, E2 are fixed words in these generators (the two edge relations). Each is
// set equal to the identity (E - I = 0), giving 4 scalar equations apiece, plus
// one scalar "thurston" relation. With the notebook's substitutions
//   tA=tC=s,  tB=tD=t,  c1 = pi-a1-b1,  c2 = pi-a2-b2
// there are 6 free variables (s, t, a1, b1, a2, b2) and 9 equations.
//
// The residual is written once as a formula over an abstract Scalar<S>
// (math/dual.ts): instantiated with plain numbers it evaluates F, instantiated
// with dual numbers it yields the EXACT Jacobian by forward-mode automatic
// differentiation — no finite differences, despite sin/cos/exp throughout.

import type { Scalar } from '../math/dual';
import { adSystem } from '../math/dual';
import type { RealSystemExample } from './types';

type Mat2<S> = [S, S, S, S]; // row-major: [m00, m01, m10, m11]

function R<S>(theta: S, k: Scalar<S>): Mat2<S> {
  const c = k.cos(theta), s = k.sin(theta);
  return [c, k.neg(s), s, c];
}

function Trans<S>(t: S, k: Scalar<S>): Mat2<S> {
  return [k.exp(t), k.lit(0), k.lit(0), k.exp(k.neg(t))];
}

function mul<S>(a: Mat2<S>, b: Mat2<S>, k: Scalar<S>): Mat2<S> {
  return [
    k.add(k.mul(a[0], b[0]), k.mul(a[1], b[2])), k.add(k.mul(a[0], b[1]), k.mul(a[1], b[3])),
    k.add(k.mul(a[2], b[0]), k.mul(a[3], b[2])), k.add(k.mul(a[2], b[1]), k.mul(a[3], b[3])),
  ];
}

/** Product of an ordered list of matrices: word[0] . word[1] . ... . word[n-1]. */
function word<S>(ms: Mat2<S>[], k: Scalar<S>): Mat2<S> {
  let acc: Mat2<S> = [k.lit(1), k.lit(0), k.lit(0), k.lit(1)];
  for (const m of ms) acc = mul(acc, m, k);
  return acc;
}

// E1 and E2 with tA=tC=s, tB=tD=t already substituted (see Fig8.nb / E1[], E2[]).
function E1<S>(s: S, t: S, a1: S, b1: S, a2: S, c2: S, k: Scalar<S>): Mat2<S> {
  return word([
    Trans(k.neg(t), k), R(a1, k), Trans(s, k), R(a2, k), Trans(k.neg(s), k), R(a1, k),
    Trans(t, k), R(c2, k), Trans(k.neg(s), k), R(b1, k), Trans(s, k), R(c2, k),
  ], k);
}

function E2<S>(s: S, t: S, b1: S, a2: S, b2: S, c1: S, k: Scalar<S>): Mat2<S> {
  return word([
    Trans(k.neg(t), k), R(c1, k), Trans(s, k), R(b2, k), Trans(k.neg(t), k), R(b1, k),
    Trans(t, k), R(b2, k), Trans(k.neg(s), k), R(c1, k), Trans(t, k), R(a2, k),
  ], k);
}

function formula<S>(x: S[], k: Scalar<S>): S[] {
  const [s, t, a1, b1, a2, b2] = x;
  const pi = k.lit(Math.PI);
  const c1 = k.sub(pi, k.add(a1, b1));
  const c2 = k.sub(pi, k.add(a2, b2));

  const m1 = E1(s, t, a1, b1, a2, c2, k);
  const m2 = E2(s, t, b1, a2, b2, c1, k);

  // thurston: sin(b1)^2 sin(a2)^2 - sin(c1) sin(a1) sin(b2) sin(c2)
  const sb1 = k.sin(b1), sa2 = k.sin(a2);
  const thurston = k.sub(
    k.mul(k.mul(sb1, sb1), k.mul(sa2, sa2)),
    k.mul(k.mul(k.sin(c1), k.sin(a1)), k.mul(k.sin(b2), k.sin(c2))),
  );

  const one = k.lit(1);
  return [
    k.sub(m1[0], one), m1[1], m1[2], k.sub(m1[3], one),   // E1 - I
    k.sub(m2[0], one), m2[1], m2[2], k.sub(m2[3], one),   // E2 - I
    thurston,
  ];
}

const PI = Math.PI;

// Keep only points where all six triangle angles lie in [0, pi]
// (the two derived angles c1, c2 must also be valid).
const ANGLE_EPS = 1e-9;
function keep(x: number[]): boolean {
  const [, , a1, b1, a2, b2] = x;
  const c1 = PI - a1 - b1;
  const c2 = PI - a2 - b2;
  return [a1, b1, a2, b2, c1, c2].every((θ) => θ >= -ANGLE_EPS && θ <= PI + ANGLE_EPS);
}

export const FIG8: RealSystemExample = {
  kind: 'real-system',
  id: 'fig8',
  label: 'Figure-8 knot convex projective structures',
  varNames: ['s', 't', 'a1', 'b1', 'a2', 'b2'],
  // Start box: the two reals in [-2, 2], the four free angles in [0, pi].
  box: { lo: [-2, -2, 0, 0, 0, 0], hi: [2, 2, PI, PI, PI, PI] },
  keep,
  defaultPoints: 20000,
  ...adSystem({ numVars: 6, numEqs: 9, formula }),
};
