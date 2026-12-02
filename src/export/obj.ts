// Wavefront OBJ serialization for a TriMesh, with a browser-download helper.
// Emits `v` (and `vn` when normals exist) plus 1-based `f` faces.

import type { TriMesh } from '../mesh/types';

export function toObj(mesh: TriMesh, precision = 6): string {
  const { positions, indices, normals } = mesh;
  const nv = positions.length / 3;
  const lines: string[] = [];
  lines.push(`# ${nv} vertices, ${indices.length / 3} faces`);

  for (let i = 0; i < nv; i++) {
    lines.push(`v ${positions[i * 3].toPrecision(precision)} ${positions[i * 3 + 1].toPrecision(precision)} ${positions[i * 3 + 2].toPrecision(precision)}`);
  }

  const hasN = normals && normals.length === positions.length;
  if (hasN) {
    for (let i = 0; i < nv; i++) {
      lines.push(`vn ${normals![i * 3].toPrecision(precision)} ${normals![i * 3 + 1].toPrecision(precision)} ${normals![i * 3 + 2].toPrecision(precision)}`);
    }
  }

  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] + 1, b = indices[t + 1] + 1, c = indices[t + 2] + 1;
    if (hasN) lines.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);
    else lines.push(`f ${a} ${b} ${c}`);
  }

  return lines.join('\n') + '\n';
}

export function downloadObj(mesh: TriMesh, filename: string, precision = 6): void {
  const obj = toObj(mesh, precision);
  const blob = new Blob([obj], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.obj') ? filename : `${filename}.obj`;
  a.click();
  URL.revokeObjectURL(url);
}
