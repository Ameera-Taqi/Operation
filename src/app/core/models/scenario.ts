export type ScenarioId =
  | 'normal'
  | 'dbOutage'
  | 'serverFailure'
  | 'networkDisconnect'
  | 'highLatency'
  | 'appOutage'
  | 'cyberThreat'
  | 'serviceDegradation'
  | 'threatBlocked'
  | 'recovery';

export interface ScenarioDefinition {
  id: ScenarioId;
  labelKey: string;
}
