// One registry of every predefined variety, keyed by stable id.
//
// Projective kinds (hypersurface / intersection / singularity) are consumed by
// the export pipeline; the real-system kind by the precompute CLI, the cloud
// viewer, and the live demos. Adding a variety = define it in the right
// collection file (or its own file, like fig8.ts) and it appears here.

import type { Example, RealSystemExample } from './types';
import { CURVES } from './curves';
import { SURFACES } from './surfaces';
import { THREEFOLDS } from './threefolds';
import { SINGULARITIES } from './singularities';
import { INTERSECTIONS } from './intersections';
import { FIG8 } from './fig8';

export const REAL_SYSTEMS: RealSystemExample[] = [FIG8];

export const ALL_EXAMPLES: Example[] = [
  ...CURVES,
  ...SURFACES,
  ...THREEFOLDS,
  ...SINGULARITIES,
  ...INTERSECTIONS,
  ...REAL_SYSTEMS,
];

export function getExample(id: string): Example | undefined {
  return ALL_EXAMPLES.find((ex) => ex.id === id);
}

export function getRealSystem(id: string): RealSystemExample | undefined {
  return REAL_SYSTEMS.find((s) => s.id === id);
}
