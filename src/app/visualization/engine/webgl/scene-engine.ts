import { isDevMode } from '@angular/core';
import * as THREE from 'three';

import { CAMERA_PRESETS, DEFAULT_CAMERA_PRESET } from '../config/camera-presets';
import { LABEL_COMPACT_ZOOM } from '../config/scene-style';
import { NO_INSETS, type ContentBounds, type Insets } from '../framing';
import { loopMode, type LoopMode } from '../motion-policy';
import {
  QualityGovernor,
  qualitySettings,
  type QualityMode,
  type QualityTier,
} from '../quality-governor';
import type {
  CameraCommand,
  EngineState,
  EngineStats,
  SceneEngineApi,
  SceneEngineCallbacks,
} from '../scene-controller';
import { diffSceneInput, type SceneInput } from '../scene-input';
import { AssetLibraryService } from './asset-library';
import { CameraRig } from './camera-rig';
import type { ControllerContext } from './controller-context';
import { SceneEnvironment } from './environment';
import { InfrastructureSceneController } from './infrastructure-scene';
import { LabelLayer } from './label-layer';
import { NetworkSceneController } from './network-scene';
import { PickingService } from './picking';
import { PostFxPipeline } from './post-fx';
import { RendererHost } from './renderer-host';

export interface SceneEngineOptions extends SceneEngineCallbacks {
  /** Document base URL used to resolve `assets/models/library/…`. */
  readonly baseHref: string;
  readonly translate: (key: string) => string;
  readonly direction: 'ltr' | 'rtl';
  readonly reducedMotion: boolean;
  /** Starting tier; the xs layout starts at Low (NETWORK §11). */
  readonly startTier: QualityTier;
}

/** Minimum interval between stats callbacks (ms). */
const STATS_INTERVAL_MS = 500;
/** Frame intervals above this are pauses (tab switch, debugger), not frame cost. */
const MAX_SAMPLE_MS = 250;
/** Layout re-spread runs this long after the last resize. */
const RELAYOUT_DELAY_MS = 250;

/** What the engine needs from either mode's controller. */
type ModeController = (InfrastructureSceneController | NetworkSceneController) & {
  setTier?(tier: QualityTier): void;
};

/**
 * Orchestrates the shared engine services and the active scene controller: one renderer and
 * canvas for the stage lifetime, render loop per `MotionPolicy`, adaptive quality, disposal on
 * mode switch, context-loss recovery and statistics for tests (THREEJS §2, §16).
 */
export class SceneEngine implements SceneEngineApi {
  private readonly host: RendererHost;
  private readonly scene = new THREE.Scene();
  private readonly rig: CameraRig;
  private readonly post: PostFxPipeline;
  private readonly labels: LabelLayer;
  private readonly picking: PickingService;
  private readonly assets: AssetLibraryService;
  private readonly governor: QualityGovernor;
  private environment: SceneEnvironment;
  private controller: ModeController | null = null;
  private insets: Insets = NO_INSETS;
  private relayoutTimer: ReturnType<typeof setTimeout> | undefined;
  private input: SceneInput | null = null;
  private mounting: Promise<void> | null = null;
  private mountToken = 0;

  private state: EngineState = 'loading';
  private reducedMotion: boolean;
  private documentVisible = true;
  private stageVisible = true;
  private loop: LoopMode = 'paused';
  private raf = 0;
  private needsFrame = true;
  private needsDeclutter = false;
  private lastFrame = 0;
  private lastStats = 0;
  private firstFrameMs: number | null = null;
  private frames = 0;
  private contextLosses = 0;
  private destroyed = false;

  private readonly resizeObserver: ResizeObserver;
  private readonly intersectionObserver: IntersectionObserver | null;
  private readonly onVisibility = () => {
    this.documentVisible = this.element.ownerDocument.visibilityState !== 'hidden';
    this.schedule();
  };

  constructor(
    private readonly element: HTMLElement,
    private readonly options: SceneEngineOptions,
  ) {
    this.reducedMotion = options.reducedMotion;
    this.governor = new QualityGovernor(options.startTier);
    this.host = new RendererHost(element, {
      lost: () => this.onContextLost(),
      restored: () => this.onContextRestored(),
    });
    this.environment = new SceneEnvironment(this.host.renderer);
    this.environment.attach(this.scene);

    this.rig = new CameraRig(this.host.canvas, CAMERA_PRESETS[DEFAULT_CAMERA_PRESET], {
      changed: () => this.requestFrame(),
      settled: () => {
        this.labels.setCompact(this.rig.zoom < LABEL_COMPACT_ZOOM);
        this.needsDeclutter = true;
        this.requestFrame();
        this.options.onCameraChange?.(this.rig.zoom);
      },
    });
    this.rig.reducedMotion = this.reducedMotion;
    if (devPerspective()) this.rig.enablePerspective(DEV_PERSPECTIVE_FOV);
    this.post = new PostFxPipeline(this.host.renderer, this.scene, this.rig.camera);
    this.labels = new LabelLayer(element);
    this.labels.setDirection(options.direction);
    this.scene.add(this.labels.root);
    this.picking = new PickingService(this.host.canvas, () => this.rig.view, {
      hover: (pick) => this.options.onHover?.(pick),
      select: (pick) => this.options.onSelect?.(pick),
    });
    this.assets = new AssetLibraryService(options.baseHref);
    this.applyQuality(this.governor.tier);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(element);
    this.intersectionObserver =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries) => {
            this.stageVisible = entries.at(-1)?.isIntersecting ?? true;
            this.schedule();
          })
        : null;
    this.intersectionObserver?.observe(element);
    element.ownerDocument.addEventListener('visibilitychange', this.onVisibility);
    this.onVisibility();
    this.resize();
  }

  setInput(input: SceneInput): void {
    const prev = this.input;
    this.input = input;
    if (this.state === 'context-lost' || this.state === 'error') return;
    const change = diffSceneInput(prev, input);
    if (change.mode || !prev) {
      void this.switchMode(input);
      return;
    }
    if (this.controller && !this.mounting) {
      this.controller.update(input, change);
      // Hover alone never re-places labels (no jumping under the pointer).
      const selection =
        prev.emphasis.selectedId !== input.emphasis.selectedId ||
        prev.emphasis.focus?.alertId !== input.emphasis.focus?.alertId;
      if (change.structure || change.layers || change.status || selection)
        this.needsDeclutter = true;
      this.requestFrame();
    }
  }

  /** Language change: label text and direction only. */
  relabel(direction: 'ltr' | 'rtl'): void {
    this.labels.setDirection(direction);
    this.controller?.relabel();
    this.needsDeclutter = true;
    this.requestFrame();
  }

  setInsets(insets: Insets, withPanel: Insets = insets): void {
    this.insets = insets;
    this.rig.setInsets(insets, withPanel, performance.now());
    this.schedule();
    this.needsDeclutter = true;
    this.requestFrame();
  }

  setQualityMode(mode: QualityMode): void {
    this.governor.setMode(mode);
    this.applyQuality(this.governor.tier);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.rig.reducedMotion = reduced;
    this.schedule();
  }

  setStageVisible(visible: boolean): void {
    this.stageVisible = visible;
    this.schedule();
  }

  command(command: CameraCommand): void {
    if (!this.controller) return;
    this.rig.command(command, performance.now());
    this.schedule();
  }

  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.element;
    if (!w || !h) return;
    const dpr = qualitySettings(this.governor.tier, globalThis.devicePixelRatio || 1).dpr;
    if (this.host.resize(w, h, dpr)) {
      this.post.setSize(w, h);
      this.labels.setSize(w, h);
      this.rig.setViewport(w, h);
      this.needsDeclutter = true;
      clearTimeout(this.relayoutTimer);
      this.relayoutTimer = setTimeout(() => {
        if (this.controller && !this.mounting && this.controller.relayout()) {
          this.needsDeclutter = true;
          this.requestFrame();
        }
      }, RELAYOUT_DELAY_MS);
    }
    this.requestFrame();
  }

  stats(): EngineStats {
    const info = this.host.renderer.info;
    return {
      state: this.state,
      assetsLoaded: this.assets.loaded,
      drawCalls: this.post.sceneCalls,
      shadowDrawCalls: this.post.shadowCalls,
      triangles: this.post.sceneTriangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      particles: this.controller?.particleCount ?? 0,
      dpr: this.host.pixelRatio,
      tier: this.governor.tier,
      p95: Math.round(this.governor.p95 * 10) / 10,
      loop: this.loop,
      firstFrameMs: this.firstFrameMs,
      frames: this.frames,
      contextLosses: this.contextLosses,
    };
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.relayoutTimer);
    this.resizeObserver.disconnect();
    this.intersectionObserver?.disconnect();
    this.element.ownerDocument.removeEventListener('visibilitychange', this.onVisibility);
    this.controller?.unmount();
    this.controller = null;
    this.picking.dispose();
    this.labels.dispose();
    this.rig.dispose();
    this.post.dispose();
    this.environment.dispose();
    this.assets.dispose();
    this.host.dispose();
  }

  // —— Internals ——

  private context(): ControllerContext {
    return {
      scene: this.scene,
      assets: this.assets,
      labels: this.labels,
      translate: this.options.translate,
      setProxies: (proxies) => this.picking.setProxies(proxies),
      setContentBounds: (bounds: ContentBounds) => {
        this.rig.setBounds(bounds);
        this.environment.fitShadow(bounds);
      },
      setAccent: (position) => this.environment.setAccent(position),
      setGrid: (visible) => {
        this.environment.setGrid(visible);
        this.requestFrame();
      },
      setGridSpots: (spots) => this.environment.setGridSpots(spots),
      invalidateShadows: () => this.host.invalidateShadows(),
      usableAspect: () => {
        const { clientWidth: w, clientHeight: h } = this.element;
        return w / Math.max(1, h - this.insets.top - this.insets.bottom);
      },
      focusCamera: (bounds) => {
        this.rig.focus(bounds, performance.now());
        this.schedule();
      },
      ensureVisible: (point) => {
        this.rig.keepVisible(point && new THREE.Vector3(...point), performance.now());
        this.schedule();
      },
      reducedMotion: () => this.reducedMotion,
      tier: () => this.governor.tier,
      pixelRatio: () => this.host.pixelRatio,
    };
  }

  private async switchMode(input: SceneInput): Promise<void> {
    const token = ++this.mountToken;
    this.controller?.unmount();
    this.controller = null;
    this.picking.setProxies([]);
    this.labels.clear();
    this.rig.setPreset(
      CAMERA_PRESETS[input.mode === 'topology' ? 'network' : DEFAULT_CAMERA_PRESET],
    );
    this.setState('loading');
    const controller: ModeController =
      input.mode === 'topology'
        ? new NetworkSceneController(this.context())
        : new InfrastructureSceneController(this.context());
    this.mounting = controller.mount(input);
    try {
      await this.mounting;
    } catch (error) {
      console.error('[scene] mount failed', error);
      controller.unmount();
      if (token === this.mountToken) this.setState('error');
      return;
    } finally {
      if (token === this.mountToken) this.mounting = null;
    }
    if (token !== this.mountToken || this.destroyed) {
      controller.unmount();
      return;
    }
    this.controller = controller;
    // Inputs that arrived while loading.
    if (this.input && this.input !== input)
      controller.update(this.input, diffSceneInput(input, this.input));
    this.host.renderer.compile(this.scene, this.rig.view);
    this.needsDeclutter = true;
    this.setState('ready');
    this.requestFrame();
  }

  private setState(state: EngineState): void {
    if (this.state === state) return;
    this.state = state;
    this.emitStats(true);
  }

  private get active(): boolean {
    return this.state === 'ready' && this.controller !== null;
  }

  private requestFrame(): void {
    this.needsFrame = true;
    this.schedule();
  }

  /** Starts or stops the rAF loop according to the motion policy. */
  private schedule(): void {
    if (this.destroyed) return;
    const previous = this.loop;
    this.loop = loopMode({
      active: this.active,
      documentVisible: this.documentVisible,
      stageVisible: this.stageVisible,
      reducedMotion: this.reducedMotion,
      animating: this.rig.animating,
    });
    const wants = this.loop === 'continuous' || (this.loop === 'on-demand' && this.needsFrame);
    if (wants && !this.raf) {
      this.raf = requestAnimationFrame((t) => this.tick(t));
    } else if (!wants && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.loop === 'paused') this.lastFrame = 0;
    this.emitStats(this.loop !== previous);
  }

  private tick(now: number): void {
    this.raf = 0;
    if (this.destroyed || !this.active) return this.schedule();
    const interval = this.lastFrame ? now - this.lastFrame : 0;
    this.lastFrame = now;

    const moved = this.rig.update(now);
    const animating = this.controller!.frame(interval / 1000, now / 1000);
    if (this.loop === 'continuous' || this.needsFrame || moved || animating) this.render(interval);
    this.needsFrame = false;

    if (this.loop === 'continuous' && interval > 0 && interval < MAX_SAMPLE_MS) {
      const changed = this.governor.sample(interval, now);
      if (changed) this.applyQuality(changed);
    }
    this.schedule();
  }

  private render(interval: number): void {
    const renderer = this.host.renderer;
    renderer.info.reset();
    const camera = this.rig.view;
    this.post.setCamera(camera);
    this.post.render(interval / 1000);
    this.labels.render(this.scene, camera);
    if (this.needsDeclutter) {
      this.needsDeclutter = false;
      this.labels.declutter();
    }
    this.frames++;
    if (this.firstFrameMs === null) {
      this.firstFrameMs = Math.round(performance.now());
      this.emitStats(true);
    }
  }

  private applyQuality(tier: QualityTier): void {
    const settings = qualitySettings(tier, globalThis.devicePixelRatio || 1);
    this.post.setBloomScale(settings.bloomScale);
    this.host.setShadows(settings.shadowMap);
    this.controller?.setTier?.(tier);
    // Toggling shadows changes shader variants.
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
        m.needsUpdate = true;
    });
    this.resize();
  }

  private onContextLost(): void {
    this.contextLosses++;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.controller?.unmount();
    this.controller = null;
    this.mountToken++;
    this.setState('context-lost');
    this.schedule();
  }

  /** Render targets (PMREM, shadow map, composer) lost their contents: rebuild them (VA-3D11). */
  private onContextRestored(): void {
    if (this.destroyed) return;
    this.environment.dispose();
    this.environment = new SceneEnvironment(this.host.renderer);
    this.environment.attach(this.scene);
    const { clientWidth: w, clientHeight: h } = this.element;
    this.post.setSize(w || 1, h || 1);
    this.state = 'loading';
    if (this.input) void this.switchMode(this.input);
  }

  private emitStats(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastStats < STATS_INTERVAL_MS) return;
    this.lastStats = now;
    this.options.onStats?.(this.stats());
  }
}

export function createSceneEngine(element: HTMLElement, options: SceneEngineOptions): SceneEngine {
  return new SceneEngine(element, options);
}

const DEV_PERSPECTIVE_FOV = 30;

/** `localStorage['omc.dev.camera'] = 'persp'` in development builds only (camera evaluation). */
function devPerspective(): boolean {
  if (!isDevMode()) return false;
  try {
    return globalThis.localStorage?.getItem('omc.dev.camera') === 'persp';
  } catch {
    return false;
  }
}
