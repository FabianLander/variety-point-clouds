// Loads a precomputed point cloud (data/<id>.f32) and renders it. No sampling
// happens here — run `npm run precompute -- <id>` first to generate the data.
//
// Which system: ?system=<id> in the URL, or the default below. Same view
// controls as realsystem-test (axis projection / animated projection / gray s=0).

import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { randomOrthoMatrix } from '../../src/projections/randomMatrix';
import { applyLinear } from '../../src/projections/linear';
import { hueToRgb } from '../../src/math/color';
import { loadCloud, type LoadedCloud } from '../../src/viewer/loadCloud';

const DEFAULT_ID = 'trig-frame';
const id = new URLSearchParams(location.search).get('system') ?? DEFAULT_ID;

const SCALE = 0.6;
const S_GRAY = 0.01; // |s| < S_GRAY -> gray (the s = 0 slice), if a var is named 's'

const scene = new Scene({ cameraPos: [3, 2, 4] });
const buffer = new PointBuffer({ capacity: 1, opacity: 0.7, size: 0.025 });
scene.add(buffer);

let points: number[][] = [];
let varNames: string[] = [];
let numVars = 0;
let grayIndex = -1; // index of the 's' variable, or -1

let axes: [number, number, number] = [0, 1, 2];
let colorBy = 0;
let rotating = true;
let proj = randomOrthoMatrix(1, 3);

const PLANES: Array<[number, number, number]> = [
  [0, 1, 0.31], [2, 3, 0.22], [4, 5, 0.17], [6, 7, 0.13],
  [1, 4, 0.11], [0, 5, 0.07], [2, 7, 0.05], [3, 6, 0.09],
];
function rotateN(v: number[], t: number): number[] {
  const out = v.slice();
  for (const [a, b, sp] of PLANES) {
    if (a >= numVars || b >= numVars) continue;
    const ang = t * sp;
    const c = Math.cos(ang), s = Math.sin(ang);
    const va = out[a], vb = out[b];
    out[a] = c * va - s * vb;
    out[b] = s * va + c * vb;
  }
  return out;
}

function redraw(t = 0): void {
  const [ax, ay, az] = axes;
  let lo = Infinity, hi = -Infinity;
  for (const x of points) { if (x[colorBy] < lo) lo = x[colorBy]; if (x[colorBy] > hi) hi = x[colorBy]; }
  const span = hi - lo || 1;

  let n = 0;
  for (const x of points) {
    if (rotating) {
      const [px, py, pz] = applyLinear(proj, numVars, rotateN(x, t), 3);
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

// --- Overlay (built after the cloud loads, so we know varNames) ---
const panel = createPanel();
const title = panel.addInfo(`Loading "${id}"…`);

function buildUI(cloud: LoadedCloud): void {
  points = cloud.points;
  varNames = cloud.meta.varNames;
  numVars = cloud.meta.numVars;
  grayIndex = varNames.indexOf('s');
  proj = randomOrthoMatrix(numVars, 3);
  axes = [0, Math.min(1, numVars - 1), Math.min(2, numVars - 1)];

  const c = new Date(cloud.meta.createdAt).toLocaleString();
  title.textContent = `${cloud.meta.id} · ${points.length} pts · ${numVars}D`;
  panel.addInfo(`precomputed ${c}`);
  panel.addInfo(`max|F|²=${cloud.meta.residualMax.toExponential(1)}`);

  const axisOptions = varNames.map((name, i) => ({ value: i, label: name }));
  panel.addLabel('Projection axes');
  panel.addDropdown(axisOptions, axes[0], (v) => { axes[0] = v; redraw(); });
  panel.addDropdown(axisOptions, axes[1], (v) => { axes[1] = v; redraw(); });
  panel.addDropdown(axisOptions, axes[2], (v) => { axes[2] = v; redraw(); });

  panel.addLabel('Color by');
  panel.addDropdown(axisOptions, colorBy, (v) => { colorBy = v; redraw(); });

  panel.addLabel('View');
  panel.addCheckbox('Rotate through projections', rotating, (v) => { rotating = v; if (!v) redraw(); });
  panel.addButton('New random projection', () => { proj = randomOrthoMatrix(numVars, 3); });

  buffer.reset(points.length);
  redraw();
}

loadCloud(id).then((cloud) => {
  if (!cloud) {
    title.textContent = `No precomputed cloud for "${id}".`;
    panel.addInfo(`Run:  npm run precompute -- ${id}`);
    return;
  }
  buildUI(cloud);
});

scene.start();
