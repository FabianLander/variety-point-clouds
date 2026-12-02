import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { FERMAT_QUARTIC_SURFACE } from '../../src/examples/surfaces';
import { sampleHypersurface } from '../../src/solvers/hypersurface';
import { complexAffineCoords } from '../../src/projections/affine';
import { makeSlicer } from '../../src/projections/slice';
import { addSliceSliders } from '../../src/viewer/sliceControls';
import { composeRotation, randomSpeeds, apply } from '../../src/math/unitary';
import { hueToRgb } from '../../src/math/color';

const scene = new Scene();
const SCALE = 3.0;

// Real dim 4 → C³ ≅ R⁶ (complex affine). Slice R⁶ → R³.
const def = FERMAT_QUARTIC_SURFACE;
const samples = sampleHypersurface(def.F, { numPoints: 500000 });
console.log(`[${def.label}] ${samples.length} points`);

// Slice along axes 1,3,5 (Im parts), display 0,2,4 (Re parts).
const slicer = makeSlicer({
  dim: 6,
  normals: [
    [0, 1, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 1],
  ],
  thickness: 0.3,
  scale: SCALE,
});

const buffer = new PointBuffer({ capacity: samples.length, size: 0.006, opacity: 0.8 });
scene.add(buffer);

const speeds = randomSpeeds(4);
for (const s of speeds) s.rate *= 0.08;
let phase = 0;
let rotating = true;

scene.addAnimateCallback((dt) => {
  if (rotating) phase += dt;
  const g = composeRotation(phase, speeds, 4);

  let n = 0;
  for (const p of samples) {
    const gp = apply(g, p);
    const coords = complexAffineCoords(gp);
    if (!coords) continue;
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
panel.addInfo(`${samples.length} pts — ${def.label} (R⁶ → R³)`);
addSliceSliders(panel, slicer, ['Slice Im(z₀)', 'Slice Im(z₁)', 'Slice Im(z₂)'], {
  range: { min: -2, max: 2 },
  thickness: { min: 0.05, max: 1.0 },
});
panel.addCheckbox('Rotate U(4)', true, (v) => { rotating = v; });
scene.start();
