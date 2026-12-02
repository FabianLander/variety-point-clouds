// Fill boundary loops ("holes") in a triangle mesh.
//
// A boundary edge is used by a single triangle; these chain into closed loops.
// Where two holes meet at a shared "pinch" vertex the boundary walk is
// non-simple (it revisits a vertex), so we decompose the walk into *simple*
// cycles (splitting at repeated vertices), then close the selected ones by
// adding a center vertex and fanning to it.
//
// Two selection modes:
//   - keepLargest = K : fill every loop except the K largest. The largest loops
//     are the genuine surface boundary (e.g. the link of a fiber); everything
//     else is an interior hole, filled regardless of size. K = 0 -> watertight.
//   - else maxLoopEdges : fill loops with at most that many edges (size cutoff).
//
// Filling can expose new tiny boundary loops, so we iterate a few passes.

import type { TriMesh } from './types';

export interface FillHolesOptions {
  /** Fill loops with at most this many edges (used when keepLargest is undefined). */
  maxLoopEdges?: number;
  /** Keep this many largest loops open; fill all others regardless of size. */
  keepLargest?: number;
  /** Mop-up passes (filling can expose new small loops). Default 3. */
  iterations?: number;
}

export function fillHoles(mesh: TriMesh, opts: FillHolesOptions = {}): TriMesh {
  const iterations = opts.iterations ?? 3;
  let current = mesh;
  for (let i = 0; i < iterations; i++) {
    const { mesh: next, filled } = fillOnce(current, opts);
    current = next;
    if (filled === 0) break;
  }
  return current;
}

function fillOnce(mesh: TriMesh, opts: FillHolesOptions): { mesh: TriMesh; filled: number } {
  const pos = mesh.positions;
  const nrm = mesh.normals;
  const V = pos.length / 3;
  const indices = Array.from(mesh.indices);

  // Directed-edge presence; a boundary edge has no reverse twin.
  const dkey = (a: number, b: number) => a * V + b;
  const dirSet = new Set<number>();
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    dirSet.add(dkey(a, b)); dirSet.add(dkey(b, c)); dirSet.add(dkey(c, a));
  }
  const adj = new Map<number, number[]>();
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    for (const [u, w] of [[a, b], [b, c], [c, a]] as const) {
      if (!dirSet.has(dkey(w, u))) {
        const arr = adj.get(u);
        if (arr) arr.push(w); else adj.set(u, [w]);
      }
    }
  }

  let cycles = decomposeBoundaryCycles(adj);

  // Choose which cycles to fill.
  if (opts.keepLargest !== undefined) {
    cycles.sort((a, b) => b.length - a.length);
    cycles = cycles.slice(opts.keepLargest); // drop the K largest (genuine boundary)
  } else {
    const maxLoopEdges = opts.maxLoopEdges ?? 30;
    cycles = cycles.filter((c) => c.length <= maxLoopEdges);
  }
  if (cycles.length === 0) return { mesh, filled: 0 };

  // Undirected edge incidence, to keep fans manifold.
  const ekey = (u: number, w: number) => (u < w ? u * V + w : w * V + u);
  const edgeCount = new Map<number, number>();
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    edgeCount.set(ekey(a, b), (edgeCount.get(ekey(a, b)) ?? 0) + 1);
    edgeCount.set(ekey(b, c), (edgeCount.get(ekey(b, c)) ?? 0) + 1);
    edgeCount.set(ekey(c, a), (edgeCount.get(ekey(c, a)) ?? 0) + 1);
  }
  const bump = (u: number, w: number) => edgeCount.set(ekey(u, w), (edgeCount.get(ekey(u, w)) ?? 0) + 1);
  const free2 = (u: number, w: number) => (edgeCount.get(ekey(u, w)) ?? 0) < 2;

  const newPos: number[] = [];
  const newNrm: number[] = [];
  let nextV = V;
  let filled = 0;

  for (const loop of cycles) {
    if (loop.length < 3) continue;

    if (loop.length === 3) {
      const [a, b, c] = loop;
      if (free2(a, b) && free2(b, c) && free2(c, a)) {
        bump(a, b); bump(b, c); bump(c, a);
        indices.push(a, c, b); // reverse to close the boundary orientably
        filled++;
      }
      continue;
    }

    // Center vertex: average position (and normal) of the loop.
    let cx = 0, cy = 0, cz = 0, nx = 0, ny = 0, nz = 0;
    for (const g of loop) {
      cx += pos[g * 3]; cy += pos[g * 3 + 1]; cz += pos[g * 3 + 2];
      if (nrm) { nx += nrm[g * 3]; ny += nrm[g * 3 + 1]; nz += nrm[g * 3 + 2]; }
    }
    const inv = 1 / loop.length;
    const center = nextV++;
    newPos.push(cx * inv, cy * inv, cz * inv);
    if (nrm) {
      const nl = Math.hypot(nx, ny, nz) || 1;
      newNrm.push(nx / nl, ny / nl, nz / nl);
    }
    for (let i = 0; i < loop.length; i++) {
      const cur = loop[i], next = loop[(i + 1) % loop.length];
      if (!free2(cur, next)) continue; // guard (shared/already-closed edge)
      bump(cur, next);
      indices.push(center, next, cur);
    }
    filled++;
  }

  if (filled === 0) return { mesh, filled: 0 };

  const positions = new Float32Array(pos.length + newPos.length);
  positions.set(pos); positions.set(newPos, pos.length);
  let normals: Float32Array | undefined;
  if (nrm) {
    normals = new Float32Array(nrm.length + newNrm.length);
    normals.set(nrm); normals.set(newNrm, nrm.length);
  }
  return { mesh: { positions, indices: new Uint32Array(indices), normals }, filled };
}

/**
 * Decompose the directed boundary edges into simple cycles. Consumes `adj`.
 * Uses a stack walk: when the walk revisits a vertex already on the stack, the
 * segment since that vertex is a simple cycle — emit it and pop back.
 */
function decomposeBoundaryCycles(adj: Map<number, number[]>): number[][] {
  const cycles: number[][] = [];
  const take = (u: number): number => {
    const arr = adj.get(u);
    if (!arr || arr.length === 0) return -1;
    return arr.pop()!;
  };

  for (const start of adj.keys()) {
    while ((adj.get(start)?.length ?? 0) > 0) {
      const stack: number[] = [start];
      const at = new Map<number, number>([[start, 0]]);
      let cur = start;
      for (;;) {
        const nxt = take(cur);
        if (nxt === -1) break;
        const j = at.get(nxt);
        if (j !== undefined) {
          const cyc = stack.slice(j);
          if (cyc.length >= 3) cycles.push(cyc);
          for (let t = stack.length - 1; t > j; t--) at.delete(stack[t]);
          stack.length = j + 1;
          cur = nxt;
          if (cur === start && (adj.get(cur)?.length ?? 0) === 0) break;
        } else {
          stack.push(nxt);
          at.set(nxt, stack.length - 1);
          cur = nxt;
        }
      }
    }
  }
  return cycles;
}
