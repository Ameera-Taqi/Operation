import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { MonitoringStore, UIStore } from '../../core/state';
import { ReducedMotion } from '../../shared/charts/reduced-motion';
import type { Insets } from '../engine/framing';
import type { CameraCommand, EngineStats, SceneEngineApi } from '../engine/scene-controller';
import { mapSceneInput } from '../engine/scene-input';

export type ViewportStatus = 'idle' | 'loading' | 'ready' | 'unsupported' | 'error';

/** Below the `sm` breakpoint the engine starts at the Low tier (NETWORK §11). */
const XS_QUERY = '(max-width: 767px)';

/** True when a WebGL 2 context can be created (checked once, before importing the engine). */
export function supportsWebGL(doc: Document): boolean {
  try {
    const canvas = doc.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Hosts the Three.js engine (THREEJS §2). The engine lives in a lazy chunk imported after the
 * first render; without WebGL (or in unit tests) a notice is shown and the chunk is never loaded.
 * Feeds `SceneInput` from the stores, overlay insets from the stage, and exposes engine
 * statistics as data attributes for tests and performance logs.
 */
@Component({
  selector: 'omc-scene-viewport',
  template: `
    <div
      #host
      class="host"
      data-testid="scene-viewport"
      [class.is-active]="active()"
      [attr.data-status]="status()"
      [attr.data-engine-state]="stats()?.state ?? null"
      [attr.data-assets-loaded]="stats()?.assetsLoaded ?? null"
      [attr.data-draw-calls]="stats()?.drawCalls ?? null"
      [attr.data-shadow-draw-calls]="stats()?.shadowDrawCalls ?? null"
      [attr.data-triangles]="stats()?.triangles ?? null"
      [attr.data-geometries]="stats()?.geometries ?? null"
      [attr.data-textures]="stats()?.textures ?? null"
      [attr.data-programs]="stats()?.programs ?? null"
      [attr.data-particles]="stats()?.particles ?? null"
      [attr.data-dpr]="stats()?.dpr ?? null"
      [attr.data-tier]="stats()?.tier ?? null"
      [attr.data-p95]="stats()?.p95 ?? null"
      [attr.data-loop]="stats()?.loop ?? null"
      [attr.data-first-frame]="stats()?.firstFrameMs ?? null"
      [attr.data-frames]="stats()?.frames ?? null"
      [attr.data-context-losses]="stats()?.contextLosses ?? null"
    ></div>
    @if (notice(); as key) {
      <p class="notice" data-testid="scene-notice" [attr.dir]="i18n.direction()">
        {{ i18n.translate(key) }}
      </p>
    }
  `,
  styleUrl: './scene-viewport.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SceneViewportComponent {
  /** Stage element whose `[data-scene-inset]` overlays reduce the usable rectangle. */
  readonly stage = input.required<HTMLElement>();

  protected readonly i18n = inject(LanguageService);
  private readonly ui = inject(UIStore);
  private readonly monitoring = inject(MonitoringStore);
  private readonly reducedMotion = inject(ReducedMotion);
  private readonly document = inject(DOCUMENT);
  private readonly hostRef = viewChild.required<ElementRef<HTMLElement>>('host');

  protected readonly status = signal<ViewportStatus>('idle');
  protected readonly stats = signal<EngineStats | null>(null);
  private readonly engine = signal<SceneEngineApi | null>(null);

  /** The 3D view is drawing (Infrastructure mode, engine ready). */
  readonly active = computed(
    () => this.ui.vizMode() === 'infrastructure' && this.stats()?.state === 'ready',
  );
  /** Message shown instead of the 3D view in Infrastructure mode, if any. */
  readonly notice = computed(() => {
    if (this.ui.vizMode() !== 'infrastructure') return null;
    const state = this.stats()?.state;
    if (this.status() === 'unsupported') return 'viz.webglUnavailable';
    if (this.status() === 'error' || state === 'error') return 'viz.sceneError';
    if (state === 'context-lost') return 'viz.contextLost';
    return null;
  });
  /** Camera commands are available. */
  readonly interactive = this.active;

  private readonly sceneInput = computed(() =>
    mapSceneInput(
      this.monitoring.state(),
      { vizMode: this.ui.vizMode(), hoveredId: this.ui.hoveredId(), layers: this.ui.layers() },
      this.monitoring.focus(),
    ),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    let destroyed = false;
    destroyRef.onDestroy(() => {
      destroyed = true;
      this.engine()?.destroy();
    });

    afterNextRender(() => {
      if (!supportsWebGL(this.document)) {
        this.status.set('unsupported');
        return;
      }
      this.status.set('loading');
      import('../engine/webgl/scene-engine')
        .then(({ createSceneEngine }) => {
          if (destroyed) return;
          const engine = createSceneEngine(this.hostRef().nativeElement, {
            baseHref: this.document.baseURI,
            translate: (key) => this.i18n.translate(key),
            direction: this.i18n.direction(),
            reducedMotion: this.reducedMotion.reduced(),
            startTier: matchMedia(XS_QUERY).matches ? 'low' : 'balanced',
            onStats: (stats) => this.stats.set(stats),
            onHover: (pick) => this.ui.setHovered(pick?.id ?? null),
            onSelect: (pick) => this.ui.openEntity(pick.id),
          });
          this.engine.set(engine);
          this.status.set('ready');
        })
        .catch((error) => {
          console.error('[scene] engine unavailable', error);
          this.status.set('error');
        });
    });

    effect(() => {
      const input = this.sceneInput();
      this.engine()?.setInput(input);
    });
    effect(() => {
      const direction = this.i18n.direction();
      this.i18n.language();
      untracked(this.engine)?.relabel(direction);
    });
    effect(() => {
      const reduced = this.reducedMotion.reduced();
      untracked(this.engine)?.setReducedMotion(reduced);
    });

    afterRenderEffect(() => {
      this.ui.vizMode();
      this.ui.isPanelOpen();
      this.ui.panel();
      this.monitoring.focusAlertId();
      const engine = this.engine();
      if (engine) engine.setInsets(...this.measureInsets());
    });

    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.engine()?.setInsets(...this.measureInsets()));
      observer.observe(this.stage());
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  command(command: CameraCommand): void {
    if (this.interactive()) this.engine()?.command(command);
  }

  /**
   * Overlay rectangles → insets. `top`/`bottom` overlays reduce the top/bottom edge; `side`
   * overlays reduce whichever side they sit on (RTL mirrors the rail and panel). The details
   * `panel` never shrinks the default framing (legacy): it is returned separately, for incident
   * framing and keeping the selection visible.
   */
  private measureInsets(): [frame: Insets, withPanel: Insets] {
    const stage = this.stage().getBoundingClientRect();
    const insets = { top: 0, right: 0, bottom: 0, left: 0 };
    const panels: DOMRect[] = [];
    for (const el of this.stage().querySelectorAll<HTMLElement>('[data-scene-inset]')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      switch (el.dataset['sceneInset']) {
        case 'panel':
          panels.push(r);
          break;
        case 'top':
          insets.top = Math.max(insets.top, r.bottom - stage.top);
          break;
        case 'bottom':
          insets.bottom = Math.max(insets.bottom, stage.bottom - r.top);
          break;
        default:
          if (r.left + r.width / 2 < stage.left + stage.width / 2)
            insets.left = Math.max(insets.left, r.right - stage.left);
          else insets.right = Math.max(insets.right, stage.right - r.left);
      }
    }
    const withPanel = { ...insets };
    for (const r of panels) {
      if (r.left + r.width / 2 < stage.left + stage.width / 2)
        withPanel.left = Math.max(withPanel.left, r.right - stage.left);
      else withPanel.right = Math.max(withPanel.right, stage.right - r.left);
    }
    return [insets, withPanel];
  }
}
