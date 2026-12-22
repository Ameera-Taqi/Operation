import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import {
  CAMERA_DISTANCE,
  CAMERA_DURATION,
  CAMERA_FAR,
  CAMERA_NEAR,
  ORBIT_DAMPING,
  ZOOM_STEP,
  type IsoCameraPreset,
} from '../config/camera-presets';
import {
  NO_INSETS,
  easeInOutCubic,
  fitOrthographic,
  viewDirection,
  type ContentBounds,
  type Insets,
} from '../framing';
import type { CameraCommand } from '../scene-controller';

const DEG = Math.PI / 180;
/** Pan limit: content bounds plus this fraction (THREEJS §3). */
const PAN_SLACK = 0.15;

interface Tween {
  from: { target: THREE.Vector3; position: THREE.Vector3; zoom: number };
  to: { target: THREE.Vector3; position: THREE.Vector3; zoom: number };
  start: number;
  duration: number;
}

/**
 * Orthographic isometric camera (THREEJS §3, §15): preset-driven framing into the usable
 * rectangle, OrbitControls with the preset limits, one tween system cancelled by user input,
 * jump cuts with reduced motion.
 */
export class CameraRig {
  readonly camera: THREE.OrthographicCamera;
  readonly controls: OrbitControls;
  reducedMotion = false;

  private preset: IsoCameraPreset;
  private bounds: ContentBounds | null = null;
  private insets: Insets = NO_INSETS;
  private viewport = { width: 1, height: 1 };
  private halfHeight = 10;
  private home = { target: new THREE.Vector3(), position: new THREE.Vector3(), zoom: 1 };
  private tween: Tween | null = null;
  private interacting = false;
  private readonly onStart = () => {
    this.tween = null;
    this.interacting = true;
  };
  private readonly onEnd = () => {
    this.interacting = false;
    this.handlers.settled();
  };
  private readonly onChange = () => {
    this.clampTarget();
    this.handlers.changed();
  };

  constructor(
    element: HTMLElement,
    preset: IsoCameraPreset,
    private readonly handlers: { changed: () => void; settled: () => void },
  ) {
    this.preset = preset;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, CAMERA_NEAR, CAMERA_FAR);
    this.controls = new OrbitControls(this.camera, element);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = ORBIT_DAMPING;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = false;
    this.controls.addEventListener('start', this.onStart);
    this.controls.addEventListener('end', this.onEnd);
    this.controls.addEventListener('change', this.onChange);
    this.applyLimits();
  }

  /** True while a tween runs or the user drags (continuous frames needed). */
  get animating(): boolean {
    return this.tween !== null || this.interacting;
  }

  get zoom(): number {
    return this.camera.zoom;
  }

  setPreset(preset: IsoCameraPreset): void {
    this.preset = preset;
    this.applyLimits();
    this.refit(true);
  }

  setViewport(width: number, height: number): void {
    this.viewport = { width: Math.max(1, width), height: Math.max(1, height) };
    this.refit(false);
  }

  setInsets(insets: Insets): void {
    this.insets = insets;
    this.refit(false);
  }

  setBounds(bounds: ContentBounds): void {
    this.bounds = bounds;
    this.refit(true);
  }

  /** Advances tween and damping; returns true when the camera moved. */
  update(now: number): boolean {
    if (this.tween) {
      const t = Math.min(1, (now - this.tween.start) / this.tween.duration);
      const k = easeInOutCubic(t);
      const { from, to } = this.tween;
      this.controls.target.lerpVectors(from.target, to.target, k);
      this.camera.position.lerpVectors(from.position, to.position, k);
      this.camera.zoom = from.zoom + (to.zoom - from.zoom) * k;
      this.camera.updateProjectionMatrix();
      if (t >= 1) this.tween = null;
    }
    return this.controls.update();
  }

  command(command: CameraCommand, now: number): void {
    const panStep = this.halfHeight * 0.25;
    switch (command) {
      case 'reset':
        this.animateTo(
          this.home.target,
          this.home.position,
          this.home.zoom,
          CAMERA_DURATION.reset,
          now,
        );
        return;
      case 'zoom-in':
      case 'zoom-out': {
        const [min, max] = this.preset.zoomRange;
        const zoom = THREE.MathUtils.clamp(
          this.camera.zoom + (command === 'zoom-in' ? ZOOM_STEP : -ZOOM_STEP),
          min,
          max,
        );
        this.animateTo(
          this.controls.target,
          this.camera.position,
          zoom,
          CAMERA_DURATION.pan / 2,
          now,
        );
        return;
      }
      default: {
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
        const dir =
          command === 'pan-left'
            ? right.multiplyScalar(-panStep)
            : command === 'pan-right'
              ? right.multiplyScalar(panStep)
              : command === 'pan-up'
                ? up.multiplyScalar(panStep)
                : up.multiplyScalar(-panStep);
        const delta = dir.divideScalar(this.camera.zoom);
        this.animateTo(
          this.controls.target.clone().add(delta),
          this.camera.position.clone().add(delta),
          this.camera.zoom,
          CAMERA_DURATION.pan,
          now,
        );
      }
    }
  }

  dispose(): void {
    this.controls.removeEventListener('start', this.onStart);
    this.controls.removeEventListener('end', this.onEnd);
    this.controls.removeEventListener('change', this.onChange);
    this.controls.dispose();
  }

  private animateTo(
    target: THREE.Vector3,
    position: THREE.Vector3,
    zoom: number,
    duration: number,
    now: number,
  ): void {
    const to = { target: target.clone(), position: position.clone(), zoom };
    if (this.reducedMotion) {
      this.tween = null;
      this.controls.target.copy(to.target);
      this.camera.position.copy(to.position);
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.handlers.changed();
      return;
    }
    this.tween = {
      from: {
        target: this.controls.target.clone(),
        position: this.camera.position.clone(),
        zoom: this.camera.zoom,
      },
      to,
      start: now,
      duration,
    };
    this.handlers.changed();
  }

  private applyLimits(): void {
    const p = this.preset;
    this.controls.minZoom = p.zoomRange[0];
    this.controls.maxZoom = p.zoomRange[1];
    this.controls.minAzimuthAngle = (p.azimuthDeg - p.orbitAzimuthLimitDeg) * DEG;
    this.controls.maxAzimuthAngle = (p.azimuthDeg + p.orbitAzimuthLimitDeg) * DEG;
    this.controls.minPolarAngle = (90 - p.elevationRangeDeg[1]) * DEG;
    this.controls.maxPolarAngle = (90 - p.elevationRangeDeg[0]) * DEG;
  }

  /**
   * Recomputes the fitted frustum. `resetView` also moves the camera home (new content or
   * preset); otherwise only the frustum and home pose follow the new viewport/insets, keeping
   * the user's orbit and zoom.
   */
  private refit(resetView: boolean): void {
    if (!this.bounds) return;
    const fit = fitOrthographic(this.bounds, this.preset, this.viewport, this.insets);
    this.halfHeight = fit.halfHeight;
    const aspect = this.viewport.width / this.viewport.height;
    this.camera.top = fit.halfHeight;
    this.camera.bottom = -fit.halfHeight;
    this.camera.left = -fit.halfHeight * aspect;
    this.camera.right = fit.halfHeight * aspect;

    const dir = viewDirection(this.preset.azimuthDeg, this.preset.elevationDeg);
    const target = new THREE.Vector3(...fit.target);
    const position = target.clone().addScaledVector(new THREE.Vector3(...dir), CAMERA_DISTANCE);
    const atHome = this.isAtHome();
    this.home = { target, position, zoom: 1 };
    if (resetView || atHome) {
      this.tween = null;
      this.controls.target.copy(target);
      this.camera.position.copy(position);
      this.camera.zoom = 1;
    }
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  private isAtHome(): boolean {
    return (
      !this.tween &&
      this.camera.zoom === this.home.zoom &&
      this.controls.target.distanceToSquared(this.home.target) < 1e-4 &&
      this.camera.position.distanceToSquared(this.home.position) < 1e-4
    );
  }

  private clampTarget(): void {
    if (!this.bounds) return;
    const b = this.bounds;
    const sx = (b.maxX - b.minX) * PAN_SLACK;
    const sz = (b.maxZ - b.minZ) * PAN_SLACK;
    const t = this.controls.target;
    const clamped = new THREE.Vector3(
      THREE.MathUtils.clamp(t.x, b.minX - sx, b.maxX + sx),
      THREE.MathUtils.clamp(t.y, 0, b.height),
      THREE.MathUtils.clamp(t.z, b.minZ - sz, b.maxZ + sz),
    );
    if (clamped.equals(t)) return;
    const delta = clamped.sub(t);
    t.add(delta);
    this.camera.position.add(delta);
  }
}
