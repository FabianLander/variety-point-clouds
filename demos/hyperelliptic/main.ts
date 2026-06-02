import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { HYPERELLIPTIC_CURVES } from '../../src/examples/curves';
import { sampleHypersurface } from '../../src/solvers/hypersurface';
import { affineChart } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';
import { composeRotation, randomSpeeds, apply } from '../../src/math/unitary';
import { phase01, hueToRgb } from '../../src/math/color';
import type { CPnPoint } from '../../src/math/point';

const scene = new Scene({ cameraPos: [2.5, 2, 3] });
const SCALE = 1.5;

let samples: CPnPoint[] = [];
let buffer = new PointBuffer({ capacity: 1, opacity: 0.7 });
scene.add(buffer);

const speeds = randomSpeeds(3);
let phase = 0;

function loadCurve(idx: number): void {
  const def = HYPERELLIPTIC_CURVES[idx];
  console.log(`Sampling ${def.label}...`);
  samples = sampleHypersurface(def.F, { numPoints: def.defaultPoints });
  buffer.reset(samples.length);
  info.textContent = `${samples.length} pts`;
}

scene.addAnimateCallback((dt) => {
  phase += dt;
  const g = composeRotation(phase, speeds, 3);
  let n = 0;
  for (const p of samples) {
    const gp = apply(g, p);
    const xyz = affineChart(gp);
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
panel.addDropdown(
  HYPERELLIPTIC_CURVES.map((c, i) => ({ value: i, label: c.label })),
  0,
  (i) => loadCurve(i),
);
const info = panel.addInfo('');

loadCurve(0);
scene.start();
