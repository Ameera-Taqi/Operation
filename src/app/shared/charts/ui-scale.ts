import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/**
 * The current `--omc-ui-scale` (typography tokens), so canvas-free chart text follows the same
 * breakpoint scale as the rest of the UI. Re-read after window resizes.
 */
@Injectable({ providedIn: 'root' })
export class UiScale {
  private readonly state = signal(1);
  readonly scale = this.state.asReadonly();

  constructor() {
    if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') return;
    const read = () => {
      const value = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--omc-ui-scale'),
      );
      this.state.set(Number.isFinite(value) && value > 0 ? value : 1);
    };
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('resize', onResize);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frame);
    });
  }
}
