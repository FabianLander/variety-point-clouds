import { describe, it, expect } from 'vitest';
import { veronese, veroneseDim } from '../src/embeddings/veronese';
import { projectorEmbed, projectorDim } from '../src/embeddings/projector';
import { cAbs2 } from '../src/math/complex';
import { normalize, randomDirection } from '../src/math/point';

describe('Veronese embedding', () => {
  it('veroneseDim(3, 2) = C(4, 2) = 6', () => {
    expect(veroneseDim(3, 2)).toBe(6);
  });

  it('veroneseDim(4, 3) = C(6, 3) = 20', () => {
    expect(veroneseDim(4, 3)).toBe(20);
  });

  it('is an isometric embedding: |nu_d(p)|^2 = (|p|^2)^d for the multinomial-weighted map', () => {
    // Identity: sum_{|e|=d} (d! / prod e_i!) * prod |p_i|^{2 e_i} = (sum |p_i|^2)^d.
    const d = 3, n = 4;
    const v = veronese(n, d);
    for (let trial = 0; trial < 5; trial++) {
      const p = normalize(randomDirection(n));
      const img = v(p);
      let norm2 = 0;
      for (const z of img) norm2 += cAbs2(z);
      expect(norm2).toBeCloseTo(1, 10);
    }
  });
});

describe('Projector embedding', () => {
  it('projectorDim(k) = k^2', () => {
    expect(projectorDim(3)).toBe(9);
    expect(projectorDim(4)).toBe(16);
  });

  it('trace(P) = 1 for P = v v^* with |v| = 1', () => {
    for (const k of [2, 3, 4, 5]) {
      const v = normalize(randomDirection(k));
      const out = new Float64Array(k * k);
      projectorEmbed(v, out, 0);
      // First k entries are the diagonal entries |v_i|^2.
      let tr = 0;
      for (let i = 0; i < k; i++) tr += out[i];
      expect(tr).toBeCloseTo(1, 10);
    }
  });

  it('|P|_F^2 = 1 for P a rank-1 projector (Frobenius norm)', () => {
    // For P = v v^* with |v| = 1: |P|_F^2 = trace(P^* P) = trace(P^2) = trace(P) = 1.
    // Our layout stores P as a real vector with the off-diagonal sqrt(2) weights,
    // so the Euclidean norm of the output equals |P|_F.
    for (const k of [2, 3, 4, 5]) {
      const v = normalize(randomDirection(k));
      const out = new Float64Array(k * k);
      projectorEmbed(v, out, 0);
      let sum = 0;
      for (let i = 0; i < k * k; i++) sum += out[i] * out[i];
      expect(sum).toBeCloseTo(1, 10);
    }
  });
});
