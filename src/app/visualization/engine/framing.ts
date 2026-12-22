import type { IsoCameraPreset } from './config/camera-presets';

/** Axis-aligned content bounds on the floor plane plus height (world units). */
export interface ContentBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly height: number;
  /** Lowest point (default 0, the floor); focus boxes of raised nodes start above it. */
  readonly minY?: number;
}

/** Overlay insets in CSS pixels, measured from the stage edges. */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export type Vec3 = readonly [number, number, number];

/** Unit vector from the target towards the camera. */
export function viewDirection(azimuthDeg: number, elevationDeg: number): Vec3 {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
}

/** Camera right and up vectors for a view direction (world up = +Y). */
export function viewBasis(dir: Vec3): { right: Vec3; up: Vec3 } {
  const [dx, , dz] = dir;
  const len = Math.hypot(dx, dz) || 1;
  const right: Vec3 = [dz / len, 0, -dx / len];
  const up: Vec3 = [
    dir[1] * right[2] - dir[2] * right[1],
    dir[2] * right[0] - dir[0] * right[2],
    dir[0] * right[1] - dir[1] * right[0],
  ];
  return { right, up };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export interface OrthoFraming {
  /** Look-at point (world). */
  readonly target: Vec3;
  /** Half the frustum height in world units at zoom 1. */
  readonly halfHeight: number;
}

/**
 * Fits the content box into the usable rectangle (viewport minus overlay insets, minus the preset
 * margin) for an orthographic camera, and shifts the target so the content centre sits at the
 * usable-rectangle centre (THREEJS §3 "Framing"). With `fixedHalfHeight` the scale is given
 * (focus framing at a clamped zoom) and only the target is computed.
 */
export function fitOrthographic(
  bounds: ContentBounds,
  preset: IsoCameraPreset,
  viewport: { width: number; height: number },
  insets: Insets = NO_INSETS,
  fixedHalfHeight?: number,
): OrthoFraming {
  const dir = viewDirection(preset.azimuthDeg, preset.elevationDeg);
  const { right, up } = viewBasis(dir);
  const base: Vec3 = [preset.targetOffset[0], preset.targetY, preset.targetOffset[1]];

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const y of [bounds.minY ?? 0, bounds.height]) {
      for (const z of [bounds.minZ, bounds.maxZ]) {
        const p: Vec3 = [x - base[0], y - base[1], z - base[2]];
        const u = dot(p, right);
        const v = dot(p, up);
        minU = Math.min(minU, u);
        maxU = Math.max(maxU, u);
        minV = Math.min(minV, v);
        maxV = Math.max(maxV, v);
      }
    }
  }

  const width = Math.max(1, viewport.width);
  const height = Math.max(1, viewport.height);
  const usableW = Math.max(1, width - insets.left - insets.right) * (1 - 2 * preset.fitMargin);
  const usableH = Math.max(1, height - insets.top - insets.bottom) * (1 - 2 * preset.fitMargin);
  const contentW = Math.max(1e-3, maxU - minU);
  const contentH = Math.max(1e-3, maxV - minV);
  // World units per CSS pixel needed for each axis; the larger one wins.
  const unitsPerPx = fixedHalfHeight
    ? (2 * fixedHalfHeight) / height
    : Math.max(contentW / usableW, contentH / usableH);
  const halfHeight = (height * unitsPerPx) / 2;

  // Content centre in view space, then offset so it lands on the usable-rectangle centre.
  const cu = (minU + maxU) / 2;
  const cv = (minV + maxV) / 2;
  const shiftU = ((insets.left - insets.right) / 2) * unitsPerPx;
  const shiftV = ((insets.bottom - insets.top) / 2) * unitsPerPx;
  const du = cu - shiftU;
  const dv = cv - shiftV;
  const target: Vec3 = [
    base[0] + right[0] * du + up[0] * dv,
    base[1] + right[1] * du + up[1] * dv,
    base[2] + right[2] * du + up[2] * dv,
  ];
  return { target, halfHeight };
}

/** Projects a world point to CSS pixels for an orthographic framing (tests, label layout). */
export function projectOrtho(
  point: Vec3,
  framing: OrthoFraming,
  preset: IsoCameraPreset,
  viewport: { width: number; height: number },
  zoom = 1,
): { x: number; y: number } {
  const { right, up } = viewBasis(viewDirection(preset.azimuthDeg, preset.elevationDeg));
  const p: Vec3 = [
    point[0] - framing.target[0],
    point[1] - framing.target[1],
    point[2] - framing.target[2],
  ];
  const pxPerUnit = (viewport.height / (2 * framing.halfHeight)) * zoom;
  return {
    x: viewport.width / 2 + dot(p, right) * pxPerUnit,
    y: viewport.height / 2 - dot(p, up) * pxPerUnit,
  };
}

/** Ease-in-out cubic for camera tweens (THREEJS §15). */
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
