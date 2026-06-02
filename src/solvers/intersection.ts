// Newton sampling of complete intersections V(F1,...,Fk) via pseudoinverse step.
import type { Poly } from '../math/polynomial';
import { evaluate, gradient } from '../math/polynomial';
import type { CPnPoint } from '../math/point';
import { randomDirection, realDirection } from '../math/point';
import type { Complex } from '../math/complex';
import { cAbs2, cAdd, cMul, cSub, cDiv, cConj, C0 } from '../math/complex';
import {
  ACCEPT_RESIDUAL2,
  CONVERGED_RESIDUAL2,
  DEGEN_GRADIENT2,
  newtonSampleLoop,
} from './_newton';

const NEWTON_ITERS = 30;

/**
 * Newton-correct p toward V(F₁,...,Fₖ) using the minimum-norm pseudoinverse
 * step Δz = J*(JJ*)⁻¹F. J is the k×n complex Jacobian; the k×k Gram matrix
 * is solved by Gaussian elimination with partial pivoting.
 */
function newtonCorrectSystem(system: Poly[], p: CPnPoint): CPnPoint {
  const k = system.length;
  const n = p.length;
  let z = p.map((c) => ({ ...c }));

  for (let it = 0; it < NEWTON_ITERS; it++) {
    // Evaluate the system: F ∈ C^k, residual = Σ |Fᵢ|².
    const F: Complex[] = new Array(k);
    let residual2 = 0;
    for (let i = 0; i < k; i++) {
      F[i] = evaluate(system[i], z);
      residual2 += cAbs2(F[i]);
    }
    if (residual2 < CONVERGED_RESIDUAL2) break;

    // Jacobian J: row i is ∇Fᵢ.
    const J: Complex[][] = new Array(k);
    for (let i = 0; i < k; i++) J[i] = gradient(system[i], z);

    // Gram matrix G = J J*: G_{ij} = Σₗ J_{il} · conj(J_{jl}).
    const G: Complex[][] = new Array(k);
    for (let i = 0; i < k; i++) {
      G[i] = new Array(k);
      for (let j = 0; j < k; j++) {
        let s: Complex = C0;
        for (let l = 0; l < n; l++) s = cAdd(s, cMul(J[i][l], cConj(J[j][l])));
        G[i][j] = s;
      }
    }

    // Solve G w = F via Gaussian elimination with partial pivoting on [G | F].
    const aug: Complex[][] = new Array(k);
    for (let i = 0; i < k; i++) {
      aug[i] = new Array(k + 1);
      for (let j = 0; j < k; j++) aug[i][j] = G[i][j];
      aug[i][k] = F[i];
    }
    for (let col = 0; col < k; col++) {
      let best = col;
      let bestMag = cAbs2(aug[col][col]);
      for (let row = col + 1; row < k; row++) {
        const m = cAbs2(aug[row][col]);
        if (m > bestMag) { best = row; bestMag = m; }
      }
      if (bestMag < DEGEN_GRADIENT2) continue;
      if (best !== col) { const tmp = aug[col]; aug[col] = aug[best]; aug[best] = tmp; }
      const pivot = aug[col][col];
      for (let row = col + 1; row < k; row++) {
        const factor = cDiv(aug[row][col], pivot);
        for (let j = col; j <= k; j++) aug[row][j] = cSub(aug[row][j], cMul(factor, aug[col][j]));
      }
    }
    const w: Complex[] = new Array(k);
    for (let i = k - 1; i >= 0; i--) {
      let s = aug[i][k];
      for (let j = i + 1; j < k; j++) s = cSub(s, cMul(aug[i][j], w[j]));
      w[i] = cDiv(s, aug[i][i]);
    }

    // Δz = J* w, then z ← z - Δz.
    for (let l = 0; l < n; l++) {
      let dz: Complex = C0;
      for (let i = 0; i < k; i++) dz = cAdd(dz, cMul(cConj(J[i][l]), w[i]));
      z[l] = cSub(z[l], dz);
    }
  }
  return z;
}

export type CompleteIntersectionOptions = {
  numPoints?: number;
  maxAttempts?: number;
  real?: boolean;
};

export function sampleCompleteIntersection(
  system: Poly[],
  opts: CompleteIntersectionOptions = {},
): CPnPoint[] {
  const numVars = system[0].numVars;
  const target = opts.numPoints ?? 10000;
  const maxAttempts = opts.maxAttempts ?? target * 5;
  const direction = opts.real ? realDirection : randomDirection;

  return newtonSampleLoop(
    { target, maxAttempts },
    () => direction(numVars),
    (start) => newtonCorrectSystem(system, start),
    (corrected) => {
      let residual2 = 0;
      for (const F of system) residual2 += cAbs2(evaluate(F, corrected));
      return residual2 < ACCEPT_RESIDUAL2;
    },
  );
}
