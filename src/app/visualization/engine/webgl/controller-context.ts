import type * as THREE from 'three';

import type { ContentBounds, Vec3 } from '../framing';
import type { QualityTier } from '../quality-governor';
import type { AssetLibraryService } from './asset-library';
import type { LabelLayer } from './label-layer';

/** Shared services handed to a scene controller on mount (THREEJS §2). */
export interface ControllerContext {
  readonly scene: THREE.Scene;
  readonly assets: AssetLibraryService;
  readonly labels: LabelLayer;
  readonly translate: (key: string) => string;
  setProxies(proxies: THREE.Object3D[]): void;
  setContentBounds(bounds: ContentBounds): void;
  setAccent(position: { x: number; z: number } | null): void;
  setGrid(visible: boolean): void;
  /** Asset footprints the floor grid is illuminated around (Design 02 local glow). */
  setGridSpots(spots: readonly { x: number; z: number; radius: number }[]): void;
  invalidateShadows(): void;
  /** Width / height of the stage minus top and bottom overlays (layout spread). */
  usableAspect(): number;
  /** Incident-focus framing; `null` returns to the view before focus (THREEJS §14). */
  focusCamera(bounds: ContentBounds | null): void;
  /** Keeps a world point (the selection) inside the usable rectangle; `null` releases it. */
  ensureVisible(point: Vec3 | null): void;
  reducedMotion(): boolean;
  /** Current quality tier and renderer pixel ratio (density of decorative geometry). */
  tier(): QualityTier;
  pixelRatio(): number;
}
