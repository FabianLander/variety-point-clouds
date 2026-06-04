// Visualize the solution set of the 11-equation real system.
// Two view modes:
//   - axis-aligned projection onto any 3 of the 8 coordinates (dropdowns), or
//   - "rotate through projections": a continuously-rotating R^8 -> R^3 shadow.
// Points with |s| < 0.01 are drawn gray (the s = 0 slice). Orbit with the mouse.

import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { sampleRealSystem, type RealSystem } from '../../src/solvers/realsystem';
import { randomOrthoMatrix } from '../../src/projections/randomMatrix';
import { applyLinear } from '../../src/projections/linear';
import { hueToRgb } from '../../src/math/color';
import { residual, box, ANGLE_INDICES } from './real-system';

const sys: RealSystem = { numVars: 8, numEqs: 11, residual };

const VAR_NAMES = ['s', 't', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
const SCALE = 0.6;
const S_INDEX = 0;       // s is the first coordinate
const S_GRAY = 0.01;     // |s| < S_GRAY -> gray (the s = 0 slice)

const scene = new Scene({ cameraPos: [3, 2, 4] });
let buffer = new PointBuffer({ capacity: 1, opacity: 0.7, size: 0.025 });
scene.add(buffer);

let samples: number[][] = [];
let axes: [number, number, number] = [0, 1, 2]; // coordinates -> x, y, z (static mode)
let colorBy = 0;          // which coordinate drives the hue
let rotating = true;      // sweep through random projections (animated by default)
let proj = randomOrthoMatrix(8, 3); // fixed random R^8 -> R^3 (rotated over time)

// Time-varying rotation in R^8: Givens rotations in several planes, incommensurate speeds.
const PLANES: Array<[number, number, number]> = [
  [0, 1, 0.31], [2, 3, 0.22], [4, 5, 0.17], [6, 7, 0.13],
  [1, 4, 0.11], [0, 5, 0.07], [2, 7, 0.05], [3, 6, 0.09],
];
function rotate8(v: number[], t: number): number[] {
  const out = v.slice();
  for (const [a, b, sp] of PLANES) {
    const ang = t * sp;
    const c = Math.cos(ang), s = Math.sin(ang);
    const va = out[a], vb = out[b];
    out[a] = c * va - s * vb;
    out[b] = s * va + c * vb;
  }
  return out;
}

/** Write positions + colors into the buffer. `t` only matters in rotating mode. */
function redraw(t = 0): void {
  const [ax, ay, az] = axes;
  let lo = Infinity, hi = -Infinity;
  for (const x of samples) { if (x[colorBy] < lo) lo = x[colorBy]; if (x[colorBy] > hi) hi = x[colorBy]; }
  const span = hi - lo || 1;

  let n = 0;
  for (const x of samples) {
    if (rotating) {
      const [px, py, pz] = applyLinear(proj, 8, rotate8(x, t), 3);
      buffer.positions[n * 3] = px * SCALE;
      buffer.positions[n * 3 + 1] = py * SCALE;
      buffer.positions[n * 3 + 2] = pz * SCALE;
    } else {
      buffer.positions[n * 3] = x[ax] * SCALE;
      buffer.positions[n * 3 + 1] = x[ay] * SCALE;
      buffer.positions[n * 3 + 2] = x[az] * SCALE;
    }
    if (Math.abs(x[S_INDEX]) < S_GRAY) {
      buffer.colors[n * 3] = 0.6; buffer.colors[n * 3 + 1] = 0.6; buffer.colors[n * 3 + 2] = 0.6;
    } else {
      hueToRgb((x[colorBy] - lo) / span * 0.8, buffer.colors, n * 3);
    }
    n++;
  }
  buffer.setVisibleCount(n);
  buffer.markUpdated();
}

scene.addAnimateCallback((_dt, t) => { if (rotating) redraw(t); });

function resample(numPoints: number): void {
  const t0 = performance.now();
  // Keep only the part of V where every angle stays in [0, pi]
  // (Newton can carry a start outside the box, so filter the result too).
  const EPS = 1e-9;
  const keep = (x: number[]) =>
    ANGLE_INDICES.every((i) => x[i] >= -EPS && x[i] <= Math.PI + EPS);
  samples = sampleRealSystem(sys, { numPoints, box, tol: 1e-9, keep });
  buffer.reset(Math.max(samples.length, 1));
  const ms = Math.round(performance.now() - t0);
  let worst = 0;
  for (const x of samples) { let r2 = 0; for (const f of residual(x)) r2 += f * f; if (r2 > worst) worst = r2; }
  info.textContent = `${samples.length} pts · ${ms}ms · max|F|²=${worst.toExponential(1)}`;
  redraw();
}

// --- Overlay ---
const panel = createPanel();
panel.addInfo('11-equation real system · V ⊂ R⁸');
const info = panel.addInfo('');

panel.addLabel('Sample points');
panel.addSlider('Points',
  { min: 1000, max: 30000, step: 1000, initial: 5000, format: (v) => `${v}` },
  (v) => resample(v),
);

const axisOptions = VAR_NAMES.map((name, i) => ({ value: i, label: name }));
panel.addLabel('Projection axes');
panel.addDropdown(axisOptions, axes[0], (v) => { axes[0] = v; redraw(); });
panel.addDropdown(axisOptions, axes[1], (v) => { axes[1] = v; redraw(); });
panel.addDropdown(axisOptions, axes[2], (v) => { axes[2] = v; redraw(); });

panel.addLabel('Color by');
panel.addDropdown(axisOptions, colorBy, (v) => { colorBy = v; redraw(); });

panel.addLabel('View');
panel.addCheckbox('Rotate through projections', rotating, (v) => {
  rotating = v;
  if (!v) redraw(); // snap back to the static axis-aligned view
});
panel.addButton('New random projection', () => { proj = randomOrthoMatrix(8, 3); });

resample(5000);
scene.start();
