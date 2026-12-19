import { Severity } from './status';

export type AlertId =
  | 'a1'
  | 'a2'
  | 'a3'
  | 'a4'
  | 'scn-db'
  | 'scn-srv'
  | 'scn-net'
  | 'scn-lat'
  | 'scn-app'
  | 'scn-cyber'
  | 'scn-block'
  | 'scn-deg'
  | 'scn-rec';

/** Incident lifecycle. */
export type AlertStatus = 'active' | 'investigating' | 'monitoring' | 'contained' | 'resolved';

/** Detection confidence — distinct from severity; only `confirmed` means confirmed. */
export type DetectionConfidence = 'confirmed' | 'high' | 'medium';

export type AlertCategory =
  'security' | 'network' | 'server' | 'service' | 'database' | 'application' | 'recovery';

/** How the reported path was observed. */
export type PathKind = 'observed' | 'failed' | 'degraded';

/**
 * Evidence row: label key and display value. Values starting with `@min:`, `@sec:` or
 * `@value.` are formatted by the UI.
 */
export type EvidenceEntry = [labelKey: string, value: string];

/** Incident catalogue entry (legacy `ALERT_LIBRARY`). */
export interface AlertDefinition {
  titleKey: string;
  descKey: string;
  severity: Severity;
  status: AlertStatus;
  confidence: DetectionConfidence;
  sourceKey: string;
  minutesAgo: number;
  category: AlertCategory;
  /** Affected areas and devices. */
  assetIds: string[];
  /** Only relationships on which the source observed the condition; never inferred. */
  pathConnIds: string[];
  pathKind?: PathKind;
  impactKey: string;
  evidence: EvidenceEntry[];
  stepKeys: string[];
  /** Entity whose admin tool handles the incident. */
  tool: string;
}

/** Alert as held in raw state. */
export interface RawAlert extends AlertDefinition {
  id: AlertId;
}

/** Alert after monitoring-state derivation. */
export interface Alert extends RawAlert {
  /** Epoch ms: scenario start minus `minutesAgo`. */
  detectedAt: number;
  confirmed: boolean;
}
