import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { REAL_SURFACES } from '../../src/examples/surfaces';
import { sampleHypersurfaceReal } from '../../src/solvers/hypersurface';
import { realAffineChart } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';
import { composeRotation, randomSpeeds, apply, type RotationSpeed } from '../../src/math/unitary';
import { phase01, hueToRgb } from '../../src/math/color';
import type { CPnPoint } from '../../src/math/point';

const scene = new Scene();
const SCALE = 3.0;

let samples: CPnPoint[] = [];
const buffer = new PointBuffer({ capacity: 1, opacity: 0.6 });
scene.add(buffer);

const speeds: RotationSpeed[] = randomSpeeds(4).filter((s) => !s.complex);
for (const s of speeds) s.rate *= 0.2;
let phase = 0;

function loadSurface(idx: number): void {
  const def = REAL_SURFACES[idx];
  console.log(`Sampling ${def.label}...`);
  samples = sampleHypersurfaceReal(def.F, { numPoints: def.defaultPoints });
  buffer.reset(samples.length);
  info.textContent = `${def.label} · ${samples.length} pts`;
}

scene.addAnimateCallback((dt) => {
  phase += dt;
  const g = composeRotation(phase, speeds, 4);
  let n = 0;
  for (const p of samples) {
    const gp = apply(g, p);
    const xyz = realAffineChart(gp);
    if (!xyz) continue;
    const [x, y, z] = compactify(xyz, SCALE);
    buffer.positions[n * 3] = x;
    buffer.positions[n * 3 + 1] = y;
    buffer.positions[n * 3 + 2] = z;
    hueToRgb(phase01(gp[2], gp[0]), buffer.colors, n * 3);
    n++;
  }
  buffer.setVisibleCount(n);
  buffer.markUpdated();
});

// --- Overlay ---
const panel = createPanel();
const startIdx = REAL_SURFACES.length - 1; // default to the most recently added surface
panel.addDropdown(
  REAL_SURFACES.map((s, i) => ({ value: i, label: s.label })),
  startIdx,
  (i) => loadSurface(i),
);
const info = panel.addInfo('');

loadSurface(startIdx);
scene.start();
