/**
 * Monitoring data provider selection.
 *
 * The UI depends only on this contract:
 *   subscribe(fn(state, reason)) · getState() · getScenarioId()
 *   selectAsset(id) · focusAlert(id) · applyScenario(id) · isSimulated
 *
 * Phase 02 ships the simulated provider only; a future live provider would
 * feed raw facts into deriveMonitoringState() and implement the same methods.
 */

import { SimulationEngine, SCENARIOS } from './simulation-engine.js';

export { SCENARIOS };

export function createMonitoringProvider() {
  return new SimulationEngine();
}
