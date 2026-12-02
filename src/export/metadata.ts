// Sidecar JSON descriptor written alongside each exported dataset.
// Tells downstream tooling (PyTorch loaders, etc.) what the rows mean.
import type { Example } from '../examples/types';
import type { SampleOptions, EmbedOptions } from './pipeline';
import { veroneseDim } from '../embeddings/veronese';

export interface DatasetMetadata {
  variety: {
    id: string;
    kind: Example['kind'];
    label: string;
    note?: string;
    sourceVars: number;       // n in CP^{n-1} (or C^n for singularities)
  };
  sampling: {
    requestedPoints?: number;
    actualPoints: number;
    real?: boolean;
    mode?: 'link' | 'fiber';
    radius?: number;
    theta?: number;
  };
  embedding: {
    veroneseDegree?: number;
    veroneseDim?: number;     // dim of CP^{N-1} after ν_d (if applied)
    output: 'projector' | 'real-flat';
  };
  shape: { rows: number; cols: number };
  format: 'csv' | 'npy';
}

export function buildMetadata(
  ex: Example,
  sample: SampleOptions,
  actualPoints: number,
  embed: EmbedOptions,
  sourceVars: number,
  outputCols: number,
  format: 'csv' | 'npy',
): DatasetMetadata {
  const vDeg = embed.veroneseDegree;
  return {
    variety: {
      id: ex.id,
      kind: ex.kind,
      label: ex.label,
      note: ex.note,
      sourceVars,
    },
    sampling: {
      requestedPoints: sample.numPoints,
      actualPoints,
      real: ex.kind === 'hypersurface' || ex.kind === 'intersection' ? ex.real : undefined,
      mode: ex.kind === 'singularity' ? (sample.mode ?? 'link') : undefined,
      radius: ex.kind === 'singularity' ? (sample.radius ?? 1.0) : undefined,
      theta: ex.kind === 'singularity' && sample.mode === 'fiber' ? (sample.theta ?? 0) : undefined,
    },
    embedding: {
      veroneseDegree: vDeg,
      veroneseDim: vDeg ? veroneseDim(sourceVars, vDeg) : undefined,
      output: embed.output ?? 'projector',
    },
    shape: { rows: actualPoints, cols: outputCols },
    format,
  };
}

export function toMetadataJson(meta: DatasetMetadata): string {
  return JSON.stringify(meta, null, 2) + '\n';
}
