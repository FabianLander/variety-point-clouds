// Thin THREE.Points wrapper exposing position, color, and optional custom buffers for direct writing.

import * as THREE from 'three';

export interface ExtraAttribute {
  name: string;
  itemSize: number;  // 1 for scalars, 3 for vec3, etc.
}

export interface PointBufferOptions {
  capacity: number;
  material?: THREE.Material;
  size?: number;
  opacity?: number;
  /**
   * Per-point custom attributes. Each becomes a vertex attribute on the
   * BufferGeometry (e.g., 'aSize') and a Float32Array exposed via
   * `buffer.getAttribute(name)` for direct writing.
   */
  extraAttributes?: ExtraAttribute[];
}

export class PointBuffer extends THREE.Points {
  positions!: Float32Array;
  colors!: Float32Array;
  capacity!: number;
  private extras: Map<string, Float32Array> = new Map();
  private extraSpecs: ExtraAttribute[];

  constructor(opts: PointBufferOptions) {
    super();
    this.extraSpecs = opts.extraAttributes ?? [];
    this.geometry = this.buildGeometry(opts.capacity);

    this.material = opts.material ?? new THREE.PointsMaterial({
      size: opts.size ?? 0.02,
      sizeAttenuation: true,
      transparent: true,
      opacity: opts.opacity ?? 0.8,
      depthWrite: false,
      vertexColors: true,
    });
  }

  /** Build a fresh BufferGeometry of the given capacity, repopulating positions/colors/extras. */
  private buildGeometry(capacity: number): THREE.BufferGeometry {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.extras.clear();

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    for (const spec of this.extraSpecs) {
      const arr = new Float32Array(capacity * spec.itemSize);
      this.extras.set(spec.name, arr);
      geom.setAttribute(spec.name, new THREE.BufferAttribute(arr, spec.itemSize));
    }
    return geom;
  }

  /** Get a custom per-point attribute buffer by name (e.g. 'aSize'). */
  getAttribute(name: string): Float32Array {
    const arr = this.extras.get(name);
    if (!arr) throw new Error(`PointBuffer: no attribute '${name}'`);
    return arr;
  }

  setVisibleCount(n: number): void {
    this.geometry.setDrawRange(0, n);
  }

  /** Snapshot of the currently visible positions (3 floats per point). */
  visiblePositions(): Float32Array {
    return this.positions.slice(0, this.geometry.drawRange.count * 3);
  }

  markUpdated(): void {
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    for (const spec of this.extraSpecs) {
      (this.geometry.attributes[spec.name] as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  reset(capacity: number): void {
    this.geometry.dispose();
    this.geometry = this.buildGeometry(capacity);
  }

  dispose(): void {
    this.geometry.dispose();
    (this.material as THREE.Material).dispose();
  }
}
