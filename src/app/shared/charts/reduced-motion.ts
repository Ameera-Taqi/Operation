import { DestroyRef, Injectable, inject, signal } from '@angular/core';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Tracks the user's reduced-motion preference. */
@Injectable({ providedIn: 'root' })
export class ReducedMotion {
  private readonly state = signal(false);
  readonly reduced = this.state.asReadonly();

  constructor() {
    const media = typeof matchMedia === 'function' ? matchMedia(QUERY) : null;
    if (!media) return;
    this.state.set(media.matches);
    const listener = (event: MediaQueryListEvent) => this.state.set(event.matches);
    media.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => media.removeEventListener('change', listener));
  }
}
