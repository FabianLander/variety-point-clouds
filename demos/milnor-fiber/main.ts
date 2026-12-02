import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { PLANE_SINGULARITIES } from '../../src/examples/singularities';
import { evaluate } from '../../src/math/polynomial';
import { sampleFiber, sampleLink } from '../../src/solvers/link';
import { stereographic } from '../../src/projections/stereographic';
import { hueToRgb } from '../../src/math/color';
import { cAbs2 } from '../../src/math/complex';
import type { CPnPoint } from '../../src/math/point';
import { attachMeshPanel, slugify } from '../../src/viewer/meshPanel';

const scene = new Scene();

// Write a list of CPnPoints into a PointBuffer via stereographic projection.
function writeBuffer(
  buffer: PointBuffer,
  points: CPnPoint[],
  colorFn: (i: number, p: CPnPoint) => number,
): void {
  let n = 0;
  for (let i = 0; i < points.length; i++) {
    const s = stereographic(points[i]);
    if (!s || !isFinite(s[0]) || !isFinite(s[1]) || !isFinite(s[2])) continue;
    buffer.positions[n * 3] = s[0];
    buffer.positions[n * 3 + 1] = s[1];
    buffer.positions[n * 3 + 2] = s[2];
    hueToRgb(colorFn(i, points[i]), buffer.colors, n * 3);
    n++;
  }
  buffer.setVisibleCount(n);
  buffer.markUpdated();
}

let currentIdx = 0;
let theta = 0;
let knotBuffer: PointBuffer | null = null;
let fiberBuffer: PointBuffer | null = null;

// Mesh source: the fiber surface or the link (knot), optionally with the
// link's points appended so the fiber's boundary stays well-sampled.
let meshSource: 'fiber' | 'knot' = 'fiber';
let includeBoundary = true;

function clearClouds(): void {
  if (knotBuffer) { scene.remove(knotBuffer); knotBuffer.dispose(); knotBuffer = null; }
  if (fiberBuffer) { scene.remove(fiberBuffer); fiberBuffer.dispose(); fiberBuffer = null; }
  meshHandle?.clearMesh();
}

function meshPoints(): Float32Array {
  let snap = (meshSource === 'knot' ? knotBuffer : fiberBuffer)?.visiblePositions()
    ?? new Float32Array(0);
  if (meshSource === 'fiber' && includeBoundary && knotBuffer) {
    const bnd = knotBuffer.visiblePositions();
    if (bnd.length) {
      const combined = new Float32Array(snap.length + bnd.length);
      combined.set(snap); combined.set(bnd, snap.length);
      snap = combined;
    }
  }
  return snap;
}

function loadSingularity(idx: number): void {
  clearClouds();
  currentIdx = idx;
  const def = PLANE_SINGULARITIES[idx];
  info.textContent = def.label;

  console.log(`Sampling knot for ${def.label}...`);
  const knot = sampleLink(def.F, { numPoints: 5000, radius: 1.0 });
  knotBuffer = new PointBuffer({ capacity: knot.length, size: 0.03, opacity: 1.0 });
  scene.add(knotBuffer);
  writeBuffer(knotBuffer, knot, () => 0);

  resampleFiber();
}

function resampleFiber(): void {
  if (fiberBuffer) { scene.remove(fiberBuffer); fiberBuffer.dispose(); fiberBuffer = null; }
  meshHandle?.clearMesh();
  const F = PLANE_SINGULARITIES[currentIdx].F;

  console.log(`Sampling fiber at θ = ${(theta * 180 / Math.PI).toFixed(0)}°...`);
  const fiber = sampleFiber(F, { numPoints: 50000, radius: 1.0, theta });
  console.log(`Got ${fiber.length} fiber points`);

  fiberBuffer = new PointBuffer({ capacity: fiber.length, size: 0.015, opacity: 0.7 });
  scene.add(fiberBuffer);
  writeBuffer(fiberBuffer, fiber, (_i, p) => {
    const r = Math.sqrt(cAbs2(evaluate(F, p)));
    return (r * 2) % 1;
  });
}

// --- Overlay ---
const panel = createPanel();
const info = panel.addInfo('');
panel.addDropdown(
  PLANE_SINGULARITIES.map((s, i) => ({ value: i, label: s.label })),
  0,
  (i) => loadSingularity(i),
);
panel.addSlider('θ',
  { min: 0, max: 2 * Math.PI, step: 0.05, initial: 0,
    format: (v) => `${(v * 180 / Math.PI).toFixed(0)}°` },
  (v) => { theta = v; resampleFiber(); },
);

const meshHandle = attachMeshPanel({
  scene,
  panel,
  getPoints: meshPoints,
  fileName: () => `${slugify(PLANE_SINGULARITIES[currentIdx].label)}-${meshSource}`,
  defaultKeepBoundaries: 2,
  extraControls: (p) => {
    p.addDropdown<'fiber' | 'knot'>([
      { value: 'fiber', label: 'fiber (surface)' },
      { value: 'knot', label: 'link (knot)' },
    ], meshSource, (v) => { meshSource = v; });
    p.addCheckbox('+ boundary (link) points', includeBoundary, (v) => { includeBoundary = v; });
  },
});

loadSingularity(0);
scene.start();
