import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { WEIERSTRASS_CUBIC } from '../../src/examples/curves';
import { sampleHypersurface } from '../../src/solvers/hypersurface';
import { composeRotation, randomSpeeds, apply } from '../../src/math/unitary';
import { affineChart } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';
import { phase01, hueToRgb } from '../../src/math/color';
import { embedPoints } from '../../src/export/pipeline';
import { downloadCsv } from '../../src/export/csv';
import { veroneseDim } from '../../src/embeddings/veronese';
import { projectorDim } from '../../src/embeddings/projector';
import type { CPnPoint } from '../../src/math/point';

const scene = new Scene({ cameraPos: [2.5, 2, 3] });
const def = WEIERSTRASS_CUBIC;
const numVars = def.F.numVars;
const SCALE = 1.5;

let samples: CPnPoint[] = [];
let buffer = new PointBuffer({ capacity: 1, opacity: 0.7 });
scene.add(buffer);

const speeds = randomSpeeds(numVars);
let phase = 0;

function resample(numPoints: number): void {
  samples = sampleHypersurface(def.F, { numPoints });
  buffer.reset(samples.length);
  pointsInfo.textContent = `${samples.length} pts`;
}

scene.addAnimateCallback((dt) => {
  phase += dt;
  const g = composeRotation(phase, speeds, numVars);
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
panel.addInfo(def.label);
const pointsInfo = panel.addInfo('');

panel.addLabel('Sample points');
panel.addSlider('Points',
  { min: 500, max: 50000, step: 500, initial: 6000, format: (v) => `${v}` },
  (v) => resample(v),
);

panel.addLabel('Export');
let degree = 0;
const dimInfo = panel.addInfo('');
function updateDimInfo(): void {
  const cpDim = degree > 0 ? veroneseDim(numVars, degree) : numVars;
  const rDim = projectorDim(cpDim);
  dimInfo.textContent = degree > 0
    ? `CP${numVars - 1} → ν${degree} → CP${cpDim - 1} → proj → R${rDim}`
    : `CP${numVars - 1} → proj → R${rDim}`;
}
panel.addDropdown(
  [
    { value: 0, label: 'Veronese deg: None (projector only)' },
    { value: 2, label: 'Veronese deg: ν₂' },
    { value: 3, label: 'Veronese deg: ν₃' },
    { value: 4, label: 'Veronese deg: ν₄' },
    { value: 5, label: 'Veronese deg: ν₅' },
  ],
  0,
  (v) => { degree = v; updateDimInfo(); },
);
updateDimInfo();

panel.addButton('Download CSV', () => {
  const rows = embedPoints(samples, { veroneseDegree: degree > 0 ? degree : undefined });
  const name = `${def.id}${degree > 0 ? `-v${degree}` : ''}-${rows.length}x${rows[0].length}.csv`;
  downloadCsv(rows, name);
});

resample(6000);
scene.start();
