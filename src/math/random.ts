// Box-Muller standard normal sampler.

export function randn(): number {
  const u = Math.random() || 1e-300;
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
