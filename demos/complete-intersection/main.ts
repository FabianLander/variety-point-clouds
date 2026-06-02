import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { INTERSECTIONS } from '../../src/examples/intersections';
import { evaluate } from '../../src/math/polynomial';
import { sampleCompleteIntersection } from '../../src/solvers/intersection';
import { hueToRgb } from '../../src/math/color';
import { cAbs2 } from '../../src/math/complex';
import { randomOrthoMatrix } from '../../src/projections/randomMatrix';
import { applyLinear } from '../../src/projections/linear';
import { realAffineCoords, complexAffineCoords } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';

const scene = new Scene();
const SCALE = 3.0;
let buffer: PointBuffer | null = null;

function render(samples: ReturnType<typeof sampleCompleteIntersection>, isReal: boolean): void {
  const affine: number[][] = [];
  for (const p of samples) {
    const coords = isReal ? realAffineCoords(p) : complexAffineCoords(p);
    if (!coords) continue;
    let mag = 0;
    for (const c of coords) mag += c * c;
    if (mag > 400) continue;
    affine.push(coords);
  }

  const affineDim = affine.length > 0 ? affine[0].length : 3;
  const proj = affineDim <= 3 ? null : randomOrthoMatrix(affineDim, 3);

  if (buffer) { scene.remove(buffer); buffer.dispose(); }
  buffer = new PointBuffer({ capacity: affine.length, size: 0.02, opacity: 0.9 });
  scene.add(buffer);

  for (let i = 0; i < affine.length; i++) {
    const c = affine[i];
    const xyz: [number, number, number] = proj
      ? applyLinear(proj, affineDim, c)
      : [c[0], c[1], c[2] ?? 0];
    const [x, y, z] = compactify(xyz, SCALE);
    buffer.positions[i * 3] = x;
    buffer.positions[i * 3 + 1] = y;
    buffer.positions[i * 3 + 2] = z;
    const mag = Math.sqrt(xyz[0] * xyz[0] + xyz[1] * xyz[1] + xyz[2] * xyz[2]);
    hueToRgb((mag * 0.2) % 1, buffer.colors, i * 3);
  }
  buffer.setVisibleCount(affine.length);
  buffer.markUpdated();
  info.textContent = `${affine.length} pts${proj ? ' (random R⁴→R³ projection)' : ''}`;
}

function loadExample(idx: number): void {
  const ex = INTERSECTIONS[idx];

  console.log(`Sampling ${ex.label}...`);
  const samples = sampleCompleteIntersection(ex.system, {
    numPoints: ex.defaultPoints, real: ex.real,
  });
  console.log(`Got ${samples.length} points`);

  let maxRes = 0;
  for (const p of samples) {
    let r = 0;
    for (const F of ex.system) r += cAbs2(evaluate(F, p));
    if (r > maxRes) maxRes = r;
  }
  console.log(`Max residual: ${maxRes.toExponential(2)}`);

  render(samples, ex.real ?? false);
}

// --- Overlay ---
const panel = createPanel();
panel.addDropdown(
  INTERSECTIONS.map((ex, i) => ({ value: i, label: ex.label })),
  0,
  (i) => loadExample(i),
);
const info = panel.addInfo('');

loadExample(0);
scene.start();
