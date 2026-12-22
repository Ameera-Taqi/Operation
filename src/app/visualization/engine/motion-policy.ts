/**
 * Render-loop policy (THREEJS §16, VA-3D10): paused when the tab is hidden or the stage is
 * off-screen; on demand (one frame per change) with reduced motion and no running tween;
 * continuous otherwise.
 */
export type LoopMode = 'continuous' | 'on-demand' | 'paused';

export interface MotionInputs {
  readonly documentVisible: boolean;
  readonly stageVisible: boolean;
  readonly reducedMotion: boolean;
  /** A camera tween or user drag is in progress. */
  readonly animating: boolean;
  /** A scene is mounted. */
  readonly active: boolean;
}

export function loopMode(input: MotionInputs): LoopMode {
  if (!input.active || !input.documentVisible || !input.stageVisible) return 'paused';
  if (input.reducedMotion && !input.animating) return 'on-demand';
  return 'continuous';
}
