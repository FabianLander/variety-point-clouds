// Random-walk sampling of V(F) in CPn (or RPn) via line intersection.
import type { Poly } from '../math/polynomial';
import { restrictToLine } from '../math/polynomial';
import type { CPnPoint } from '../math/point';
import { normalize, randomDirection, realDirection, lineAt } from '../math/point';
import { findRoots, findRealRoots } from './rootfind';
import type { Complex } from '../math/complex';

export type HypersurfaceOptions = {
  numPoints?: number;
  branching?: boolean;
  maxInitialAttempts?: number;
};

type DirectionFn = (dim: number) => CPnPoint;
type RootSolver = (coeffs: Complex[]) => CPnPoint[];

function makeComplexSolver(p: CPnPoint, q: CPnPoint): RootSolver {
  return (coeffs) => findRoots(coeffs).map((t) => normalize(lineAt(p, q, t)));
}

function makeRealSolver(p: CPnPoint, q: CPnPoint): RootSolver {
  return (coeffs) =>
    findRealRoots(coeffs).map((t) => normalize(lineAt(p, q, { re: t, im: 0 })));
}

function findInitialPoint(
  F: Poly,
  direction: DirectionFn,
  solveRoots: (p: CPnPoint, q: CPnPoint) => RootSolver,
  maxAttempts: number,
): CPnPoint {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const p = direction(F.numVars);
    const q = direction(F.numVars);
    const f = restrictToLine(F, p, q);
    const pts = solveRoots(p, q)(f);
    if (pts.length === 0) continue;
    return pts[0];
  }
  throw new Error('Hypersurface sampler: failed to find any point on V(F)');
}

function sampleWith(
  F: Poly,
  opts: HypersurfaceOptions,
  direction: DirectionFn,
  solveRoots: (p: CPnPoint, q: CPnPoint) => RootSolver,
): CPnPoint[] {
  const target = opts.numPoints ?? 10000;
  const branching = opts.branching ?? true;
  const maxInitialAttempts = opts.maxInitialAttempts ?? 64;

  let current = findInitialPoint(F, direction, solveRoots, maxInitialAttempts);
  const out: CPnPoint[] = [current];

  while (out.length < target) {
    const q = direction(F.numVars);
    const f = restrictToLine(F, current, q);
    if (f.length <= 1) continue;

    const deflated = f.slice(1);
    const newPoints = solveRoots(current, q)(deflated);
    if (newPoints.length === 0) continue;

    if (branching) {
      for (const np of newPoints) out.push(np);
      current = newPoints[Math.floor(Math.random() * newPoints.length)];
    } else {
      const np = newPoints[Math.floor(Math.random() * newPoints.length)];
      out.push(np);
      current = np;
    }
  }
  return out;
}

/**
 * Sample numPoints on V(F) ⊂ CP^n by random-walk line intersection.
 */
export function sampleHypersurface(F: Poly, opts: HypersurfaceOptions = {}): CPnPoint[] {
  return sampleWith(F, opts, randomDirection, makeComplexSolver);
}

/**
 * Sample numPoints on the real locus V(F) ⊂ RP^n by random-walk line intersection
 * over real lines, keeping only real roots.
 */
export function sampleHypersurfaceReal(F: Poly, opts: HypersurfaceOptions = {}): CPnPoint[] {
  return sampleWith(F, opts, realDirection, makeRealSolver);
}
