// Three.js boilerplate: renderer, camera, OrbitControls, resize handling, animation loop.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface SceneOptions {
  background?: number;
  cameraPos?: [number, number, number];
  fov?: number;
  near?: number;
  far?: number;
  antialias?: boolean;
}

export class Scene {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;

  private callbacks: Array<(dt: number, t: number) => void> = [];
  private clock = new THREE.Clock();
  private running = false;
  private rafId = 0;

  constructor(opts: SceneOptions = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: opts.antialias ?? true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    document.body.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(opts.background ?? 0x0a0a0a);

    this.camera = new THREE.PerspectiveCamera(
      opts.fov ?? 50,
      window.innerWidth / window.innerHeight,
      opts.near ?? 0.01,
      opts.far ?? 100,
    );
    const pos = opts.cameraPos ?? [3, 2, 4];
    this.camera.position.set(pos[0], pos[1], pos[2]);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  add(obj: THREE.Object3D): void {
    this.scene.add(obj);
  }

  remove(obj: THREE.Object3D): void {
    this.scene.remove(obj);
  }

  addAnimateCallback(cb: (dt: number, t: number) => void): void {
    this.callbacks.push(cb);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    const tick = () => {
      if (!this.running) return;
      const dt = this.clock.getDelta();
      const t = this.clock.getElapsedTime();
      for (const cb of this.callbacks) cb(dt, t);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  dispose(): void {
    this.stop();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
