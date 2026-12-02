// The real cubic surface  x² + y² + z² − xyz = k  in R³, with k on a slider.
//
// (For 0 < k < 4 this is the Fricke / Markov surface: a compact "pillow"
// component plus four unbounded horns.) Sampled directly in R³ by projecting
// random box points onto the level set with a Gauss-Newton solver.

import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { sampleRealSystem } from '../../src/solvers/realsystem';
import type { RealSystem } from '../../src/math/system';
import { hueToRgb } from '../../src/math/color';
import { attachMeshPanel } from '../../src/viewer/meshPanel';

const R = 8;            // sampling box: [-R, R]^3
const scene = new Scene({ cameraPos: [R * 1.6, R * 1.2, R * 2.0], far: 200 });

let k = 2;
let numPoints = 50000;
let samples: number[][] = [];

const buffer = new PointBuffer({ capacity: 1, opacity: 0.7, size: 0.05 });
scene.add(buffer);

function system(kk: number): RealSystem {
  return {
    numVars: 3,
    numEqs: 1,
    evaluate: (x) => [x[0] * x[0] + x[1] * x[1] + x[2] * x[2] - x[0] * x[1] * x[2] - kk],
    jacobian: (x) => [[2 * x[0] - x[1] * x[2], 2 * x[1] - x[0] * x[2], 2 * x[2] - x[0] * x[1]]],
  };
}

function draw(): void {
  let n = 0;
  for (const p of samples) {
    buffer.positions[n * 3] = p[0];
    buffer.positions[n * 3 + 1] = p[1];
    buffer.positions[n * 3 + 2] = p[2];
    hueToRgb(((p[2] / R) + 1) / 2 * 0.8, buffer.colors, n * 3);
    n++;
  }
  buffer.setVisibleCount(n);
  buffer.markUpdated();
}

function resample(): void {
  meshHandle.clearMesh();
  samples = sampleRealSystem(system(k), {
    numPoints,
    box: { lo: [-R, -R, -R], hi: [R, R, R] },
    // Newton can carry a start outside the box; keep only what's inside it.
    keep: (x) => Math.abs(x[0]) <= R && Math.abs(x[1]) <= R && Math.abs(x[2]) <= R,
  });
  buffer.reset(Math.max(1, samples.length));
  draw();
  info.textContent = `x²+y²+z²−xyz = ${k.toFixed(2)} · ${samples.length} pts`;
}

// --- Overlay ---
const panel = createPanel();
const info = panel.addInfo('');
panel.addSlider('k',
  { min: -8, max: 20, step: 0.25, initial: k, format: (v) => v.toFixed(2) },
  (v) => { k = v; resample(); },
  (v) => { info.textContent = `x²+y²+z²−xyz = ${v.toFixed(2)} …`; },
);
panel.addSlider('points',
  { min: 5000, max: 150000, step: 5000, initial: numPoints, format: (v) => `${(v / 1000).toFixed(0)}k` },
  (v) => { numPoints = v; resample(); },
);

// Meshing: size-based hole fill (open surface with many clip/horn boundaries).
const meshHandle = attachMeshPanel({
  scene,
  panel,
  getPoints: () => buffer.positions.slice(0, buffer.geometry.drawRange.count * 3),
  fileName: () => `xyz-surface-k${k.toFixed(2)}`,
  defaultFillHoleMaxEdges: 60,
});

resample();
scene.start();
