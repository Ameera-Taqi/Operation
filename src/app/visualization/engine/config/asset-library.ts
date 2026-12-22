import type { AssetType } from '../../../core/models';

/**
 * Blender asset library (`blender/library/glb/`, copied unchanged to
 * `public/assets/models/library/`; `npm run assets:check`). One GLB per area type, metric scale,
 * ground-level centred origin, +Z forward, `ANCHOR_*` rim empties. Calibration values come from
 * the legacy `asset-factory.js` / `infrastructure-view.js` and THREEJS-VISUAL-ARCHITECTURE §5;
 * they change only runtime material parameters, never the files.
 */
export const LIBRARY_URL = 'assets/models/library';

export type LibraryId =
  | 'data_center'
  | 'internet'
  | 'firewall'
  | 'ids_ips'
  | 'vpn'
  | 'databases'
  | 'core_systems'
  | 'applications'
  | 'user_services'
  | 'corporate_network'
  | 'branches';

/** Area type → library model. Racks (`server`) have no model; they belong to the Data Center. */
export const LIBRARY_ID: Readonly<Partial<Record<AssetType, LibraryId>>> = {
  datacenter: 'data_center',
  cloud: 'internet',
  firewall: 'firewall',
  security: 'ids_ips',
  vpn: 'vpn',
  database: 'databases',
  system: 'core_systems',
  application: 'applications',
  service: 'user_services',
  network: 'corporate_network',
  branch: 'branches',
};

export const LIBRARY_IDS = Object.values(LIBRARY_ID) as readonly LibraryId[];

export const libraryUrl = (id: LibraryId) => `${LIBRARY_URL}/${id}_v01.glb`;

/** Template scale (legacy calibration) × display scale (apparent size only). */
export const LIBRARY_SCALE: Readonly<Partial<Record<LibraryId, number>>> = { data_center: 1.22 };
export const LIBRARY_DEFAULT_SCALE = 1.04;
export const ASSET_DISPLAY_SCALE = 1.3;

export const modelScale = (id: LibraryId) =>
  (LIBRARY_SCALE[id] ?? LIBRARY_DEFAULT_SCALE) * ASSET_DISPLAY_SCALE;

/**
 * Emissive strength per authored material. Blender strengths are calibrated for Cycles exposure;
 * the realtime values stay above 1.0 only where the surface should bloom (THREEJS §5, §8).
 */
export const MATERIAL_EMISSIVE: Readonly<Record<string, number>> = {
  OMC_PlatformEdge: 1.1,
  OMC_PlatformEdgeSoft: 0.1,
  OMC_AccentSoft: 0.45,
  OMC_CyanEmit: 0.9,
  OMC_BlueEmit: 0.9,
  OMC_RedEmit: 0.9,
  OMC_MortarRed: 0.3,
  OMC_Screen: 0.5,
  OMC_ScreenUI: 0.9,
  OMC_ScreenUI2: 0.9,
  OMC_Window: 0.3,
  OMC_WindowLit: 0.65,
  OMC_CloudGlass: 0.2,
  OMC_CloudCore: 0.7,
};
/** `OMC_LED_*` materials (THREEJS §5: 1.6, legacy 1.1). */
export const LED_EMISSIVE = 1.6;
/** Fallback for unlisted emissive materials: authored strength × factor, capped. */
export const EMISSIVE_FALLBACK = { factor: 0.32, max: 1 } as const;

/** Environment reflection strength by material family (THREEJS §5 table). */
export function envIntensityFor(name: string, metalness: number, transparent: boolean): number {
  if (transparent || name.includes('Glass')) return 1.0;
  if (name.startsWith('OMC_LED_') || name.includes('Emit') || name.includes('Screen')) return 0.3;
  if (name.includes('Steel')) return 1.1;
  return metalness >= 0.5 ? 0.95 : 0.45;
}

export function emissiveFor(name: string, authored: number): number {
  if (name.startsWith('OMC_LED_')) return LED_EMISSIVE;
  return (
    MATERIAL_EMISSIVE[name] ?? Math.min(EMISSIVE_FALLBACK.max, authored * EMISSIVE_FALLBACK.factor)
  );
}
