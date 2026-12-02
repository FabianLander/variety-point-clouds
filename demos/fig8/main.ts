// Live viewer: samples a real system ON DEMAND (no precomputed file) and renders
// it. Which system: ?system=<id> in the URL, default below. For instant loading
// of large clouds, use the fig8-projective-hyperbolic demo with a precomputed file instead.

import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { sampleRealSystem } from '../../src/solvers/realsystem';
import { randomOrthoMatrix } from '../../src/projections/randomMatrix';
import { applyLinear } from '../../src/projections/linear';
import { tumble } from '../../src/projections/tumble';
import { hueToRgb } from '../../src/math/color';
import { Hud } from '../../src/viewer/stats';
import { getRealSystem } from '../../src/examples/registry';
import { FIG8 } from '../../src/examples/fig8';

const DEFAULT_ID = 'fig8';
const id = new URLSearchParams(location.search).get('system') ?? DEFAULT_ID;
const def = getRealSystem(id) ?? FIG8;

const VAR_NAMES = def.varNames;
const numVars = def.numVars;
const SCALE = 0.6;
const S_GRAY = 0.01;
const grayIndex = VAR_NAMES.indexOf('s');

const scene = new Scene({ cameraPos: [3, 2, 4] });
const buffer = new PointBuffer({ capacity: 1, opacity: 0.7, size: 0.025 });
scene.add(buffer);

let samples: number[][] = [];
let axes: [number, number, number] = [0, Math.min(1, numVars - 1), Math.min(2, numVars - 1)];
let colorBy = 0;
let rotating = true;
let proj = randomOrthoMatrix(numVars, 3);

function redraw(t = 0): void {
  const [ax, ay, az] = axes;
  let lo = Infinity, hi = -Infinity;
  for (const x of samples) { if (x[colorBy] < lo) lo = x[colorBy]; if (x[colorBy] > hi) hi = x[colorBy]; }
  const span = hi - lo || 1;

  let n = 0;
  for (const x of samples) {
    if (rotating) {
      const [px, py, pz] = applyLinear(proj, numVars, tumble(x, t, numVars), 3);
      buffer.positions[n * 3] = px * SCALE;
      buffer.positions[n * 3 + 1] = py * SCALE;
      buffer.positions[n * 3 + 2] = pz * SCALE;
    } else {
      buffer.positions[n * 3] = x[ax] * SCALE;
      buffer.positions[n * 3 + 1] = x[ay] * SCALE;
      buffer.positions[n * 3 + 2] = x[az] * SCALE;
    }
    if (grayIndex >= 0 && Math.abs(x[grayIndex]) < S_GRAY) {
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

// On-screen render stats.
const hud = new Hud();
scene.addAnimateCallback((dt) => {
  const r = scene.renderer.info.render;
  hud.tick(dt, [
    ['points', samples.length.toLocaleString()],
    ['drawn', r.points.toLocaleString()],
    ['calls', String(r.calls)],
    ['view', rotating ? 'rotating projection'
      : `axes ${VAR_NAMES[axes[0]]},${VAR_NAMES[axes[1]]},${VAR_NAMES[axes[2]]}`],
  ]);
});

function resample(numPoints: number): void {
  const t0 = performance.now();
  samples = sampleRealSystem(def, { numPoints, box: def.box, keep: def.keep, tol: 1e-9 });
  buffer.reset(Math.max(samples.length, 1));
  const ms = Math.round(performance.now() - t0);
  let worst = 0;
  for (const x of samples) { let r2 = 0; for (const f of def.evaluate(x)) r2 += f * f; if (r2 > worst) worst = r2; }
  info.textContent = `${samples.length} pts · ${ms}ms · max|F|²=${worst.toExponential(1)}`;
  redraw();
}

// --- Overlay ---
const panel = createPanel();
panel.addInfo(`${def.label} · live sampling`);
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
panel.addCheckbox('Rotate through projections', rotating, (v) => { rotating = v; if (!v) redraw(); });
panel.addButton('New random projection', () => { proj = randomOrthoMatrix(numVars, 3); });

resample(5000);
scene.start();
