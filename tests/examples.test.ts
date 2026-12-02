// Migration guard: every predefined polynomial variety must equal — exactly,
// term for term — the snapshot taken before examples/ was rewritten from
// poly() exponent rows to the algebra (vars/add/mul/pow/eq). If you change a
// variety on purpose, regenerate its snapshot entry deliberately.
import { describe, it, expect } from 'vitest';
import type { Poly } from '../src/math/polynomial';
import { equals, format } from '../src/math/algebra';
import { ALL_EXAMPLES } from '../src/examples/registry';
import SNAPSHOT from './fixtures/example-polys.json';

const snapshot = SNAPSHOT as Record<string, Poly[]>;

describe('examples match the pre-migration snapshot (tol = 0)', () => {
  for (const ex of ALL_EXAMPLES) {
    if (ex.kind === 'real-system') continue;
    const polys = ex.kind === 'intersection' ? ex.system : [ex.F];

    it(ex.id, () => {
      const expected = snapshot[ex.id];
      expect(expected, `no snapshot for ${ex.id}`).toBeDefined();
      expect(polys.length).toBe(expected.length);
      for (let i = 0; i < polys.length; i++) {
        expect(
          equals(polys[i], expected[i], 0),
          `${ex.id}[${i}]: got ${format(polys[i])}, snapshot ${format(expected[i])}`,
        ).toBe(true);
      }
    });
  }
});
