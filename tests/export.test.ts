import { describe, it, expect } from 'vitest';
import { toNpy } from '../src/export/npy';
import { toCsv } from '../src/export/csv';
import {
  sampleVariety,
  embedPoints,
  embeddingDim,
  sourceVars,
} from '../src/export/pipeline';
import { buildMetadata, toMetadataJson } from '../src/export/metadata';
import { FERMAT_CONIC, KLEIN_QUARTIC } from '../src/examples/curves';
import { SING_Z2_W3 } from '../src/examples/singularities';
import { REAL_22_RP3 } from '../src/examples/intersections';

describe('toNpy', () => {
  it('starts with the NumPy magic bytes', () => {
    const bytes = toNpy([new Float64Array([1, 2, 3])]);
    expect(bytes[0]).toBe(0x93);
    expect(String.fromCharCode(bytes[1], bytes[2], bytes[3], bytes[4], bytes[5])).toBe('NUMPY');
    expect(bytes[6]).toBe(1);
    expect(bytes[7]).toBe(0);
  });

  it('prelude length (10 + headerLen) is 64-aligned', () => {
    for (const cols of [1, 9, 16, 36, 100]) {
      const bytes = toNpy([new Float64Array(cols)]);
      const headerLen = bytes[8] | (bytes[9] << 8);
      expect((10 + headerLen) % 64).toBe(0);
    }
  });

  it('embeds shape and dtype in the header', () => {
    const rows = [new Float64Array(4), new Float64Array(4), new Float64Array(4)];
    const bytes = toNpy(rows);
    const headerLen = bytes[8] | (bytes[9] << 8);
    const header = new TextDecoder().decode(bytes.slice(10, 10 + headerLen));
    expect(header).toContain("'descr': '<f8'");
    expect(header).toContain("'fortran_order': False");
    expect(header).toContain("'shape': (3, 4)");
  });

  it('roundtrips Float64 values bit-exactly', () => {
    const row = new Float64Array([3.14159, -2.71828, 0, 1e-300, 1e+300]);
    const bytes = toNpy([row]);
    const headerLen = bytes[8] | (bytes[9] << 8);
    const dataOffset = 10 + headerLen;
    const view = new DataView(bytes.buffer, bytes.byteOffset + dataOffset);
    for (let i = 0; i < row.length; i++) {
      expect(view.getFloat64(i * 8, true)).toBe(row[i]);
    }
  });
});

describe('sampleVariety dispatch', () => {
  it('hypersurface example → sampleHypersurface', () => {
    const samples = sampleVariety(FERMAT_CONIC, { numPoints: 100 });
    expect(samples.length).toBeGreaterThan(50);
    expect(samples[0].length).toBe(3);
  });

  it('singularity example default mode = link', () => {
    const samples = sampleVariety(SING_Z2_W3, { numPoints: 100 });
    expect(samples.length).toBeGreaterThan(20);
    for (const p of samples) {
      const r = Math.sqrt(p.reduce((s, z) => s + z.re*z.re + z.im*z.im, 0));
      expect(r).toBeCloseTo(1, 6);
    }
  });

  it('singularity example with mode=fiber respects θ', () => {
    const samples = sampleVariety(SING_Z2_W3, { numPoints: 100, mode: 'fiber', theta: 0.5 });
    expect(samples.length).toBeGreaterThan(10);
  });

  it('intersection example uses real flag from the example', () => {
    const samples = sampleVariety(REAL_22_RP3, { numPoints: 100 });
    expect(samples.length).toBeGreaterThan(20);
    // Real samples should be... real (imaginary parts ~ 0).
    for (const p of samples) {
      for (const z of p) expect(Math.abs(z.im)).toBeLessThan(1e-8);
    }
  });
});

describe('embeddingDim formulas', () => {
  it('projector with no Veronese: dim = n²', () => {
    expect(embeddingDim(3, { output: 'projector' })).toBe(9);
    expect(embeddingDim(4, { output: 'projector' })).toBe(16);
  });

  it('real-flat with no Veronese: dim = 2n', () => {
    expect(embeddingDim(3, { output: 'real-flat' })).toBe(6);
    expect(embeddingDim(5, { output: 'real-flat' })).toBe(10);
  });

  it('Veronese ν_2 of 3 vars → projector of 6 vars → 36', () => {
    expect(embeddingDim(3, { veroneseDegree: 2, output: 'projector' })).toBe(36);
  });
});

describe('embedPoints', () => {
  it('produces rows of width embeddingDim(sourceVars, opts)', () => {
    const samples = sampleVariety(FERMAT_CONIC, { numPoints: 50 });
    const rows = embedPoints(samples, { output: 'projector' });
    expect(rows[0].length).toBe(embeddingDim(3, { output: 'projector' }));
    // Veronese path
    const rows2 = embedPoints(samples, { veroneseDegree: 2, output: 'projector' });
    expect(rows2[0].length).toBe(embeddingDim(3, { veroneseDegree: 2, output: 'projector' }));
  });

  it('returns an empty array when given no points', () => {
    expect(embedPoints([])).toEqual([]);
  });
});

describe('metadata sidecar', () => {
  it('captures variety, sampling, embedding, shape', () => {
    const samples = sampleVariety(KLEIN_QUARTIC, { numPoints: 50 });
    const embed = { veroneseDegree: 2, output: 'projector' as const };
    const cols = embeddingDim(sourceVars(KLEIN_QUARTIC), embed);
    const meta = buildMetadata(KLEIN_QUARTIC, { numPoints: 50 }, samples.length, embed, sourceVars(KLEIN_QUARTIC), cols, 'csv');
    expect(meta.variety.id).toBe('klein-quartic');
    expect(meta.variety.kind).toBe('hypersurface');
    expect(meta.sampling.requestedPoints).toBe(50);
    expect(meta.sampling.actualPoints).toBe(samples.length);
    expect(meta.embedding.veroneseDegree).toBe(2);
    expect(meta.embedding.veroneseDim).toBe(6);
    expect(meta.shape.cols).toBe(cols);
    expect(meta.format).toBe('csv');
  });

  it('json round-trips back to the same metadata', () => {
    const meta = buildMetadata(KLEIN_QUARTIC, { numPoints: 100 }, 100, { output: 'real-flat' }, 3, 6, 'npy');
    const json = toMetadataJson(meta);
    expect(JSON.parse(json)).toEqual(meta);
  });
});

describe('CSV format', () => {
  it('emits one line per row, comma-separated', () => {
    const csv = toCsv([new Float64Array([1, 2, 3]), new Float64Array([4, 5, 6])]);
    expect(csv.trim().split('\n').length).toBe(2);
    expect(csv.split('\n')[0].split(',').length).toBe(3);
  });
});
