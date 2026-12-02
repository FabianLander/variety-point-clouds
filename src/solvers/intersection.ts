// Newton sampling of complete intersections V(F1,...,Fk) via the damped
// (Levenberg–Marquardt) minimum-norm step Δz = J*(JJ* + λI)⁻¹F. This is the
// complex twin of the real solver in realsystem.ts: same algorithm, field C
// instead of R. The system is anything satisfying the ComplexSystem contract
// (math/system.ts) — a Poly list gets the symbolic Jacobian automatically,
// a closure falls back to finite differences. The +λI keeps the step well
// defined for overdetermined / rank-deficient systems (e.g. the twisted
// cubic: codim 2 cut by 3 quadrics), where JJ* is singular on V.
import type { CVec } from '../math/point';
import { randomDirection, realDirection } from '../math/point';
import type { Complex } from '../math/complex';
import { cAbs2, cAdd, cMul, cSub, cConj, C0 } from '../math/complex';
import type { ComplexSystem, ComplexSystemLike } from '../math/system';
import { asComplexSystem, complexJacobianOf } from '../math/system';
import { solveComplex } from '../math/linalg';
import {
  ACCEPT_RESIDUAL2,
  CONVERGED_RESIDUAL2,
  LM_LAMBDA0,
  LM_UP,
  LM_DOWN,
  LM_MIN,
  LM_MAX,
  LM_TRIES,
  newtonSampleLoop,
} from './_newton';

const NEWTON_ITERS = 30;

function residual2Of(sys: ComplexSystem, z: CVec): { F: Complex[]; r2: number } {
  const F = sys.evaluate(z);
  let r2 = 0;
  for (const f of F) r2 += cAbs2(f);
  return { F, r2 };
}

/**
 * Newton-correct p toward V(F₁,...,Fₖ) by damped Gauss–Newton: solve
 * (JJ* + λI) w = F for the k×k Hermitian Gram matrix, step Δz = J*w, accept
 * only residual-decreasing steps, adapt λ.
 */
function newtonCorrectSystem(sys: ComplexSystem, p: CVec): CVec {
  const k = sys.numEqs;
  const n = sys.numVars;
  const jacOf = complexJacobianOf(sys);
  let z = p.map((c) => ({ ...c }));
  let { F, r2 } = residual2Of(sys, z);
  let lambda = LM_LAMBDA0;

  for (let it = 0; it < NEWTON_ITERS && r2 >= CONVERGED_RESIDUAL2; it++) {
    const J = jacOf(z);
    let moved = false;

    for (let t = 0; t < LM_TRIES; t++) {
      // A = J J* + λI: A_{ij} = Σₗ J_{iₗ} conj(J_{jₗ}), Hermitian.
      const A: Complex[][] = Array.from({ length: k }, () => new Array(k));
      for (let i = 0; i < k; i++) {
        for (let j = i; j < k; j++) {
          let s: Complex = C0;
          for (let l = 0; l < n; l++) s = cAdd(s, cMul(J[i][l], cConj(J[j][l])));
          A[i][j] = s;
          if (j !== i) A[j][i] = cConj(s);
        }
        A[i][i] = { re: A[i][i].re + lambda, im: A[i][i].im };
      }

      const w = solveComplex(A, F);
      if (!w) { lambda = Math.min(lambda * LM_UP, LM_MAX); continue; }

      // Trial point z - J*w.
      const zt: CVec = new Array(n);
      for (let l = 0; l < n; l++) {
        let dz: Complex = C0;
        for (let i = 0; i < k; i++) dz = cAdd(dz, cMul(cConj(J[i][l]), w[i]));
        zt[l] = cSub(z[l], dz);
      }
      const { F: Ft, r2: r2t } = residual2Of(sys, zt);

      if (r2t < r2) {
        z = zt; F = Ft; r2 = r2t;
        lambda = Math.max(lambda * LM_DOWN, LM_MIN);
        moved = true;
        break;
      }
      lambda = Math.min(lambda * LM_UP, LM_MAX);
      if (lambda >= LM_MAX) break;
    }

    if (!moved) break; // can't make progress from here
  }
  return z;
}

export type CompleteIntersectionOptions = {
  numPoints?: number;
  maxAttempts?: number;
  real?: boolean;
};

export function sampleCompleteIntersection(
  system: ComplexSystemLike,
  opts: CompleteIntersectionOptions = {},
): CVec[] {
  const sys = asComplexSystem(system);
  const target = opts.numPoints ?? 10000;
  const maxAttempts = opts.maxAttempts ?? target * 5;
  const direction = opts.real ? realDirection : randomDirection;

  return newtonSampleLoop(
    { target, maxAttempts },
    () => direction(sys.numVars),
    (start) => newtonCorrectSystem(sys, start),
    (corrected) => residual2Of(sys, corrected).r2 < ACCEPT_RESIDUAL2,
  );
}
