import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { DashboardPageComponent } from './features/dashboard/dashboard-page';

@Component({
  selector: 'omc-root',
  imports: [RouterOutlet, DashboardPageComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
