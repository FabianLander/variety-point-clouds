// Ball compactification: maps R^3 into a ball of radius `scale` via v ↦ v · scale / (scale + |v|).

export function compactify(xyz: [number, number, number], scale: number): [number, number, number] {
  const mag = Math.sqrt(xyz[0] * xyz[0] + xyz[1] * xyz[1] + xyz[2] * xyz[2]);
  const k = scale / (scale + mag);
  return [xyz[0] * k, xyz[1] * k, xyz[2] * k];
}
