import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { REAL_ELLIPTIC_RP2 } from '../../src/examples/curves';
import { sampleHypersurfaceReal } from '../../src/solvers/hypersurface';
import { realAffineChart } from '../../src/projections/affine';
import { compactify } from '../../src/projections/compactify';
import { composeRotation, randomSpeeds, apply, type RotationSpeed } from '../../src/math/unitary';
import { phase01, hueToRgb } from '../../src/math/color';

const scene = new Scene({ cameraPos: [0, 0, 5] });
const SCALE = 3.0;

const def = REAL_ELLIPTIC_RP2;
const samples = sampleHypersurfaceReal(def.F, { numPoints: def.defaultPoints });
console.log(`[${def.label}] ${samples.length} points`);

const buffer = new PointBuffer({ capacity: samples.length, opacity: 0.8 });
scene.add(buffer);

const speeds: RotationSpeed[] = randomSpeeds(3).filter((s) => !s.complex);
for (const s of speeds) s.rate *= 0.3;
let phase = 0;

scene.addAnimateCallback((dt) => {
  phase += dt;
  const g = composeRotation(phase, speeds, 3);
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

scene.start();
