import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { SceneLayer, UIStore } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';
import { TooltipDirective } from '../../shared/directives/tooltip';

const LAYERS: readonly SceneLayer[] = ['labels', 'traffic', 'grid', 'platform'];
const CAMERA_TOOLS = [
  { key: 'viz.reset', icon: 'refresh', testId: 'viz-reset' },
  { key: 'viz.zoomIn', icon: 'zoom-in', testId: 'viz-zoom-in' },
  { key: 'viz.zoomOut', icon: 'zoom-out', testId: 'viz-zoom-out' },
] as const;

/**
 * Stage tools. Full screen works now; camera controls stay visible but disabled until the M6
 * scene exists; layer toggles are stored in `UIStore` for M6 to read.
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

  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly layers = LAYERS;
  protected readonly cameraTools = CAMERA_TOOLS;
  protected readonly open = signal<'layers' | 'help' | null>(null);
  protected readonly fullscreen = signal(false);
  protected readonly canFullscreen: boolean;

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly document = inject(DOCUMENT);

  constructor() {
    this.canFullscreen = typeof this.document.documentElement.requestFullscreen === 'function';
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
