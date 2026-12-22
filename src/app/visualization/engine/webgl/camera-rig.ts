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
import { EMPHASIS } from '../config/scene-style';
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

interface Pose {
  target: THREE.Vector3;
  position: THREE.Vector3;
  zoom: number;
}

interface Tween {
  from: Pose;
  to: Pose;
  start: number;
  duration: number;
}

/**
 * Lowest zoom of the panel safe-area fit: below the user zoom range so the whole scene fits
 * beside the panel at every desktop size (OrbitControls' `minZoom` is lowered while it is open).
 */
const PANEL_FIT_MIN_ZOOM = 0.5;

/** Selected areas closer than this fraction to the usable-rectangle edge are panned into view. */
const VISIBLE_MARGIN = 0.08;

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
  /** `insets` plus the open details panel. */
  private panelInsets: Insets = NO_INSETS;
  private visiblePoint: THREE.Vector3 | null = null;
  private prePanelPose: Pose | null = null;
  /** The current pose is the panel safe-area fit (re-fitted on resize while the panel is open). */
  private panelFitted = false;
  private perspective: THREE.PerspectiveCamera | null = null;
  private viewport = { width: 1, height: 1 };
  private halfHeight = 10;
  private home = { target: new THREE.Vector3(), position: new THREE.Vector3(), zoom: 1 };
  private tween: Tween | null = null;
  private beforeFocus: Pose | null = null;
  private focusBounds: ContentBounds | null = null;
  private interacting = false;
  private readonly onStart = () => {
    this.tween = null;
    this.panelFitted = false;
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

  /**
   * Camera used for rendering, labels and picking: the orthographic camera, or the
   * development-only perspective comparison camera mirroring its pose (same target, orientation
   * and visible height at the target plane).
   */
  get view(): THREE.Camera {
    const p = this.perspective;
    if (!p) return this.camera;
    const target = this.controls.target;
    const dir = this.camera.position.clone().sub(target).normalize();
    const half = this.camera.top / this.camera.zoom;
    const distance = half / Math.tan((p.fov * DEG) / 2);
    p.position.copy(target).addScaledVector(dir, distance);
    p.quaternion.copy(this.camera.quaternion);
    p.aspect = this.viewport.width / this.viewport.height;
    p.near = Math.max(0.1, distance * 0.05);
    p.far = distance * 4;
    p.updateProjectionMatrix();
    p.updateMatrixWorld();
    return p;
  }

  /** Development-only perspective comparison (M6.4A camera evaluation). */
  enablePerspective(fovDeg: number): void {
    this.perspective = new THREE.PerspectiveCamera(fovDeg, 1, 0.1, 1000);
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

  /**
   * Panel safe area: opening the details panel from the default view re-frames the whole scene
   * into the rectangle beside the panel (re-fitted on resize); from a user-adjusted view only the
   * selection is panned into view. Closing the panel restores the previous view.
   */
  setInsets(insets: Insets, withPanel: Insets = insets, now = performance.now()): void {
    const panelWas = this.panelOpen;
    const wasHome = this.isAtHome();
    this.insets = insets;
    this.panelInsets = withPanel;
    this.refit(false);
    if (this.focusBounds) return;
    if (this.panelOpen) {
      this.controls.minZoom = Math.min(this.preset.zoomRange[0], PANEL_FIT_MIN_ZOOM);
      if (!panelWas) this.prePanelPose ??= this.pose();
      if ((!panelWas && wasHome) || this.panelFitted) this.fitPanel(now);
      else if (this.visiblePoint) this.ensureVisible(this.visiblePoint, now, true);
    } else if (panelWas) {
      this.applyLimits();
      this.panelFitted = false;
      const p = this.prePanelPose;
      this.prePanelPose = null;
      if (p) this.animateTo(p.target, p.position, p.zoom, CAMERA_DURATION.pan, now);
    }
  }

  /** Fits the content into the usable rectangle beside the panel (zoom ≤ 1, never closer). */
  private fitPanel(now: number): void {
    if (!this.bounds) return;
    const needed = fitOrthographic(this.bounds, this.preset, this.viewport, this.panelInsets);
    const zoom = THREE.MathUtils.clamp(this.halfHeight / needed.halfHeight, PANEL_FIT_MIN_ZOOM, 1);
    const fit = fitOrthographic(
      this.bounds,
      this.preset,
      this.viewport,
      this.panelInsets,
      this.halfHeight / zoom,
    );
    const target = new THREE.Vector3(...fit.target);
    const dir = new THREE.Vector3(
      ...viewDirection(this.preset.azimuthDeg, this.preset.elevationDeg),
    );
    this.panelFitted = true;
    this.animateTo(
      target,
      target.clone().addScaledVector(dir, CAMERA_DISTANCE),
      zoom,
      CAMERA_DURATION.pan,
      now,
    );
  }

  /** Keeps the selection visible next to the panel; `null` releases it. */
  keepVisible(point: THREE.Vector3 | null, now: number): void {
    this.visiblePoint = point;
    if (point) this.ensureVisible(point, now, true);
  }

  private get panelOpen(): boolean {
    const a = this.insets;
    const b = this.panelInsets;
    return b.left > a.left + 1 || b.right > a.right + 1;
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
      if (t >= 1) {
        this.tween = null;
        this.handlers.settled();
      }
    }
    return this.controls.update();
  }

  command(command: CameraCommand, now: number): void {
    const panStep = this.halfHeight * 0.25;
    this.panelFitted = false;
    switch (command) {
      case 'reset':
        if (this.panelOpen && !this.focusBounds) {
          this.fitPanel(now);
          return;
        }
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

  /**
   * Incident focus (THREEJS §14): frames the focused areas into 72 % of the usable rectangle with
   * the zoom clamped to [1, 1.25] (850 ms); `null` returns to the view before focus (650 ms).
   */
  focus(bounds: ContentBounds | null, now: number): void {
    this.focusBounds = bounds;
    if (!bounds) {
      const previous = this.beforeFocus;
      this.beforeFocus = null;
      if (previous)
        this.animateTo(
          previous.target,
          previous.position,
          previous.zoom,
          CAMERA_DURATION.reset,
          now,
        );
      return;
    }
    if (!this.bounds) return;
    this.beforeFocus ??= this.pose();
    const preset = { ...this.preset, fitMargin: (1 - EMPHASIS.focusFill) / 2 };
    this.prePanelPose = null;
    const needed = fitOrthographic(bounds, preset, this.viewport, this.panelInsets);
    const [min, max] = EMPHASIS.focusZoom;
    const zoom = THREE.MathUtils.clamp(this.halfHeight / needed.halfHeight, min, max);
    const fit = fitOrthographic(
      bounds,
      preset,
      this.viewport,
      this.panelInsets,
      this.halfHeight / zoom,
    );
    const target = new THREE.Vector3(...fit.target);
    const dir = new THREE.Vector3(
      ...viewDirection(this.preset.azimuthDeg, this.preset.elevationDeg),
    );
    this.animateTo(
      target,
      target.clone().addScaledVector(dir, CAMERA_DISTANCE),
      zoom,
      CAMERA_DURATION.focus,
      now,
    );
  }

  /** Pans so a world point lies inside the usable rectangle (selection behind an overlay). */
  ensureVisible(point: THREE.Vector3, now: number, fromPose = false): void {
    if (!this.bounds) return;
    if (this.tween && !fromPose) return;
    const { width, height } = this.viewport;
    // Project from the pose the camera is heading to, so repeated calls do not overshoot.
    const pose = this.pose();
    const camera = this.camera.clone();
    camera.position.copy(pose.position);
    camera.zoom = pose.zoom;
    camera.lookAt(pose.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const ndc = point.clone().project(camera);
    const px = ((ndc.x + 1) / 2) * width;
    const py = ((1 - ndc.y) / 2) * height;
    const i = this.panelInsets;
    const mx = (width - i.left - i.right) * VISIBLE_MARGIN;
    const my = (height - i.top - i.bottom) * VISIBLE_MARGIN;
    const inside =
      px >= i.left + mx &&
      px <= width - i.right - mx &&
      py >= i.top + my &&
      py <= height - i.bottom - my;
    if (inside) return;
    const cx = (i.left + width - i.right) / 2;
    const cy = (i.top + height - i.bottom) / 2;
    const unitsPerPx = (2 * camera.top) / camera.zoom / height;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const delta = right
      .multiplyScalar((px - cx) * unitsPerPx)
      .addScaledVector(up, -(py - cy) * unitsPerPx);
    this.animateTo(
      pose.target.clone().add(delta),
      pose.position.clone().add(delta),
      pose.zoom,
      CAMERA_DURATION.pan,
      now,
    );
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
      this.handlers.settled();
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

  /** Current pose, or the destination of a running tween. */
  private pose(): Pose {
    const t = this.tween;
    return t
      ? { target: t.to.target.clone(), position: t.to.position.clone(), zoom: t.to.zoom }
      : {
          target: this.controls.target.clone(),
          position: this.camera.position.clone(),
          zoom: this.camera.zoom,
        };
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
    if (resetView) {
      this.beforeFocus = this.focusBounds = this.prePanelPose = null;
      this.panelFitted = false;
    }
    if (resetView || atHome) {
      this.tween = null;
      this.controls.target.copy(target);
      this.camera.position.copy(position);
      this.camera.zoom = 1;
    }
    this.camera.updateProjectionMatrix();
    this.controls.update();
    // The details panel usually opens with the focus: re-frame for the new usable rectangle.
    if (!resetView && this.focusBounds) this.focus(this.focusBounds, performance.now());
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
