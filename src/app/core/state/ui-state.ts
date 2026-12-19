import { getEntity, resolveFocus } from '../domain';
import { MonitoringSnapshot } from '../providers';

export type VisualizationMode = 'infrastructure' | 'topology';

/** What the details panel shows; `null` when it is closed. */
export type DetailsPanel = 'incident' | 'asset' | null;

export type SceneLayer = 'labels' | 'traffic' | 'grid' | 'platform';

/** Visibility of optional scene layers (layers menu); presentation only. */
export type SceneLayers = Readonly<Record<SceneLayer, boolean>>;

/** Presentation state only; monitoring facts live in `MonitoringStore`. */
export interface UiState {
  readonly vizMode: VisualizationMode;
  readonly panel: DetailsPanel;
  /** Entity under the pointer (tooltip), `null` when none. */
  readonly hoveredId: string | null;
  readonly layers: SceneLayers;
}

export const INITIAL_UI_STATE: UiState = Object.freeze({
  vizMode: 'infrastructure',
  panel: null,
  hoveredId: null,
  layers: Object.freeze({ labels: true, traffic: true, grid: true, platform: true }),
});

/**
 * Details panel after a provider emission (legacy `renderAll` / `refreshPanel` in `app.js`):
 * - `focus` with a resolvable incident opens the incident panel; leaving focus closes it.
 * - `scenario` keeps a panel only while its incident or entity still exists.
 * - `selection` and `initial` leave the panel unchanged.
 */
export function panelAfterChange(panel: DetailsPanel, snapshot: MonitoringSnapshot): DetailsPanel {
  const { state, reason } = snapshot;
  switch (reason) {
    case 'focus':
      if (state.focusAlertId !== null) return resolveFocus(state) ? 'incident' : panel;
      return panel === 'incident' ? null : panel;
    case 'scenario':
      if (panel === 'incident' && state.focusAlertId) return 'incident';
      if (panel === 'asset' && state.selectedAssetId && getEntity(state, state.selectedAssetId)) {
        return 'asset';
      }
      return null;
    default:
      return panel;
  }
}
