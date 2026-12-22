import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { UIStore } from '../../core/state';
import { LegendComponent } from '../../features/dashboard/analytics/legend-card';
import { IconComponent } from '../../shared/components/icon/icon';
import { AssetRailComponent } from './asset-rail';
import { DetailsPanelComponent } from './details-panel';
import { FocusChipComponent } from './focus-chip';
import { ModeSwitcherComponent } from './mode-switcher';
import { ScenarioSelectorComponent } from './scenario-selector';
import { SceneViewportComponent } from './scene-viewport';
import { VizToolbarComponent } from './viz-toolbar';

/**
 * Central visualization container. Holds the overlays (mode switcher, focus chip, rail, tools,
 * scenario, details panel) around the Three.js scene viewport; overlays marked
 * `data-scene-inset` reduce the rectangle the camera frames into.
 * The scene area is not mirrored in RTL (DS-01); only the overlays follow the direction.
 */
@Component({
  selector: 'omc-visualization-stage',
  imports: [
    IconComponent,
    ModeSwitcherComponent,
    VizToolbarComponent,
    AssetRailComponent,
    FocusChipComponent,
    ScenarioSelectorComponent,
    DetailsPanelComponent,
    LegendComponent,
    SceneViewportComponent,
  ],
  templateUrl: './visualization-stage.html',
  styleUrl: './visualization-stage.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisualizationStageComponent {
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
}
