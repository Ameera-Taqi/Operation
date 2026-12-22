import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { SceneLayer, UIStore } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';
import { TooltipDirective } from '../../shared/directives/tooltip';
import type { CameraCommand } from '../engine/scene-controller';
import type { SceneViewportComponent } from './scene-viewport';

const LAYERS: readonly SceneLayer[] = ['labels', 'traffic', 'grid', 'platform'];
const CAMERA_TOOLS = [
  { key: 'viz.reset', icon: 'refresh', testId: 'viz-reset', command: 'reset' },
  { key: 'viz.zoomIn', icon: 'zoom-in', testId: 'viz-zoom-in', command: 'zoom-in' },
  { key: 'viz.zoomOut', icon: 'zoom-out', testId: 'viz-zoom-out', command: 'zoom-out' },
] as const;

/**
 * Stage tools. Camera controls are enabled while the 3D view is drawing and stay visible but
 * disabled otherwise (Live Network Topology until M6.3, no WebGL); layer toggles live in
 * `UIStore`.
 */
@Component({
  selector: 'omc-viz-toolbar',
  imports: [IconComponent, TooltipDirective],
  templateUrl: './viz-toolbar.html',
  styleUrl: './viz-toolbar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:fullscreenchange)': 'syncFullscreen()',
    '(keydown.escape)': 'onEscape($event)',
  },
})
export class VizToolbarComponent {
  /** Element shown full screen. */
  readonly target = input.required<HTMLElement>();
  /** Scene that receives camera commands. */
  readonly viewport = input<SceneViewportComponent | null>(null);

  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly layers = LAYERS;
  protected readonly cameraTools = CAMERA_TOOLS;
  protected readonly open = signal<'layers' | 'help' | null>(null);
  protected readonly fullscreen = signal(false);
  protected readonly canFullscreen: boolean;
  protected readonly cameraEnabled = computed(() => this.viewport()?.interactive() ?? false);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly document = inject(DOCUMENT);

  constructor() {
    this.canFullscreen = typeof this.document.documentElement.requestFullscreen === 'function';
  }

  protected camera(command: CameraCommand): void {
    if (this.cameraEnabled()) this.viewport()?.command(command);
  }

  protected toggle(menu: 'layers' | 'help'): void {
    this.open.update((current) => (current === menu ? null : menu));
  }

  protected toggleFullscreen(): void {
    if (this.document.fullscreenElement) void this.document.exitFullscreen();
    else void this.target().requestFullscreen?.();
  }

  protected syncFullscreen(): void {
    this.fullscreen.set(this.document.fullscreenElement === this.target());
  }

  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(null);
  }

  /** Escape closes an open menu first (and is not treated as "leave incident focus"). */
  protected onEscape(event: Event): void {
    if (!this.open()) return;
    event.stopPropagation();
    this.open.set(null);
  }
}
