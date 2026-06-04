// A closure-based real system F: R^n -> R^k whose solution set we sample.
// Unlike the polynomial `Example` union, this carries the residual as a plain
// function, so it can involve sines, cosines, exponentials, etc. One definition
// is shared by the live sampler, the precompute CLI, and the loader/viewer.

export type RealSystemDef = {
  /** Stable id; used as the precomputed-cloud filename (data/<id>.f32). */
  id: string;
  /** Human-readable label for UI. */
  label: string;
  numVars: number;
  numEqs: number;
  /** Variable names, length numVars (used for axis labels and the s=0 slice). */
  varNames: string[];
  /** Residual F(x) in R^numEqs. */
  residual: (x: number[]) => number[];
  /** Per-variable start range for the sampler. */
  box: { lo: number[]; hi: number[] };
  /** Optional extra acceptance test (e.g. inequality region) AND-ed with the residual test. */
  keep?: (x: number[]) => boolean;
  /** Default target point count. */
  defaultPoints: number;
};
