import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

import type { PathKind } from '../../../core/models';
import { LINK, LINK_COLOR, STATUS_COLOR } from '../config/scene-style';
import type { Vec3 } from '../framing';
import type { LinkState } from '../scene-input';
import { DisposalRegistry } from './disposal';

export interface LinkDrawSpec {
  readonly id: string;
  readonly state: LinkState;
  readonly points: readonly Vec3[];
  /** Outside the incident focus. */
  readonly dimmed: boolean;
  /** Brightness factor (connected to the selection); 1 when omitted. */
  readonly boost?: number;
}

/** Widths in world units; the Infrastructure view uses `LINK`. */
export interface LinkStyle {
  readonly coreWidth: number;
  readonly emphasisWidth: number;
  /** 0 disables the halo batch. */
  readonly haloWidth: number;
  readonly haloOpacity: number;
  readonly coreIntensity: number;
  readonly dimFactor: number;
  readonly dash: { readonly size: number; readonly gap: number };
}

/** Reported or incident path overlay. */
export interface PathStyle {
  readonly color: string;
  /** Dashes scroll in the flow direction (active activity only). */
  readonly animated: boolean;
  /** Dash pattern override (world units); the style's dash when omitted. */
  readonly dash?: { readonly size: number; readonly gap: number };
}

/** Reported-path colour (THREEJS §14): failed red, degraded/observed amber. */
export const PATH_COLOR: Readonly<Record<PathKind, string>> = {
  failed: STATUS_COLOR.critical,
  degraded: STATUS_COLOR.warning,
  observed: STATUS_COLOR.warning,
};
const PATH_DASH_SPEED = 0.6;

/**
 * Connection paths (THREEJS §10) as batched constant-width lines (world units): one draw for all
 * cores, one for emphasised (warning/critical) cores, one for halos, one for dashed unavailable
 * links, plus the reported-path overlay during incident focus. The M6.1 spike measured one draw
 * per `Line2`, so links are merged into `LineSegments2` batches with per-vertex HDR colours.
 */
export class LinkLayer {
  readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private path: LineSegments2 | null = null;
  private pathAnimated = false;

  constructor(
    private readonly style: LinkStyle = LINK,
    name = 'links',
  ) {
    this.root.name = name;
  }

  build(
    links: readonly LinkDrawSpec[],
    focusPath: readonly (readonly Vec3[])[],
    path: PathStyle | null,
  ): void {
    this.clear();
    const s = this.style;
    const core = links.filter((l) => l.state !== 'unavailable' && !emphasised(l.state));
    const strong = links.filter((l) => emphasised(l.state));
    const live = links.filter((l) => l.state !== 'unavailable');
    const down = links.filter((l) => l.state === 'unavailable');

    this.batch('link-cores', core, s.coreWidth, s.coreIntensity, 1);
    this.batch('link-cores-emphasis', strong, s.emphasisWidth, s.coreIntensity * 1.2, 1);
    if (s.haloWidth > 0) this.batch('link-halos', live, s.haloWidth, 1, s.haloOpacity, true);
    this.batch('link-unavailable', down, s.coreWidth * 1.2, 0.9, 0.85, false, true);

    if (focusPath.length && path) {
      this.path = this.lines(
        'incident-path',
        focusPath,
        new THREE.Color(path.color).multiplyScalar(2.2),
        s.emphasisWidth * 1.6,
        1,
        false,
        true,
        path.dash,
      );
      this.path.renderOrder = 2;
      this.pathAnimated = path.animated;
    }
  }

  /** Scrolls the path dashes in the flow direction. Returns true while animated. */
  frame(dt: number, reducedMotion: boolean): boolean {
    if (!this.path || !this.pathAnimated || reducedMotion) return false;
    (this.path.material as LineMaterial).dashOffset -= dt * PATH_DASH_SPEED;
    return true;
  }

  dispose(): void {
    this.clear();
    this.root.removeFromParent();
  }

  private batch(
    name: string,
    links: readonly LinkDrawSpec[],
    width: number,
    intensity: number,
    opacity: number,
    additive = false,
    dashed = false,
  ): void {
    if (!links.length) return;
    const colors: THREE.Color[] = links.map((l) =>
      new THREE.Color(LINK_COLOR[l.state]).multiplyScalar(
        intensity * (l.dimmed ? this.style.dimFactor : 1) * (l.boost ?? 1),
      ),
    );
    this.lines(
      name,
      links.map((l) => l.points),
      colors,
      width,
      opacity,
      additive,
      dashed,
    );
  }

  private lines(
    name: string,
    curves: readonly (readonly Vec3[])[],
    color: THREE.Color | readonly THREE.Color[],
    width: number,
    opacity: number,
    additive: boolean,
    dashed: boolean,
    dash: { readonly size: number; readonly gap: number } = this.style.dash,
  ): LineSegments2 {
    const positions: number[] = [];
    const colors: number[] = [];
    curves.forEach((points, li) => {
      const c = Array.isArray(color) ? (color as THREE.Color[])[li]! : (color as THREE.Color);
      for (let i = 0; i < points.length - 1; i++) {
        positions.push(...points[i]!, ...points[i + 1]!);
        colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
    });
    const geometry = this.registry.track(new LineSegmentsGeometry());
    geometry.setPositions(positions);
    geometry.setColors(colors);
    const material = this.registry.trackMaterial(
      new LineMaterial({
        linewidth: width,
        worldUnits: true,
        vertexColors: true,
        transparent: opacity < 1 || additive || dashed,
        opacity,
        depthWrite: !additive && opacity >= 1,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        dashed,
        dashSize: dash.size,
        gapSize: dash.gap,
      }),
    );
    const line = new LineSegments2(geometry, material);
    if (dashed) line.computeLineDistances();
    line.name = name;
    line.frustumCulled = false;
    this.root.add(line);
    return line;
  }

  private clear(): void {
    for (const child of [...this.root.children]) this.root.remove(child);
    this.registry.disposeAll();
    this.path = null;
    this.pathAnimated = false;
  }
}

const emphasised = (state: LinkState) => state === 'warning' || state === 'critical';
