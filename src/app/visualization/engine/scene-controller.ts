import type { Insets } from './framing';
import type { QualityMode, QualityTier } from './quality-governor';
import type { SceneChange, SceneInput } from './scene-input';

/** Camera commands from the toolbar and keyboard (THREEJS §15). */
export type CameraCommand =
  'zoom-in' | 'zoom-out' | 'reset' | 'pan-left' | 'pan-right' | 'pan-up' | 'pan-down';

/** Result of a pointer pick: the area, monitored device or link under the pointer. */
export interface PickResult {
  readonly kind: 'area' | 'device' | 'link';
  readonly id: string;
}

/**
 * One scene per visualization mode (THREEJS §2). Controllers own their objects and receive the
 * shared engine services; they never read stores. The engine calls `update` with the incremental
 * change set and `frame` once per rendered frame.
 */
export interface SceneController {
  readonly mode: SceneInput['mode'];
  /** Builds objects; resolves when the first frame can be drawn. */
  mount(input: SceneInput): Promise<void>;
  update(input: SceneInput, change: SceneChange): void;
  /** Per-frame animation; `dt` in seconds. Returns true while it needs continuous frames. */
  frame(dt: number, elapsed: number): boolean;
  pick(ndcX: number, ndcY: number): PickResult | null;
  /** Releases every GPU resource it created. */
  unmount(): void;
}

/** Engine statistics exposed to tests and the performance log (VA-3D3, VA-3D4, VA-3D16). */
export interface EngineStats {
  readonly state: EngineState;
  readonly assetsLoaded: number;
  readonly drawCalls: number;
  /** Draw calls of the last on-demand shadow-map update (not part of every frame). */
  readonly shadowDrawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly programs: number;
  /** Traffic pulses currently drawn (THREEJS §11). */
  readonly particles: number;
  readonly dpr: number;
  readonly tier: QualityTier;
  readonly p95: number;
  readonly loop: 'continuous' | 'on-demand' | 'paused';
  readonly firstFrameMs: number | null;
  readonly frames: number;
  readonly contextLosses: number;
}

export type EngineState = 'loading' | 'ready' | 'context-lost' | 'error';

/** Public engine surface used by the viewport component. */
export interface SceneEngineApi {
  setInput(input: SceneInput): void;
  /** Language change: re-applies label text and direction. */
  relabel(direction: 'ltr' | 'rtl'): void;
  /** Default framing insets, and the same plus the open details panel. */
  setInsets(frame: Insets, withPanel?: Insets): void;
  setQualityMode(mode: QualityMode): void;
  setReducedMotion(reduced: boolean): void;
  setStageVisible(visible: boolean): void;
  command(command: CameraCommand): void;
  resize(): void;
  stats(): EngineStats;
  destroy(): void;
}

export interface SceneEngineCallbacks {
  readonly onStats?: (stats: EngineStats) => void;
  readonly onHover?: (pick: PickResult | null) => void;
  readonly onSelect?: (pick: PickResult) => void;
  readonly onCameraChange?: (zoom: number) => void;
}
