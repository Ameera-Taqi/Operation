import { DOCUMENT, Directive, ElementRef, Injectable, OnDestroy, inject, input } from '@angular/core';

const SHOW_DELAY_MS = 300;
const GAP_PX = 8;
const EDGE_PX = 8;

/**
 * One tooltip element for the whole application (DESIGN-SYSTEM.md §9): placed above the anchor
 * (below when there is no room), kept inside the viewport, never covering the anchor.
 */
@Injectable({ providedIn: 'root' })
export class TooltipService {
  private readonly document = inject(DOCUMENT);
  private element: HTMLElement | null = null;
  private owner: unknown = null;

  show(owner: unknown, anchor: HTMLElement, text: string): void {
    if (!text) return;
    const tip = this.ensureElement();
    this.owner = owner;
    tip.textContent = text;
    tip.classList.add('is-visible');
    const box = anchor.getBoundingClientRect();
    const view = this.document.documentElement;
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    let top = box.top - height - GAP_PX;
    if (top < EDGE_PX) top = box.bottom + GAP_PX;
    let left = box.left + box.width / 2 - width / 2;
    left = Math.max(EDGE_PX, Math.min(left, view.clientWidth - width - EDGE_PX));
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
  }

  hide(owner?: unknown): void {
    if (owner !== undefined && owner !== this.owner) return;
    this.owner = null;
    this.element?.classList.remove('is-visible');
  }

  private ensureElement(): HTMLElement {
    if (!this.element) {
      this.element = this.document.createElement('div');
      this.element.className = 'omc-tooltip';
      this.element.setAttribute('role', 'tooltip');
      this.element.id = 'omc-tooltip';
      this.document.body.appendChild(this.element);
    }
    return this.element;
  }
}

/** Shows `omcTooltip` text after 300 ms hover or immediately on keyboard focus; Escape hides it. */
@Directive({
  selector: '[omcTooltip]',
  host: {
    '(mouseenter)': 'schedule()',
    '(mouseleave)': 'hide()',
    '(focusin)': 'showNow()',
    '(focusout)': 'hide()',
    '(keydown.escape)': 'hide()',
    '(click)': 'hide()',
  },
})
export class TooltipDirective implements OnDestroy {
  readonly omcTooltip = input<string | null | undefined>('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly tooltips = inject(TooltipService);
  private timer: ReturnType<typeof setTimeout> | null = null;

  protected schedule(): void {
    this.clearTimer();
    this.timer = setTimeout(() => this.showNow(), SHOW_DELAY_MS);
  }

  protected showNow(): void {
    this.clearTimer();
    const text = this.omcTooltip();
    if (text) this.tooltips.show(this, this.host.nativeElement, text);
  }

  protected hide(): void {
    this.clearTimer();
    this.tooltips.hide(this);
  }

  ngOnDestroy(): void {
    this.hide();
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
