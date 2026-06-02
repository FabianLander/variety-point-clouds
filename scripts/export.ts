/**
 * Export a sampled variety to disk.
 *
 * Usage:
 *   npm run export -- [options]
 *
 * Required (unless --list):
 *   --variety <id>        Variety ID (see --list).
 *   --out <path>          Output file. A sidecar <path>.meta.json is written
 *                         alongside, describing the dataset.
 *
 * Sampling:
 *   --points <n>          Target point count (default: variety's defaultPoints).
 *   --mode <m>            For singularity examples: "link" (default) or "fiber".
 *   --theta <θ>           For singularity fiber: phase in radians (default: 0).
 *   --radius <r>          For singularity link/fiber: sphere radius (default: 1).
 *
 * Embedding:
 *   --veronese <d>        Compose ν_d : CP^{n-1} → CP^{N-1} before encoding.
 *   --output <mode>       "projector" (default, → R^{N²}) or "real-flat" (→ R^{2N}).
 *
 * Format:
 *   --format <f>          "csv" (default) or "npy" (NumPy binary).
 *
 * Other:
 *   --list                List all available varieties and exit.
 */

import { writeFileSync } from 'fs';

import { CURVES } from '../src/examples/curves.ts';
import { SURFACES } from '../src/examples/surfaces.ts';
import { THREEFOLDS } from '../src/examples/threefolds.ts';
import { SINGULARITIES } from '../src/examples/singularities.ts';
import { INTERSECTIONS } from '../src/examples/intersections.ts';
import type { Example } from '../src/examples/types.ts';

import {
  sampleVariety,
  embedPoints,
  embeddingDim,
  sourceVars,
  type SampleOptions,
  type EmbedOptions,
} from '../src/export/pipeline.ts';
import { toCsv } from '../src/export/csv.ts';
import { toNpy } from '../src/export/npy.ts';
import { buildMetadata, toMetadataJson } from '../src/export/metadata.ts';

const ALL: Example[] = [
  ...CURVES,
  ...SURFACES,
  ...THREEFOLDS,
  ...SINGULARITIES,
  ...INTERSECTIONS,
];

const args = process.argv.slice(2);
function flag(name: string): string | undefined {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}
function parseIntFlag(name: string): number | undefined {
  const v = flag(name);
  return v === undefined ? undefined : parseInt(v, 10);
}
function parseFloatFlag(name: string): number | undefined {
  const v = flag(name);
  return v === undefined ? undefined : parseFloat(v);
}

if (args.includes('--list')) {
  let lastKind = '';
  for (const ex of ALL) {
    if (ex.kind !== lastKind) {
      console.log(`\n[${ex.kind}]`);
      lastKind = ex.kind;
    }
    console.log(`  ${ex.id.padEnd(28)}  ${ex.label}`);
  }
  process.exit(0);
}

const id = flag('--variety');
if (!id) {
  console.error('Error: --variety <id> required (or --list to see available IDs).');
  process.exit(1);
}
const ex = ALL.find((e) => e.id === id);
if (!ex) {
  console.error(`Error: no variety with id "${id}". Use --list to see IDs.`);
  process.exit(1);
}

const outPath = flag('--out');
if (!outPath) {
  console.error('Error: --out <path> required.');
  process.exit(1);
}

const sample: SampleOptions = {
  numPoints: parseIntFlag('--points'),
  mode: flag('--mode') as 'link' | 'fiber' | undefined,
  radius: parseFloatFlag('--radius'),
  theta: parseFloatFlag('--theta'),
};

const embed: EmbedOptions = {
  veroneseDegree: parseIntFlag('--veronese'),
  output: (flag('--output') ?? 'projector') as 'projector' | 'real-flat',
};

const format = (flag('--format') ?? 'csv') as 'csv' | 'npy';

console.error(`Variety: [${ex.kind}] ${ex.label}`);
console.error(`Sampling (target: ${sample.numPoints ?? 'default'})...`);
const samples = sampleVariety(ex, sample);
const n = sourceVars(ex);
console.error(`Got ${samples.length} points (source: ${n} vars).`);

const embedDim = embeddingDim(n, embed);
console.error(
  `Embedding: ${embed.veroneseDegree ? `ν${embed.veroneseDegree} → ` : ''}${embed.output ?? 'projector'} → R^${embedDim}`,
);

const rows = embedPoints(samples, embed);
const actualCols = rows.length > 0 ? rows[0].length : embedDim;

const meta = buildMetadata(ex, sample, samples.length, embed, n, actualCols, format);
const metaPath = `${outPath}.meta.json`;

if (format === 'csv') {
  writeFileSync(outPath, toCsv(rows));
} else if (format === 'npy') {
  writeFileSync(outPath, toNpy(rows));
} else {
  console.error(`Error: unknown --format "${format}" (expected csv or npy).`);
  process.exit(1);
}
writeFileSync(metaPath, toMetadataJson(meta));

console.error(`Wrote ${rows.length} × ${actualCols} → ${outPath}`);
console.error(`Wrote metadata → ${metaPath}`);
