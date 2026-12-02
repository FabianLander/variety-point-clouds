import * as THREE from 'three';
import { Scene } from '../../src/viewer/Scene';
import { PointBuffer } from '../../src/viewer/PointBuffer';
import { createPanel } from '../../src/viewer/overlay';
import { PLANE_SINGULARITIES } from '../../src/examples/singularities';
import { evaluate, type Poly } from '../../src/math/polynomial';
import { sampleFiber } from '../../src/solvers/link';
import { stereographic } from '../../src/projections/stereographic';
import { cAbs2 } from '../../src/math/complex';
import type { CPnPoint } from '../../src/math/point';
import { attachMeshPanel, slugify } from '../../src/viewer/meshPanel';

const scene = new Scene();

// Custom shader: per-point size from aSize buffer, soft circle falloff.
const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexColors: true,
  uniforms: {
    baseSize: { value: 0.012 },
    opacity: { value: 0.95 },
  },
  vertexShader: `
    attribute float aSize;
    varying vec3 vColor;
    uniform float baseSize;
    void main() {
      vColor = color;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * baseSize * 300.0 / -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    uniform float opacity;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float alpha = opacity * smoothstep(1.0, 0.4, d);
      gl_FragColor = vec4(vColor, alpha);
    }
  `,
});

// Full closed surface = both rays θ and θ+π.
function sampleFullFiber(F: Poly, theta: number, numPoints: number): CPnPoint[] {
  const half = Math.ceil(numPoints / 2);
  const a = sampleFiber(F, { numPoints: half, radius: 1.0, theta });
  const b = sampleFiber(F, { numPoints: half, radius: 1.0, theta: theta + Math.PI });
  return [...a, ...b];
}

let currentIdx = 0;
let theta = 0;
let numPoints = 80000;
let buffer: PointBuffer | null = null;

function resample(): void {
  if (buffer) { scene.remove(buffer); buffer.dispose(); }
  meshHandle?.clearMesh();
  const F = PLANE_SINGULARITIES[currentIdx].F;
  const pts = sampleFullFiber(F, theta, numPoints);

  buffer = new PointBuffer({
    capacity: pts.length,
    material,
    extraAttributes: [{ name: 'aSize', itemSize: 1 }],
  });
  scene.add(buffer);

  const sizes = buffer.getAttribute('aSize');
  let n = 0;
  for (const p of pts) {
    const s = stereographic(p);
    if (!s || !isFinite(s[0]) || !isFinite(s[1]) || !isFinite(s[2])) continue;
    const r = Math.sqrt(cAbs2(evaluate(F, p)));
    const dist = Math.sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
    buffer.positions[n * 3] = s[0];
    buffer.positions[n * 3 + 1] = s[1];
    buffer.positions[n * 3 + 2] = s[2];
    const t = ((r * 3) % 1) * 2 * Math.PI;
    buffer.colors[n * 3]     = 0.72 + 0.28 * Math.cos(t - 0.3);
    buffer.colors[n * 3 + 1] = 0.58 + 0.25 * Math.cos(t - 2.4);
    buffer.colors[n * 3 + 2] = 0.65 + 0.28 * Math.cos(t - 4.2);
    sizes[n] = 1 + dist * dist;
    n++;
  }
  buffer.setVisibleCount(n);
  buffer.markUpdated();
  material.uniforms.baseSize.value = 3.0 / Math.sqrt(Math.max(1, pts.length));
}

// --- Overlay ---
const panel = createPanel({ title: 'Seifert Surface', collapsed: true });
panel.addDropdown(
  PLANE_SINGULARITIES.map((s, i) => ({ value: i, label: s.label })),
  0,
  (i) => { currentIdx = i; resample(); },
);
panel.addSlider('θ',
  { min: 0, max: Math.PI, step: 0.05, initial: 0,
    format: (v) => `${(v * 180 / Math.PI).toFixed(0)}°` },
  (v) => { theta = v; resample(); },
);
panel.addSlider('Points',
  { min: 5000, max: 500000, step: 5000, initial: 80000,
    format: (v) => `${(v / 1000).toFixed(0)}k` },
  (v) => { numPoints = v; resample(); },
);

// Meshing: operate on the current surface point cloud.
const meshHandle = attachMeshPanel({
  scene,
  panel,
  getPoints: () => buffer?.visiblePositions() ?? new Float32Array(0),
  fileName: () => `seifert-${slugify(PLANE_SINGULARITIES[currentIdx].label)}`,
});

resample();
scene.start();
