// Test system for the rank-deficient real solver: 6 independent trig equations
// in 2 reals + 6 angles, plus 2 equations that are trivial combinations of the
// first six (F7 = F1 + F3, F8 = F2 * F5). The dependent pair adds no constraint,
// so V(F1..F8) is the same ~2-dimensional manifold as V(F1..F6) — the full 8x8
// Jacobian has rank 6 on the solution set. This is the overdetermined /
// rank-deficient stress case the regularized Gauss-Newton step is built for.
//
// Variable layout: x = [r1, r2, t1, t2, t3, t4, t5, t6]  (indices 0..7).

const { sin, cos } = Math;

/** F : R^8 -> R^8. Returns the 8 residuals at x. */
export function residual(x: number[]): number[] {
  const [r1, r2, t1, t2, t3, t4, t5, t6] = x;

  const F1 = sin(t1) + cos(t2) + r1 - 1;
  const F2 = sin(t2) * cos(t3) + r2 - 0.5;
  const F3 = cos(t1) + sin(t3) * sin(t4) - 0.5 * r1;
  const F4 = sin(t4) + r2 * cos(t5) - 0.3;
  const F5 = cos(t5) + sin(t6) * cos(t1) - 0.2;
  const F6 = sin(t6) * sin(t2) + cos(t4) + 0.1 * r1 * r2 - 0.4;

  const F7 = F1 + F3; // trivial sum of earlier residuals
  const F8 = F2 * F5; // trivial product of earlier residuals

  return [F1, F2, F3, F4, F5, F6, F7, F8];
}

/** Analytic Jacobian: 8x8 matrix, row i = grad F_i, column j = d/dx[j]. */
export function jacobian(x: number[]): number[][] {
  const [r1, r2, t1, t2, t3, t4, t5, t6] = x;

  // Rows for the six base equations (columns: r1 r2 t1 t2 t3 t4 t5 t6).
  const J1 = [1, 0, cos(t1), -sin(t2), 0, 0, 0, 0];
  const J2 = [0, 1, 0, cos(t2) * cos(t3), -sin(t2) * sin(t3), 0, 0, 0];
  const J3 = [-0.5, 0, -sin(t1), 0, cos(t3) * sin(t4), sin(t3) * cos(t4), 0, 0];
  const J4 = [0, cos(t5), 0, 0, 0, cos(t4), -r2 * sin(t5), 0];
  const J5 = [0, 0, -sin(t6) * sin(t1), 0, 0, 0, -sin(t5), cos(t6) * cos(t1)];
  const J6 = [0.1 * r2, 0.1 * r1, 0, sin(t6) * cos(t2), 0, -sin(t4), 0, cos(t6) * sin(t2)];

  // Dependent rows. F7 = F1 + F3  =>  grad F7 = grad F1 + grad F3.
  const J7 = J1.map((v, j) => v + J3[j]);

  // F8 = F2 * F5  =>  grad F8 = F5 * grad F2 + F2 * grad F5.
  const F2 = sin(t2) * cos(t3) + r2 - 0.5;
  const F5 = cos(t5) + sin(t6) * cos(t1) - 0.2;
  const J8 = J2.map((v, j) => F5 * v + F2 * J5[j]);

  return [J1, J2, J3, J4, J5, J6, J7, J8];
}

/** Natural start box: angles in [-pi, pi], the two reals in [-3, 3]. */
export const box = {
  lo: [-3, -3, -Math.PI, -Math.PI, -Math.PI, -Math.PI, -Math.PI, -Math.PI],
  hi: [3, 3, Math.PI, Math.PI, Math.PI, Math.PI, Math.PI, Math.PI],
};
