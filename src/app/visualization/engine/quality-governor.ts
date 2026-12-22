/**
 * Adaptive quality (NETWORK-VISUALIZATION §11, shared with the Infrastructure view). Monitoring
 * content is identical in every tier; only rendering cost changes. Pure logic: the engine feeds
 * frame times and applies the returned settings.
 */
export type QualityTier = 'high' | 'balanced' | 'low';
export type QualityMode = 'auto' | QualityTier;

export interface QualitySettings {
  readonly tier: QualityTier;
  /** Device-pixel-ratio cap. */
  readonly dpr: number;
  /** Bloom resolution as a fraction of the drawing buffer; 0 = off. */
  readonly bloomScale: number;
  readonly shadowMap: boolean;
}

export const TIER_ORDER: readonly QualityTier[] = ['low', 'balanced', 'high'];

export function qualitySettings(tier: QualityTier, deviceDpr: number): QualitySettings {
  switch (tier) {
    case 'high':
      return { tier, dpr: Math.min(deviceDpr, 2), bloomScale: 0.5, shadowMap: true };
    case 'balanced':
      return { tier, dpr: Math.min(deviceDpr, 1.5), bloomScale: 0.5, shadowMap: true };
    case 'low':
      return { tier, dpr: 1, bloomScale: 0.25, shadowMap: false };
  }
}

export const GOVERNOR = {
  /** Step down when p95 exceeds this for `dropAfterMs`. */
  dropAboveMs: 20,
  dropAfterMs: 2000,
  /** Step up when p95 stays below this for `raiseAfterMs`. */
  raiseBelowMs: 12,
  raiseAfterMs: 10000,
  /** At most one step per interval. */
  minStepIntervalMs: 10000,
  /** Sliding window for the p95. */
  windowMs: 2000,
} as const;

export function percentile(values: readonly number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index]!;
}

export class QualityGovernor {
  private samples: { t: number; ms: number }[] = [];
  private overSince: number | null = null;
  private underSince: number | null = null;
  private lastStep = -Infinity;
  private current: QualityTier;
  private mode: QualityMode = 'auto';

  /** The xs layout starts at Low; otherwise Balanced (§11). */
  constructor(start: QualityTier = 'balanced') {
    this.current = start;
  }

  get tier(): QualityTier {
    return this.mode === 'auto' ? this.current : this.mode;
  }

  get p95(): number {
    return percentile(
      this.samples.map((s) => s.ms),
      95,
    );
  }

  /** Session-only override from the layers menu; never persisted (VA-3D16). */
  setMode(mode: QualityMode): void {
    this.mode = mode;
    this.overSince = this.underSince = null;
  }

  /** Records one frame; returns the new tier when it changed, otherwise `null`. */
  sample(frameMs: number, now: number): QualityTier | null {
    this.samples.push({ t: now, ms: frameMs });
    while (this.samples.length && now - this.samples[0]!.t > GOVERNOR.windowMs)
      this.samples.shift();
    if (this.mode !== 'auto') return null;

    const p95 = this.p95;
    this.overSince = p95 > GOVERNOR.dropAboveMs ? (this.overSince ?? now) : null;
    this.underSince = p95 < GOVERNOR.raiseBelowMs ? (this.underSince ?? now) : null;
    if (now - this.lastStep < GOVERNOR.minStepIntervalMs) return null;

    const index = TIER_ORDER.indexOf(this.current);
    let next = index;
    if (this.overSince !== null && now - this.overSince >= GOVERNOR.dropAfterMs) next = index - 1;
    else if (this.underSince !== null && now - this.underSince >= GOVERNOR.raiseAfterMs)
      next = index + 1;
    if (next === index || next < 0 || next >= TIER_ORDER.length) return null;

    this.current = TIER_ORDER[next]!;
    this.lastStep = now;
    this.overSince = this.underSince = null;
    this.samples = [];
    return this.current;
  }
}
