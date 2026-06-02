import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { FERMAT_QUARTIC_SURFACE } from '../../src/examples/surfaces';
import { sampleHypersurface } from '../../src/solvers/hypersurface';
import { complexAffineCoords } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';
import { sliceVisibility, displayAxesOrthogonalTo } from '../../src/projections/slice';
import { composeRotation, randomSpeeds, apply } from '../../src/math/unitary';
import { hueToRgb } from '../../src/math/color';

const scene = new Scene();
const SCALE = 3.0;

// Real dim 4 → C³ ≅ R⁶ (complex affine). Slice R⁶ → R³.
const def = FERMAT_QUARTIC_SURFACE;
const samples = sampleHypersurface(def.F, { numPoints: 500000 });
console.log(`[${def.label}] ${samples.length} points`);

// Slice along axes 1,3,5 (Im parts), display 0,2,4 (Re parts).
const sliceNormals = [
  [0, 1, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0],
  [0, 0, 0, 0, 0, 1],
];
const slicePositions = [0, 0, 0];
let thickness = 0.3;
const displayAxes = displayAxesOrthogonalTo(sliceNormals, 6);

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
    const rel = sliceVisibility(coords, sliceNormals, slicePositions, thickness);
    if (rel < 0) continue;

    let x = 0, y = 0, z = 0;
    for (let d = 0; d < 6; d++) {
      x += coords[d] * displayAxes[0][d];
      y += coords[d] * displayAxes[1][d];
      z += coords[d] * displayAxes[2][d];
    }
    const [cx, cy, cz] = compactify([x, y, z], SCALE);
    buffer.positions[n * 3] = cx;
    buffer.positions[n * 3 + 1] = cy;
    buffer.positions[n * 3 + 2] = cz;
    const alpha = 1 - rel;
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
const sliceLabels = ['Slice Im(z₀)', 'Slice Im(z₁)', 'Slice Im(z₂)'];
for (let s = 0; s < 3; s++) {
  panel.addSlider(sliceLabels[s],
    { min: -2, max: 2, step: 0.01, initial: 0 },
    (v) => { slicePositions[s] = v; },
    (v) => { slicePositions[s] = v; },
  );
}
panel.addSlider('Thickness',
  { min: 0.05, max: 1.0, step: 0.01, initial: 0.3 },
  (v) => { thickness = v; },
  (v) => { thickness = v; },
);
panel.addCheckbox('Rotate U(4)', true, (v) => { rotating = v; });
scene.start();
