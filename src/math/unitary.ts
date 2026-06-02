// U(n) matrices and plane-rotation generators, used to rotate point clouds in CPn.
import type { Complex } from './complex';
import { cAdd, cMul, C0, C1 } from './complex';
import type { CPnPoint } from './point';

export type MatNC = Complex[][];

export function identity(n: number): MatNC {
  const M: MatNC = [];
  for (let i = 0; i < n; i++) {
    M[i] = [];
    for (let j = 0; j < n; j++) M[i][j] = i === j ? C1 : C0;
  }
  return M;
}

export function apply(M: MatNC, p: CPnPoint): CPnPoint {
  const n = M.length;
  const out: CPnPoint = new Array(n);
  for (let i = 0; i < n; i++) {
    let s: Complex = C0;
    for (let j = 0; j < n; j++) s = cAdd(s, cMul(M[i][j], p[j]));
    out[i] = s;
  }
  return out;
}

export function compose(A: MatNC, B: MatNC): MatNC {
  const n = A.length;
  const out = identity(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      let s: Complex = C0;
      for (let j = 0; j < n; j++) s = cAdd(s, cMul(A[i][j], B[j][k]));
      out[i][k] = s;
    }
  }
  return out;
}

export function planeRotation(
  n: number,
  i: number,
  j: number,
  theta: number,
  complex: boolean,
): MatNC {
  const M = identity(n);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  if (complex) {
    M[i][i] = { re: c, im: 0 };
    M[i][j] = { re: 0, im: s };
    M[j][i] = { re: 0, im: s };
    M[j][j] = { re: c, im: 0 };
  } else {
    M[i][i] = { re: c, im: 0 };
    M[i][j] = { re: -s, im: 0 };
    M[j][i] = { re: s, im: 0 };
    M[j][j] = { re: c, im: 0 };
  }
  return M;
}

export type RotationSpeed = {
  i: number;
  j: number;
  complex: boolean;
  rate: number;
};

export function randomSpeeds(n: number, minRate = 0.04, maxRate = 0.2): RotationSpeed[] {
  const speeds: RotationSpeed[] = [];
  const pick = () =>
    (minRate + (maxRate - minRate) * Math.random()) *
    (Math.random() < 0.5 ? -1 : 1);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      speeds.push({ i, j, complex: false, rate: pick() });
      speeds.push({ i, j, complex: true, rate: pick() });
    }
  }
  return speeds;
}

export function composeRotation(phase: number, speeds: RotationSpeed[], n: number): MatNC {
  let M = identity(n);
  for (const s of speeds) {
    M = compose(M, planeRotation(n, s.i, s.j, phase * s.rate, s.complex));
  }
  return M;
}
