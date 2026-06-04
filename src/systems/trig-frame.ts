// Real equation system from eqns.txt (Mathematica InputForm, auto-converted).
//
// Variables: x = [s, t, a1, a2, b1, b2, c1, c2]
//   s, t                two real parameters (E^s = exp(s), ...)
//   a1,a2,b1,b2,c1,c2   six angles (inside sin/cos)
//
// 11 residuals, 8 unknowns (overdetermined; solution set is positive-dimensional):
//   eqns 0..3  = entries of a 2x2 matrix set equal to the identity -> 1,0,0,1
//   eqns 4..7  = entries of a second 2x2 matrix set equal to the identity -> 1,0,0,1
//   eqn  8     = a scalar relation set equal to 0
//   eqns 9..10 = angle-sum constraints  a1+b1+c1 = pi,  a2+b2+c2 = pi
//
// The six exp() and fourteen sin/cos() subexpressions are hoisted and computed
// once per evaluation, then reused symbolically in the formulas below.

import type { RealSystemDef } from './types';

export function residual(x: number[]): number[] {
  const [s, t, a1, a2, b1, b2, c1, c2] = x;

  // exponentials (computed once)
  const es = Math.exp(s), et = Math.exp(t);
  const ies = 1 / es, iet = 1 / et;
  const esmt = es * iet;    // e^(s-t)
  const emsmt = ies * iet;  // e^(-s-t)
  const espt = es * et;     // e^(s+t)
  const emspt = ies * et;   // e^(-s+t)

  // sines / cosines (computed once)
  const sa1 = Math.sin(a1), ca1 = Math.cos(a1);
  const sa2 = Math.sin(a2), ca2 = Math.cos(a2);
  const sb1 = Math.sin(b1), cb1 = Math.cos(b1);
  const sb2 = Math.sin(b2), cb2 = Math.cos(b2);
  const sc1 = Math.sin(c1), cc1 = Math.cos(c1);
  const sc2 = Math.sin(c2), cc2 = Math.cos(c2);
  const sa1b1 = Math.sin(a1 + b1), sa2b2 = Math.sin(a2 + b2);

  return [
    (es*cc2*(es*sb1*((cc2*(es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es))/et - et*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2) + (cb1*(et*cc2*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es) + ((es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2)/et))/es) + (sc2*(es*cb1*((cc2*(es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es))/et - et*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2) - (sb1*(et*cc2*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es) + ((es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2)/et))/es))/es) - 1,
    (-(es*sc2*(es*sb1*((cc2*(es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es))/et - et*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2) + (cb1*(et*cc2*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es) + ((es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2)/et))/es)) + (cc2*(es*cb1*((cc2*(es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es))/et - et*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2) - (sb1*(et*cc2*(es*sa1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) + (ca1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es) + ((es*ca1*(-(emsmt*ca2*sa1) - esmt*ca1*sa2) - (sa1*(esmt*ca1*ca2 - emsmt*sa1*sa2))/es)*sc2)/et))/es))/es),
    ((sc2*(-((sb1*(et*cc2*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2)) + ((-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2)/et))/es) + es*cb1*((cc2*(-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2)))/et - et*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2)))/es + es*cc2*((cb1*(et*cc2*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2)) + ((-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2)/et))/es + es*sb1*((cc2*(-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2)))/et - et*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2))),
    ((cc2*(-((sb1*(et*cc2*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2)) + ((-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2)/et))/es) + es*cb1*((cc2*(-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2)))/et - et*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2)))/es - es*sc2*((cb1*(et*cc2*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2)) + ((-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2)/et))/es + es*sb1*((cc2*(-((sa1*(espt*ca2*sa1 + emspt*ca1*sa2))/es) + es*ca1*(emspt*ca1*ca2 - espt*sa1*sa2)))/et - et*((ca1*(espt*ca2*sa1 + emspt*ca1*sa2))/es + es*sa1*(emspt*ca1*ca2 - espt*sa1*sa2))*sc2))) - 1,
    (et*ca2*(es*sc1*(-(et*sb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et)) + (cb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et) + (cc1*(et*cb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et) + (sb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et))/es) + (sa2*(es*cc1*(-(et*sb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et)) + (cb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et) - (sc1*(et*cb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et) + (sb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et))/es))/et) - 1,
    (-(et*sa2*(es*sc1*(-(et*sb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et)) + (cb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et) + (cc1*(et*cb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et) + (sb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et))/es)) + (ca2*(es*cc1*(-(et*sb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et)) + (cb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et) - (sc1*(et*cb2*(et*sb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) + (cb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et) + (sb2*(et*cb1*(-(esmt*cc1*sb2) - emsmt*cb2*sc1) - (sb1*(esmt*cb2*cc1 - emsmt*sb2*sc1))/et))/et))/es))/et),
    ((sa2*(-((sc1*((sb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et + et*cb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1))))/es) + es*cc1*((cb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et - et*sb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1)))))/et + et*ca2*((cc1*((sb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et + et*cb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1))))/es + es*sc1*((cb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et - et*sb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1))))),
    ((ca2*(-((sc1*((sb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et + et*cb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1))))/es) + es*cc1*((cb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et - et*sb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1)))))/et - et*sa2*((cc1*((sb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et + et*cb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1))))/es + es*sc1*((cb2*(-((sb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et) + et*cb1*(emspt*cb2*cc1 - espt*sb2*sc1)))/et - et*sb2*((cb1*(emspt*cc1*sb2 + espt*cb2*sc1))/et + et*sb1*(emspt*cb2*cc1 - espt*sb2*sc1))))) - 1,
    (sa2**2*sb1**2 - sa1*sa1b1*sb2*sa2b2),
    a1 + b1 + c1 - Math.PI,
    a2 + b2 + c2 - Math.PI,
  ];
}

const PI = Math.PI;

/** Start box: the two reals in [-2, 2], the six angles in [0, pi]. */
export const box = {
  lo: [-2, -2, 0, 0, 0, 0, 0, 0],
  hi: [ 2,  2, PI, PI, PI, PI, PI, PI],
};

/** Indices of the six angle variables in x = [s, t, a1, a2, b1, b2, c1, c2]. */
export const ANGLE_INDICES = [2, 3, 4, 5, 6, 7];

/** Keep only points whose six angles lie in [0, pi] (Newton can leave the box). */
const ANGLE_EPS = 1e-9;
export function keep(x: number[]): boolean {
  return ANGLE_INDICES.every((i) => x[i] >= -ANGLE_EPS && x[i] <= PI + ANGLE_EPS);
}

export const TRIG_FRAME: RealSystemDef = {
  id: 'trig-frame',
  label: '11-equation trig/exp frame system',
  numVars: 8,
  numEqs: 11,
  varNames: ['s', 't', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2'],
  residual,
  box,
  keep,
  defaultPoints: 20000,
};
