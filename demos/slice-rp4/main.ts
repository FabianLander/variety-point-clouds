import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { SLICE_QUARTIC_3FOLD } from '../../src/examples/threefolds';
import { sampleHypersurfaceReal } from '../../src/solvers/hypersurface';
import { realAffineCoords } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';
import { sliceVisibility, displayAxesOrthogonalTo } from '../../src/projections/slice';
import { composeRotation, randomSpeeds, apply, type RotationSpeed } from '../../src/math/unitary';
import { hueToRgb } from '../../src/math/color';

const scene = new Scene();
const SCALE = 4.0;

const def = SLICE_QUARTIC_3FOLD;
const samples = sampleHypersurfaceReal(def.F, { numPoints: def.defaultPoints });
console.log(`[${def.label}] ${samples.length} points`);

const buffer = new PointBuffer({ capacity: samples.length, size: 0.006, opacity: 0.8 });
scene.add(buffer);

// Slice along the 4th affine coordinate (R⁴ → R³).
const sliceNormals = [[0, 0, 0, 1]];
const slicePositions = [0];
let thickness = 0.25;
const displayAxes = displayAxesOrthogonalTo(sliceNormals, 4);

const speeds: RotationSpeed[] = randomSpeeds(5).filter((s) => !s.complex);
for (const s of speeds) s.rate *= 0.1;
let phase = 0;
let slicePhase = 0;
let rotating = true;
let autoScan = false;

scene.addAnimateCallback((dt) => {
  if (rotating) phase += dt;
  if (autoScan) { slicePhase += dt * 0.4; slicePositions[0] = Math.sin(slicePhase) * 2.0; }
  const g = composeRotation(phase, speeds, 5);

  let n = 0;
  for (const p of samples) {
    const gp = apply(g, p);
    const affine = realAffineCoords(gp);
    if (!affine) continue;
    const rel = sliceVisibility(affine, sliceNormals, slicePositions, thickness);
    if (rel < 0) continue;

    let x = 0, y = 0, z = 0;
    for (let d = 0; d < 4; d++) {
      x += affine[d] * displayAxes[0][d];
      y += affine[d] * displayAxes[1][d];
      z += affine[d] * displayAxes[2][d];
    }
    const [cx, cy, cz] = compactify([x, y, z], SCALE);
    buffer.positions[n * 3] = cx;
    buffer.positions[n * 3 + 1] = cy;
    buffer.positions[n * 3 + 2] = cz;
    const alpha = 1 - rel;
    hueToRgb(0.4 * alpha + 0.1, buffer.colors, n * 3);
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
panel.addInfo(`${samples.length} pts — ${def.label}`);
panel.addSlider('Slice pos',
  { min: -3, max: 3, step: 0.01, initial: 0 },
  (v) => { slicePositions[0] = v; },
  (v) => { slicePositions[0] = v; },
);
panel.addSlider('Thickness',
  { min: 0.02, max: 1.0, step: 0.01, initial: 0.25 },
  (v) => { thickness = v; },
  (v) => { thickness = v; },
);
panel.addCheckbox('Auto-scan slice', false, (v) => { autoScan = v; });
panel.addCheckbox('Rotate O(5)', true, (v) => { rotating = v; });
scene.start();
