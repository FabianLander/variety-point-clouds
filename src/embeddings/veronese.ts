// Veronese embedding nu_d : CP^n -> CP^N, multinomial-coefficient weighted monomials.
import type { Complex } from '../math/complex';
import { cMul, cScale } from '../math/complex';
import type { CPnPoint } from '../math/point';

export type VeroneseMap = (p: CPnPoint) => Complex[];

function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

function multinomialWeight(d: number, exponents: number[]): number {
  let denom = 1;
  for (const e of exponents) denom *= factorial(e);
  return Math.sqrt(factorial(d) / denom);
}

function enumerateMonomials(numVars: number, degree: number): number[][] {
  const result: number[][] = [];
  const current = new Array(numVars).fill(0);

  function recurse(varIdx: number, remaining: number): void {
    if (varIdx === numVars - 1) {
      current[varIdx] = remaining;
      result.push(current.slice());
      return;
    }
    for (let e = 0; e <= remaining; e++) {
      current[varIdx] = e;
      recurse(varIdx + 1, remaining - e);
    }
  }

  recurse(0, degree);
  return result;
}

export function veroneseDim(numVars: number, degree: number): number {
  let num = 1, den = 1;
  for (let i = 0; i < numVars - 1; i++) {
    num *= degree + numVars - 1 - i;
    den *= i + 1;
  }
  return num / den;
}

export function veronese(numVars: number, degree: number): VeroneseMap {
  const monomials = enumerateMonomials(numVars, degree);
  const weights = monomials.map((exp) => multinomialWeight(degree, exp));

  return (p: CPnPoint): Complex[] => {
    const out: Complex[] = new Array(monomials.length);
    for (let m = 0; m < monomials.length; m++) {
      const exp = monomials[m];
      let val: Complex = { re: 1, im: 0 };
      for (let v = 0; v < numVars; v++) {
        for (let a = 0; a < exp[v]; a++) val = cMul(val, p[v]);
      }
      out[m] = cScale(val, weights[m]);
    }
    return out;
  };
}
