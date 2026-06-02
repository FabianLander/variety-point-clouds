// Complete intersections V(F₁, ..., Fₖ) in CP^n.
import { poly } from '../math/polynomial';
import type { IntersectionExample } from './types';

// --- Real curves in RP³ (two equations of various degrees) --------------

export const REAL_22_RP3: IntersectionExample = {
  kind: 'intersection',
  id: 'real-22-rp3',
  label: 'RP³ curve: two quadrics (2,2)',
  real: true,
  defaultPoints: 10000,
  system: [
    poly(4, [[2,0,0,0,1],[0,2,0,0,1],[0,0,2,0,-1],[0,0,0,2,-1]]),
    poly(4, [[2,0,0,0,1],[0,2,0,0,-1],[0,0,2,0,1],[0,0,0,2,-2]]),
  ],
};

export const REAL_23_RP3: IntersectionExample = {
  kind: 'intersection',
  id: 'real-23-rp3',
  label: 'RP³ curve: quadric + cubic (2,3)',
  real: true,
  defaultPoints: 15000,
  system: [
    poly(4, [[2,0,0,0,1],[0,2,0,0,1],[0,0,2,0,-1],[0,0,0,2,-1]]),
    poly(4, [[3,0,0,0,1],[0,3,0,0,1],[0,0,3,0,1],[0,0,0,3,-3]]),
  ],
};

export const REAL_33_RP3: IntersectionExample = {
  kind: 'intersection',
  id: 'real-33-rp3',
  label: 'RP³ curve: two cubics (3,3)',
  real: true,
  defaultPoints: 15000,
  system: [
    poly(4, [[3,0,0,0,1],[0,3,0,0,1],[0,0,3,0,-1],[0,0,0,3,-1]]),
    poly(4, [[2,1,0,0,1],[1,0,2,0,-1],[0,0,0,3,1]]),
  ],
};

export const REAL_44_RP3: IntersectionExample = {
  kind: 'intersection',
  id: 'real-44-rp3',
  label: 'RP³ curve: two quartics (4,4)',
  real: true,
  defaultPoints: 20000,
  system: [
    poly(4, [[4,0,0,0,1],[0,4,0,0,1],[0,0,4,0,-1],[0,0,0,4,-1]]),
    poly(4, [[3,1,0,0,1],[1,3,0,0,-1],[0,0,3,1,1],[0,0,1,3,-1]]),
  ],
};

// --- Complex curves in CP³ ---------------------------------------------

export const CPLX_22_CP3: IntersectionExample = {
  kind: 'intersection',
  id: 'cplx-22-cp3',
  label: 'CP³ curve: (2,2) genus 1',
  defaultPoints: 8000,
  system: [
    poly(4, [[2,0,0,0,1],[0,2,0,0,1],[0,0,2,0,1],[0,0,0,2,-3]]),
    poly(4, [[2,0,0,0,1],[0,2,0,0,-1],[0,0,2,0,2],[0,0,0,2,-2]]),
  ],
};

export const CPLX_23_CP3: IntersectionExample = {
  kind: 'intersection',
  id: 'cplx-23-cp3',
  label: 'CP³ curve: (2,3) genus 4',
  defaultPoints: 12000,
  system: [
    poly(4, [[2,0,0,0,1],[0,2,0,0,1],[0,0,2,0,1],[0,0,0,2,-3]]),
    poly(4, [[3,0,0,0,1],[0,3,0,0,1],[0,0,3,0,1],[0,0,0,3,-3]]),
  ],
};

export const CPLX_33_CP3: IntersectionExample = {
  kind: 'intersection',
  id: 'cplx-33-cp3',
  label: 'CP³ curve: (3,3) genus 10',
  defaultPoints: 15000,
  system: [
    poly(4, [[3,0,0,0,1],[0,3,0,0,1],[0,0,3,0,1],[0,0,0,3,-3]]),
    poly(4, [[2,1,0,0,1],[0,2,0,1,1],[1,0,2,0,1],[0,0,0,3,-3]]),
  ],
};

export const CPLX_24_CP3: IntersectionExample = {
  kind: 'intersection',
  id: 'cplx-24-cp3',
  label: 'CP³ curve: (2,4) genus 9',
  defaultPoints: 15000,
  system: [
    poly(4, [[2,0,0,0,1],[0,2,0,0,1],[0,0,2,0,1],[0,0,0,2,-3]]),
    poly(4, [[4,0,0,0,1],[0,4,0,0,1],[0,0,4,0,1],[0,0,0,4,-3]]),
  ],
};

// --- Complex curves in CP⁴ (three equations) ---------------------------

export const CPLX_222_CP4: IntersectionExample = {
  kind: 'intersection',
  id: 'cplx-222-cp4',
  label: 'CP⁴ curve: (2,2,2) genus 5',
  defaultPoints: 15000,
  system: [
    poly(5, [[2,0,0,0,0,1],[0,2,0,0,0,1],[0,0,2,0,0,1],[0,0,0,2,0,-1],[0,0,0,0,2,-2]]),
    poly(5, [[2,0,0,0,0,1],[0,2,0,0,0,-1],[0,0,2,0,0,2],[0,0,0,2,0,1],[0,0,0,0,2,-4]]),
    poly(5, [[2,0,0,0,0,2],[0,2,0,0,0,1],[0,0,2,0,0,-1],[0,0,0,2,0,1],[0,0,0,0,2,-3]]),
  ],
};

// --- Real surfaces in RP⁴ ---------------------------------------------

export const REAL_22_RP4_DELPEZZO: IntersectionExample = {
  kind: 'intersection',
  id: 'real-22-rp4-delpezzo',
  label: 'RP⁴ surface: del Pezzo (2,2)',
  real: true,
  defaultPoints: 30000,
  system: [
    poly(5, [[2,0,0,0,0,1],[0,2,0,0,0,1],[0,0,2,0,0,-1],[0,0,0,2,0,-1],[0,0,0,0,2,-1]]),
    poly(5, [[2,0,0,0,0,1],[0,2,0,0,0,-1],[0,0,2,0,0,1],[0,0,0,2,0,-1],[0,0,0,0,2,2]]),
  ],
};

export const REAL_23_RP4_K3: IntersectionExample = {
  kind: 'intersection',
  id: 'real-23-rp4-k3',
  label: 'RP⁴ surface: K3 (2,3)',
  real: true,
  defaultPoints: 40000,
  system: [
    poly(5, [[2,0,0,0,0,1],[0,2,0,0,0,1],[0,0,2,0,0,1],[0,0,0,2,0,-1],[0,0,0,0,2,-2]]),
    poly(5, [[3,0,0,0,0,1],[0,3,0,0,0,1],[0,0,3,0,0,1],[0,0,0,3,0,1],[0,0,0,0,3,-4]]),
  ],
};

// --- Real surface in RP⁵ (three quadrics → K3) -------------------------

export const REAL_222_RP5_K3: IntersectionExample = {
  kind: 'intersection',
  id: 'real-222-rp5-k3',
  label: 'RP⁵ surface: K3 (2,2,2)',
  real: true,
  defaultPoints: 40000,
  system: [
    poly(6, [[2,0,0,0,0,0,1],[0,2,0,0,0,0,1],[0,0,2,0,0,0,-1],[0,0,0,2,0,0,-1],[0,0,0,0,2,0,1],[0,0,0,0,0,2,-2]]),
    poly(6, [[2,0,0,0,0,0,1],[0,2,0,0,0,0,-1],[0,0,2,0,0,0,1],[0,0,0,2,0,0,2],[0,0,0,0,2,0,-1],[0,0,0,0,0,2,-2]]),
    poly(6, [[2,0,0,0,0,0,2],[0,2,0,0,0,0,1],[0,0,2,0,0,0,1],[0,0,0,2,0,0,-1],[0,0,0,0,2,0,-1],[0,0,0,0,0,2,-2]]),
  ],
};

// --- Collections -------------------------------------------------------

export const INTERSECTIONS: IntersectionExample[] = [
  REAL_22_RP3, REAL_23_RP3, REAL_33_RP3, REAL_44_RP3,
  CPLX_22_CP3, CPLX_23_CP3, CPLX_33_CP3, CPLX_24_CP3,
  CPLX_222_CP4,
  REAL_22_RP4_DELPEZZO, REAL_23_RP4_K3,
  REAL_222_RP5_K3,
];
