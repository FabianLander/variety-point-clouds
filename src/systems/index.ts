// Registry of closure-based real systems. Add a system = add a file here +
// one entry below. The precompute CLI and the cloud viewer both read this.

import type { RealSystemDef } from './types';
import { TRIG_FRAME } from './trig-frame';

export const SYSTEMS: Record<string, RealSystemDef> = {
  [TRIG_FRAME.id]: TRIG_FRAME,
};

export function getSystem(id: string): RealSystemDef | undefined {
  return SYSTEMS[id];
}

export function systemIds(): string[] {
  return Object.keys(SYSTEMS);
}
