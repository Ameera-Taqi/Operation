/**
 * Configurable cinematic isometric camera (DS-13, THREEJS-VISUAL-ARCHITECTURE §3). All framing
 * values live here; controllers and the camera rig read them and contain no camera literals.
 * `design02` is the default; its final values are tuned against Design 02 in M6.2 (VA-3D13).
 */
export interface IsoCameraPreset {
  readonly azimuthDeg: number;
  readonly elevationDeg: number;
  readonly targetY: number;
  readonly targetOffset: readonly [x: number, z: number];
  /** Margin as a fraction of the usable rectangle, per side. */
  readonly fitMargin: number;
  readonly zoomRange: readonly [min: number, max: number];
  readonly orbitAzimuthLimitDeg: number;
  readonly elevationRangeDeg: readonly [min: number, max: number];
}

export type CameraPresetId = 'design02' | 'legacy' | 'network';

export const CAMERA_PRESETS: Readonly<Record<CameraPresetId, IsoCameraPreset>> = {
  design02: {
    azimuthDeg: 0,
    elevationDeg: 42,
    targetY: 0.6,
    targetOffset: [0, 0],
    fitMargin: 0.035,
    zoomRange: [0.8, 2.6],
    orbitAzimuthLimitDeg: 35,
    elevationRangeDeg: [25, 60],
  },
  legacy: {
    azimuthDeg: 14,
    elevationDeg: 40,
    targetY: 0.6,
    targetOffset: [0, 0],
    fitMargin: 0.06,
    zoomRange: [0.8, 2.6],
    orbitAzimuthLimitDeg: 35,
    elevationRangeDeg: [25, 60],
  },
  /**
   * Live Network Topology (Design 03): near-frontal view of the globe above the platform arc.
   * Orthographic like the Infrastructure view so framing, insets and focus behave identically
   * (D-M6.3-01; NETWORK §10 describes a perspective camera).
   */
  network: {
    azimuthDeg: 0,
    elevationDeg: 18,
    targetY: 4,
    targetOffset: [0, 0],
    fitMargin: 0.03,
    zoomRange: [0.8, 2.6],
    orbitAzimuthLimitDeg: 60,
    elevationRangeDeg: [2, 40],
  },
};

export const DEFAULT_CAMERA_PRESET: CameraPresetId = 'design02';

/** Orthographic depth range (THREEJS §3: smaller than legacy 200 for depth precision). */
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 120;
/** Camera distance from the target along the view direction. */
export const CAMERA_DISTANCE = 40;
/** Toolbar zoom step and OrbitControls damping (THREEJS §3). */
export const ZOOM_STEP = 0.2;
export const ORBIT_DAMPING = 0.08;
/** Camera tween durations in ms (motion tokens, DESIGN-SYSTEM §11). */
export const CAMERA_DURATION = { focus: 850, reset: 650, pan: 550 } as const;
