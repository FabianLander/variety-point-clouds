// Composable export pipeline. Each function takes the previous step's output:
//
//   Example → sampleVariety → CPnPoint[] → embedPoints → Float64Array[]
//
// and `embeddingDim` answers "what's the output dimension?" without sampling.
import type { CPnPoint } from '../math/point';
import { normalize } from '../math/point';
import type { Example } from '../examples/types';
import { sampleHypersurface, sampleHypersurfaceReal } from '../solvers/hypersurface';
import { sampleCompleteIntersection } from '../solvers/intersection';
import { sampleLink, sampleFiber } from '../solvers/link';
import { veronese, veroneseDim } from '../embeddings/veronese';
import { projectorEmbedNormalized, projectorDim } from '../embeddings/projector';

// --- Sampling ---------------------------------------------------------------

export interface SampleOptions {
  numPoints?: number;
  /** For singularity examples: "link" (V(F) ∩ S^{2n-1}) or "fiber" (arg F = θ on S). */
  mode?: 'link' | 'fiber';
  /** Sphere radius for link/fiber sampling. */
  radius?: number;
  /** Phase angle θ for fiber sampling. */
  theta?: number;
}

/** Sample a variety, dispatching on its `kind`. */
export function sampleVariety(ex: Example, opts: SampleOptions = {}): CPnPoint[] {
  switch (ex.kind) {
    case 'hypersurface': {
      const numPoints = opts.numPoints ?? ex.defaultPoints;
      return ex.real
        ? sampleHypersurfaceReal(ex.F, { numPoints })
        : sampleHypersurface(ex.F, { numPoints });
    }
    case 'intersection': {
      const numPoints = opts.numPoints ?? ex.defaultPoints;
      return sampleCompleteIntersection(ex.system, { numPoints, real: ex.real });
    }
    case 'singularity': {
      const numPoints = opts.numPoints ?? 5000;
      const radius = opts.radius ?? 1.0;
      if (opts.mode === 'fiber') {
        return sampleFiber(ex.F, { numPoints, radius, theta: opts.theta ?? 0 });
      }
      return sampleLink(ex.F, { numPoints, radius });
    }
    case 'real-system':
      // Real systems live in affine R^n — normalizing them onto a projective
      // chart (which this pipeline's embeddings assume) would be meaningless.
      throw new Error(
        `"${ex.id}" is a real affine system; sample it with sampleRealSystem / the precompute CLI`,
      );
  }
}

/** Number of homogeneous (or local) variables in F: the "input" dimension n. */
export function sourceVars(ex: Example): number {
  switch (ex.kind) {
    case 'intersection': return ex.system[0].numVars;
    case 'real-system': return ex.numVars;
    default: return ex.F.numVars;
  }
}

// --- Embedding --------------------------------------------------------------

export interface EmbedOptions {
  /** Veronese degree d. Composes ν_d : CP^{n-1} → CP^{N-1} before projecting. */
  veroneseDegree?: number;
  /** Output encoding: rank-1 projector (R^{N²}) or real-flatten (R^{2N}). */
  output?: 'projector' | 'real-flat';
}

/** Output dimension produced by `embedPoints` for `numVars`-variable inputs. */
export function embeddingDim(numVars: number, opts: EmbedOptions = {}): number {
  const afterVeronese = opts.veroneseDegree ? veroneseDim(numVars, opts.veroneseDegree) : numVars;
  return opts.output === 'real-flat' ? 2 * afterVeronese : projectorDim(afterVeronese);
}

/**
 * Embed CPnPoints into a real vector space and return one Float64Array per point.
 * Source variable count is inferred from `points[0].length`.
 */
export function embedPoints(points: CPnPoint[], opts: EmbedOptions = {}): Float64Array[] {
  if (points.length === 0) return [];
  const numVars = points[0].length;
  const vDeg = opts.veroneseDegree;
  const vMap = vDeg ? veronese(numVars, vDeg) : null;
  const mode = opts.output ?? 'projector';

  return points.map((p) => {
    const normed = normalize(p);
    const v = vMap ? vMap(normed) : normed;

    if (mode === 'real-flat') {
      const row = new Float64Array(v.length * 2);
      for (let i = 0; i < v.length; i++) {
        row[2 * i] = v[i].re;
        row[2 * i + 1] = v[i].im;
      }
      return row;
    }

    const row = new Float64Array(projectorDim(v.length));
    projectorEmbedNormalized(v, row, 0);
    return row;
  });
}
