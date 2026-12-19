import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LanguageService } from './core/i18n';
import { IntegrationHarness } from './integration-harness/integration-harness';

@Component({
  selector: 'omc-root',
  imports: [RouterOutlet, IntegrationHarness],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly i18n = inject(LanguageService);
}
