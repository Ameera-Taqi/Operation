import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { getEntity } from '../domain';
import { MonitoringStore } from './monitoring.store';
import {
  INITIAL_UI_STATE,
  SceneLayer,
  UiState,
  VisualizationMode,
  panelAfterChange,
} from './ui-state';

const sameUi = (a: UiState, b: UiState): boolean =>
  a.vizMode === b.vizMode &&
  a.panel === b.panel &&
  a.hoveredId === b.hoveredId &&
  a.layers === b.layers;

/**
 * Presentation and interaction state: visualization mode, details panel and hover. User
 * interactions are the legacy `app.js` handlers; monitoring changes go through `MonitoringStore`.
 */
@Injectable({ providedIn: 'root' })
export class UIStore {
  private readonly monitoring = inject(MonitoringStore);
  private readonly ui = signal<UiState>(INITIAL_UI_STATE, { equal: sameUi });

  readonly state = this.ui.asReadonly();
  readonly vizMode = computed(() => this.ui().vizMode);
  readonly panel = computed(() => this.ui().panel);
  readonly hoveredId = computed(() => this.ui().hoveredId);
  readonly isPanelOpen = computed(() => this.panel() !== null);
  readonly layers = computed(() => this.ui().layers);

  constructor() {
    this.monitoring.changes$
      .pipe(takeUntilDestroyed())
      .subscribe((snapshot) => this.patch({ panel: panelAfterChange(this.panel(), snapshot) }));
  }

  /** Switching the view clears the hover tooltip; selecting the active mode does nothing. */
  setVizMode(vizMode: VisualizationMode): void {
    if (vizMode === this.vizMode()) return;
    this.patch({ vizMode, hoveredId: null });
  }

  setHovered(id: string | null): void {
    this.patch({ hoveredId: id });
  }

  /** Shows or hides an optional scene layer (layers menu). */
  toggleLayer(layer: SceneLayer): void {
    const layers = this.layers();
    this.patch({ layers: Object.freeze({ ...layers, [layer]: !layers[layer] }) });
  }

  /** Selects an asset or device (scene, chips, rail) and shows its details when it exists. */
  openEntity(id: string): void {
    this.monitoring.selectAsset(id);
    if (getEntity(this.monitoring.state(), id)) this.patch({ panel: 'asset' });
  }

  /** Alert list behaviour: focusing the focused alert again leaves focus. */
  toggleAlertFocus(alertId: string): void {
    if (this.monitoring.focusAlertId() === alertId) this.exitFocus();
    else this.focusAlert(alertId);
  }

  focusAlert(alertId: string): void {
    this.patch({ panel: 'incident' });
    this.monitoring.focusAlert(alertId);
  }

  exitFocus(): void {
    this.patch({ panel: null });
    this.monitoring.clearFocus();
  }

  /** Closing an incident panel also leaves focus. */
  closePanel(): void {
    const leaveFocus = this.panel() === 'incident' && this.monitoring.focusAlertId() !== null;
    this.patch({ panel: null });
    if (leaveFocus) this.monitoring.clearFocus();
  }

  /** Escape leaves incident focus. */
  escape(): void {
    if (this.monitoring.focusAlertId() !== null) this.exitFocus();
  }

  applyScenario(scenarioId: string): void {
    this.patch({ panel: null });
    this.monitoring.applyScenario(scenarioId);
  }

  private patch(change: Partial<UiState>): void {
    this.ui.update((state) => ({ ...state, ...change }));
  }
}
