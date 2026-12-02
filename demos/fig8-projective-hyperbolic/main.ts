// Loads a precomputed point cloud (data/<id>.f32) and renders it. No sampling
// happens here — run `npm run precompute -- <id>` first to generate the data.
//
// Which system: ?system=<id> in the URL, or the default below. View controls:
// projection axes, color, animated projection, gray s=0, and a slider for how
// many of the loaded points to show.

import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { randomOrthoMatrix } from '../../src/projections/randomMatrix';
import { applyLinear } from '../../src/projections/linear';
import { tumble } from '../../src/projections/tumble';
import { hueToRgb } from '../../src/math/color';
import { loadCloud, type LoadedCloud } from '../../src/viewer/loadCloud';

const DEFAULT_ID = 'fig8';
const id = new URLSearchParams(location.search).get('system') ?? DEFAULT_ID;

const SCALE = 0.6;
const S_GRAY = 0.01; // |s| < S_GRAY -> gray (the s = 0 slice), if a var is named 's'
const INITIAL_SHOWN = 100000; // start by showing 100k of the loaded points

const scene = new Scene({ cameraPos: [3, 2, 4] });
const buffer = new PointBuffer({ capacity: 1, opacity: 0.7, size: 0.025 });
scene.add(buffer);

let points: number[][] = [];
let varNames: string[] = [];
let numVars = 0;
let grayIndex = -1; // index of the 's' variable, or -1

let axes: [number, number, number] = [0, 1, 2];
let colorBy = 0;
let rotating = false;
let maxShown = INITIAL_SHOWN;
let proj = randomOrthoMatrix(1, 3);

function redraw(t = 0): void {
  const [ax, ay, az] = axes;
  let lo = Infinity, hi = -Infinity;
  for (const x of points) { if (x[colorBy] < lo) lo = x[colorBy]; if (x[colorBy] > hi) hi = x[colorBy]; }
  const span = hi - lo || 1;

  const count = Math.min(maxShown, points.length);
  for (let n = 0; n < count; n++) {
    const x = points[n];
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
  }
  buffer.setVisibleCount(count);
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
  // Default view: project onto (a1, b1, s) and color by t. Fall back to the
  // first variables if a cloud doesn't have those names.
  const pick = (name: string, fallback: number) => {
    const i = varNames.indexOf(name);
    return i >= 0 ? i : Math.min(fallback, numVars - 1);
  };
  axes = [pick('a1', 0), pick('b1', 1), pick('s', 2)];
  colorBy = pick('t', 0);
  maxShown = Math.min(INITIAL_SHOWN, points.length);

  title.textContent = `${cloud.meta.id} · ${points.length.toLocaleString()} pts · ${numVars}D`;

  const axisOptions = varNames.map((name, i) => ({ value: i, label: name }));
  panel.addLabel('Projection axes');
  panel.addDropdown(axisOptions, axes[0], (v) => { axes[0] = v; redraw(); });
  panel.addDropdown(axisOptions, axes[1], (v) => { axes[1] = v; redraw(); });
  panel.addDropdown(axisOptions, axes[2], (v) => { axes[2] = v; redraw(); });

  panel.addLabel('Color by');
  panel.addDropdown(axisOptions, colorBy, (v) => { colorBy = v; redraw(); });

  panel.addLabel('Points shown');
  panel.addSlider(
    'count',
    { min: 0, max: points.length, step: 1000, initial: maxShown, format: (v) => v.toLocaleString() },
    () => {},
    (v) => { maxShown = v; if (!rotating) redraw(); },
  );

  panel.addLabel('View');
  panel.addCheckbox('Random projections', rotating, (v) => { rotating = v; if (!v) redraw(); });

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
