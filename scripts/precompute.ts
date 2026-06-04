/**
 * Precompute a point cloud for a real system and save it (gitignored) for the
 * cloud viewer to load. Sampling is slow; this does it once, offline.
 *
 * Usage:
 *   npm run precompute -- <id> [options]
 *   npm run precompute -- --list
 *   npm run precompute -- --all [options]
 *
 * Options:
 *   --points <n>   Target point count (default: the system's defaultPoints).
 *   --tol <x>      Acceptance tolerance on |F|^2 (default: 1e-9).
 *   --out <dir>    Output directory (default: data).
 *
 * Writes data/<id>.f32 (raw Float32) and data/<id>.meta.json per system.
 */

import { writeFileSync, mkdirSync } from 'fs';
import { resolve } from 'path';

import { SYSTEMS, getSystem, systemIds } from '../src/systems/index.ts';
import type { RealSystemDef } from '../src/systems/types.ts';
import { sampleRealSystem } from '../src/solvers/realsystem.ts';
import { encodeCloud, type CloudManifest } from '../src/io/cloud.ts';

const args = process.argv.slice(2);
function flag(name: string): string | undefined {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

if (args.includes('--list')) {
  console.log('Available systems:');
  for (const id of systemIds()) {
    const d = SYSTEMS[id];
    console.log(`  ${id.padEnd(20)} ${d.label}  (${d.numVars} vars, ${d.numEqs} eqns)`);
  }
  process.exit(0);
}

const VALUE_FLAGS = new Set(['--points', '--tol', '--out']);
const points = flag('--points') ? parseInt(flag('--points')!, 10) : undefined;
const tol = flag('--tol') ? parseFloat(flag('--tol')!) : 1e-9;
const outDir = resolve(process.cwd(), flag('--out') ?? 'data');

// First token that is neither a flag nor a flag's value is the system id.
let positional: string | undefined;
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) continue;
  if (i > 0 && VALUE_FLAGS.has(args[i - 1])) continue;
  positional = args[i];
  break;
}

let targets: RealSystemDef[];
if (args.includes('--all')) {
  targets = systemIds().map((id) => SYSTEMS[id]);
} else if (positional) {
  const def = getSystem(positional);
  if (!def) {
    console.error(`No system with id "${positional}". Use --list to see ids.`);
    process.exit(1);
  }
  targets = [def];
} else {
  console.error('Usage: npm run precompute -- <id> [--points n] [--tol x] [--out dir]');
  console.error('       npm run precompute -- --list');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

for (const def of targets) {
  const numPoints = points ?? def.defaultPoints;
  console.error(`\n[${def.id}] sampling ${numPoints} points (tol ${tol})...`);
  const t0 = Date.now();
  const pts = sampleRealSystem(
    { numVars: def.numVars, numEqs: def.numEqs, residual: def.residual },
    { numPoints, box: def.box, keep: def.keep, tol, maxAttempts: numPoints * 40 },
  );
  const ms = Date.now() - t0;

  let residualMax = 0;
  for (const x of pts) {
    let r2 = 0;
    for (const f of def.residual(x)) r2 += f * f;
    if (r2 > residualMax) residualMax = r2;
  }

  const meta: CloudManifest = {
    id: def.id,
    count: pts.length,
    numVars: def.numVars,
    varNames: def.varNames,
    sampling: { points: numPoints, tol, box: def.box },
    residualMax,
    createdAt: new Date().toISOString(),
    format: 'f32',
  };

  const binPath = resolve(outDir, `${def.id}.f32`);
  const metaPath = resolve(outDir, `${def.id}.meta.json`);
  writeFileSync(binPath, encodeCloud(pts));
  writeFileSync(metaPath, JSON.stringify(meta, null, 2));

  console.error(
    `[${def.id}] ${pts.length} pts in ${ms}ms · worst |F|²=${residualMax.toExponential(2)}`,
  );
  console.error(`[${def.id}] wrote ${binPath}`);
  console.error(`[${def.id}] wrote ${metaPath}`);
}
