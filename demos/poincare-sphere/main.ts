import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { SING_E8_C3 } from '../../src/examples/singularities';
import { evaluate } from '../../src/math/polynomial';
import { sampleLink } from '../../src/solvers/link';
import { cAbs2 } from '../../src/math/complex';
import { makeSlicer } from '../../src/projections/slice';
import { addSliceSliders } from '../../src/viewer/sliceControls';
import { hueToRgb } from '../../src/math/color';

const scene = new Scene();
const SCALE = 2.0;

const def = SING_E8_C3;
const samples = sampleLink(def.F, { numPoints: 50000, radius: 1.0 });
console.log(`[${def.label}] ${samples.length} points`);

let maxRes = 0;
for (const p of samples) {
  const r = cAbs2(evaluate(def.F, p));
  if (r > maxRes) maxRes = r;
}
console.log(`Max |F|² residual: ${maxRes.toExponential(2)}`);

// Points live on S⁵ ⊂ R⁶ = (Re z₁, Im z₁, Re z₂, Im z₂, Re z₃, Im z₃).
const R6: number[][] = samples.map((p) => [
  p[0].re, p[0].im,
  p[1].re, p[1].im,
  p[2].re, p[2].im,
]);

// Slice along axes 1, 3, 5 (the Im parts), display axes 0, 2, 4 (the Re parts).
const slicer = makeSlicer({
  dim: 6,
  normals: [
    [0, 1, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 1],
  ],
  thickness: 0.2,
  scale: SCALE,
});

const buffer = new PointBuffer({ capacity: samples.length, size: 0.006, opacity: 0.8 });
scene.add(buffer);

scene.addAnimateCallback(() => {
  let n = 0;
  for (const coords of R6) {
    const s = slicer.project(coords);
    if (!s) continue;
    const [cx, cy, cz, alpha] = s;
    buffer.positions[n * 3] = cx;
    buffer.positions[n * 3 + 1] = cy;
    buffer.positions[n * 3 + 2] = cz;
    const r = Math.sqrt(coords[0]*coords[0]+coords[2]*coords[2]+coords[4]*coords[4]);
    hueToRgb((r * 0.3) % 1, buffer.colors, n * 3);
    buffer.colors[n * 3] *= alpha;
    buffer.colors[n * 3 + 1] *= alpha;
    buffer.colors[n * 3 + 2] *= alpha;
    n++;
  }
  buffer.setVisibleCount(n);
  buffer.markUpdated();
});

// --- Overlay ---
const panel = createPanel();
panel.addInfo(`Poincaré homology sphere — ${def.label}`);
panel.addInfo(`${samples.length} pts on 3-manifold in S⁵, slicing R⁶ → R³`);
addSliceSliders(panel, slicer, ['Slice Im(z₁)', 'Slice Im(z₂)', 'Slice Im(z₃)'], {
  range: { min: -1, max: 1 },
  thickness: { min: 0.05, max: 0.5 },
});
scene.start();
