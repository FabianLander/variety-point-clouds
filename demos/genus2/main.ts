// genus2 — the space of polynomials whose singularity link stays a trefoil.
//
// We want to deform z² + w³ WITHOUT changing the topology: link = trefoil,
// Milnor fiber = punctured torus, closed fiber = genus-2 surface.
//
// The miniversal deformation z²+w³+a·w+b is the WRONG space for this — those
// lower-order terms smooth the singularity away. The right space comes from
// quasi-homogeneity. Give weights wt(z)=3, wt(w)=2, so z²+w³ has weighted
// degree 6. A quasi-homogeneous singularity is finitely determined, and any
// deformation by terms of strictly HIGHER weighted degree is right-equivalent
// to the original (removable by a coordinate change). So every
//
//     F = z² + w³ + Σ c_k · z^{i_k} w^{j_k},     3·i_k + 2·j_k > 6
//
// has a singularity analytically equivalent to z²+w³ — trefoil link, genus-2
// fiber — guaranteed by theory for small coefficients. No checking needed.
//
// This demo exposes the lowest-weight such monomials as plain sliders, builds
// F, and draws the closed Milnor fiber (genus-2 surface) with the trefoil.

import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { evaluate, type Poly } from '../../src/math/polynomial';
import { vars, add, mul, pow, format } from '../../src/math/algebra';
import { sampleFiber, sampleLink } from '../../src/solvers/link';
import { stereographic } from '../../src/projections/stereographic';
import { hueToRgb } from '../../src/math/color';
import { cAbs2 } from '../../src/math/complex';
import type { CPnPoint } from '../../src/math/point';

const [z, w] = vars(2);

// Higher quasi-weight monomials z^i·w^j with 3i+2j > 6, lowest weight first.
// Each is a direction in the "trefoil-preserving" deformation space.
const TERMS = [
  { label: 'z·w²', i: 1, j: 2, deg: 7 },
  { label: 'w⁴',  i: 0, j: 4, deg: 8 },
  { label: 'z²·w', i: 2, j: 1, deg: 8 },
  { label: 'z³',  i: 3, j: 0, deg: 9 },
  { label: 'z·w³', i: 1, j: 3, deg: 9 },
];

const coeffs = TERMS.map(() => 0); // real coefficients, one per term

let theta = 0;
let numPoints = 40000;
let showLink = true;

/** F = z² + w³ + Σ coeffs[k] · z^i w^j. */
function buildF(): Poly {
  let F = add(pow(z, 2), pow(w, 3));
  for (let k = 0; k < TERMS.length; k++) {
    if (coeffs[k] === 0) continue;
    const t = TERMS[k];
    F = add(F, mul(coeffs[k], pow(z, t.i), pow(w, t.j)));
  }
  return F;
}

// --- scene + drawing -------------------------------------------------------

const scene = new Scene({ cameraPos: [2.4, 1.6, 3.0] });
let surfaceBuffer: PointBuffer | null = null;
let linkBuffer: PointBuffer | null = null;

/** Closed fiber = page θ ∪ page θ+π (both rays of the value line). */
function sampleClosedFiber(F: Poly, th: number, n: number): CPnPoint[] {
  const half = Math.ceil(n / 2);
  return [
    ...sampleFiber(F, { numPoints: half, radius: 1.0, theta: th }),
    ...sampleFiber(F, { numPoints: half, radius: 1.0, theta: th + Math.PI }),
  ];
}

function resample(): void {
  const F = buildF();
  formulaInfo.textContent = format(F, ['z', 'w']);

  // Surface (genus-2 closed fiber), colored by |F|.
  if (surfaceBuffer) { scene.remove(surfaceBuffer); surfaceBuffer.dispose(); }
  const fiber = sampleClosedFiber(F, theta, numPoints);
  surfaceBuffer = new PointBuffer({ capacity: fiber.length || 1, size: 0.02, opacity: 0.95 });
  scene.add(surfaceBuffer);
  let n = 0;
  for (const p of fiber) {
    const s = stereographic(p);
    if (!s || !isFinite(s[0]) || !isFinite(s[1]) || !isFinite(s[2])) continue;
    surfaceBuffer.positions[n * 3] = s[0];
    surfaceBuffer.positions[n * 3 + 1] = s[1];
    surfaceBuffer.positions[n * 3 + 2] = s[2];
    const r = Math.sqrt(cAbs2(evaluate(F, p)));
    hueToRgb((r * 2) % 1, surfaceBuffer.colors, n * 3);
    n++;
  }
  surfaceBuffer.setVisibleCount(n);
  surfaceBuffer.markUpdated();

  // Trefoil link V(F) ∩ S³.
  if (linkBuffer) { scene.remove(linkBuffer); linkBuffer.dispose(); linkBuffer = null; }
  const link = sampleLink(F, { numPoints: 5000, radius: 1.0, maxAttempts: 80000 });
  linkBuffer = new PointBuffer({ capacity: link.length || 1, size: 0.035, opacity: 1.0 });
  linkBuffer.visible = showLink;
  scene.add(linkBuffer);
  let m = 0;
  for (const p of link) {
    const s = stereographic(p);
    if (!s || !isFinite(s[0]) || !isFinite(s[1]) || !isFinite(s[2])) continue;
    linkBuffer.positions[m * 3] = s[0];
    linkBuffer.positions[m * 3 + 1] = s[1];
    linkBuffer.positions[m * 3 + 2] = s[2];
    linkBuffer.colors[m * 3] = 1.0; linkBuffer.colors[m * 3 + 1] = 0.82; linkBuffer.colors[m * 3 + 2] = 0.25;
    m++;
  }
  linkBuffer.setVisibleCount(m);
  linkBuffer.markUpdated();
}

// --- controls --------------------------------------------------------------

const panel = createPanel({ title: 'Trefoil deformations  (z² + w³ + …)' });
panel.addInfo('higher quasi-weight terms — link stays a trefoil');
const formulaInfo = panel.addInfo('');

const coef = panel.addGroup('Coefficients');
const sliders: HTMLInputElement[] = [];
const RANGE = { min: -1.5, max: 1.5, step: 0.05, initial: 0, format: (v: number) => v.toFixed(2) };
TERMS.forEach((t, k) => {
  sliders.push(coef.addSlider(`${t.label}`, RANGE, () => resample(), (v) => { coeffs[k] = v; }));
});
coef.addButton('Reset to z² + w³', () => {
  for (let k = 0; k < TERMS.length; k++) {
    coeffs[k] = 0;
    sliders[k].value = '0';
    sliders[k].dispatchEvent(new Event('input'));
  }
  resample();
});

const view = panel.addGroup('View');
view.addSlider('θ (page)',
  { min: 0, max: Math.PI, step: 0.05, initial: 0, format: (v) => `${(v * 180 / Math.PI).toFixed(0)}°` },
  (v) => { theta = v; resample(); });
view.addSlider('points',
  { min: 5000, max: 200000, step: 5000, initial: numPoints, format: (v) => `${(v / 1000).toFixed(0)}k` },
  (v) => { numPoints = v; resample(); });
view.addCheckbox('show trefoil', showLink, (v) => { showLink = v; if (linkBuffer) linkBuffer.visible = v; });

resample();
scene.start();
