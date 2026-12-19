import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Flaticon UIcons glyph. Decorative unless `label` is given. Directional icons set `mirrorInRtl`
 * (arrows, chevrons); status, entity and media icons never mirror.
 */
@Component({
  selector: 'omc-icon',
  template: `<i [class]="glyph()" [class.omc-mirror]="mirrorInRtl()" aria-hidden="true"></i>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      flex: none;
    }
    i {
      display: inline-flex;
      line-height: 1;
    }
  `,
  host: {
    '[style.font-size.px]': 'size()',
    '[attr.role]': 'label() ? "img" : null',
    '[attr.aria-label]': 'label()',
    '[attr.aria-hidden]': 'label() ? null : "true"',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly solid = input(false);
  readonly size = input<number | null>(null);
  readonly mirrorInRtl = input(false);
  readonly label = input<string | null>(null);

  protected readonly glyph = computed(() => `fi-${this.solid() ? 'sr' : 'rr'}-${this.name()}`);
}
