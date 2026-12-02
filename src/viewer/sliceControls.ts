// Panel wiring for a Slicer: one slider per slice hyperplane + a thickness
// slider, all updating live while dragging.

import type { Panel } from './overlay';
import type { Slicer } from '../projections/slice';

export function addSliceSliders(
  panel: Panel,
  slicer: Slicer,
  labels: string[],
  opts: {
    /** Range of each slice-position slider. */
    range: { min: number; max: number; step?: number };
    /** Range of the thickness slider. */
    thickness: { min: number; max: number; step?: number };
  },
): void {
  labels.forEach((label, s) => {
    const set = (v: number) => { slicer.positions[s] = v; };
    panel.addSlider(label,
      { ...opts.range, step: opts.range.step ?? 0.01, initial: slicer.positions[s] },
      set, set);
  });
  const setT = (v: number) => { slicer.thickness = v; };
  panel.addSlider('Thickness',
    { ...opts.thickness, step: opts.thickness.step ?? 0.01, initial: slicer.thickness },
    setT, setT);
}
