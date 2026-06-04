// Browser-side loader for precomputed clouds written by scripts/precompute.ts.
// Fetches data/<id>.meta.json + data/<id>.f32 over HTTP (Vite serves the project
// root in dev). Returns null if the cloud hasn't been precomputed yet, so a
// viewer can fall back gracefully.

import type { CloudManifest } from '../io/cloud';
import { decodeCloud } from '../io/cloud';

export type LoadedCloud = { points: number[][]; meta: CloudManifest };

// Relative ('data', not '/data') so a built demo works dropped into any subfolder
// of a site, not only the root. Resolves against the page URL (next to index.html).
export async function loadCloud(id: string, dataDir = 'data'): Promise<LoadedCloud | null> {
  const metaResp = await fetch(`${dataDir}/${id}.meta.json`);
  if (!metaResp.ok) return null;
  const meta = (await metaResp.json()) as CloudManifest;

  const binResp = await fetch(`${dataDir}/${id}.f32`);
  if (!binResp.ok) return null;
  const buffer = await binResp.arrayBuffer();

  return { points: decodeCloud(buffer, meta.numVars), meta };
}
