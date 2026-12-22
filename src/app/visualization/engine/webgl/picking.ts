import * as THREE from 'three';

import type { PickResult } from '../scene-controller';

/** Pointer travel (px) above which a press is a drag, not a click. */
const CLICK_SLOP_PX = 5;
/** World depth behind the nearest hit within which a device proxy takes precedence. */
const DEVICE_PRIORITY_DEPTH = 0.8;

/**
 * Proxy picking (THREEJS §14): raycasts only against invisible proxy objects registered by the
 * controller, at most once per animation frame and only while the pointer moves over the canvas.
 */
export class PickingService {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private proxies: THREE.Object3D[] = [];
  private pendingMove: PointerEvent | null = null;
  private frame = 0;
  private down: { x: number; y: number } | null = null;
  private hovered: PickResult | null = null;

  private readonly onMove = (event: PointerEvent) => {
    this.pendingMove = event;
    if (!this.frame) this.frame = requestAnimationFrame(() => this.flushMove());
  };
  private readonly onLeave = () => this.setHovered(null);
  private readonly onDown = (event: PointerEvent) => {
    this.down = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
  };
  private readonly onUp = (event: PointerEvent) => {
    const down = this.down;
    this.down = null;
    if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > CLICK_SLOP_PX) return;
    const hit = this.pickAt(event);
    if (hit) this.handlers.select(hit);
  };

  constructor(
    private readonly element: HTMLElement,
    private readonly getCamera: () => THREE.Camera,
    private readonly handlers: {
      hover: (pick: PickResult | null) => void;
      select: (pick: PickResult) => void;
    },
  ) {
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerleave', this.onLeave);
    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('pointerup', this.onUp);
  }

  /**
   * Proxies carry `userData.pick: PickResult`; instanced proxies carry `userData.picks` indexed by
   * instance. A device just behind the nearest hit wins over the larger area proxy around it.
   */
  setProxies(proxies: THREE.Object3D[]): void {
    this.proxies = proxies;
    this.setHovered(null);
  }

  pickNdc(x: number, y: number): PickResult | null {
    if (!this.proxies.length) return null;
    this.ndc.set(x, y);
    this.raycaster.setFromCamera(this.ndc, this.getCamera());
    const hits = this.raycaster.intersectObjects(this.proxies, false);
    const pickOf = (hit: THREE.Intersection): PickResult | undefined => {
      const picks = hit.object.userData['picks'] as readonly PickResult[] | undefined;
      return picks && hit.instanceId !== undefined
        ? picks[hit.instanceId]
        : (hit.object.userData['pick'] as PickResult | undefined);
    };
    const first = hits[0];
    if (!first) return null;
    const device = hits.find(
      (h) => h.distance - first.distance < DEVICE_PRIORITY_DEPTH && pickOf(h)?.kind === 'device',
    );
    return pickOf(device ?? first) ?? null;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.element.removeEventListener('pointermove', this.onMove);
    this.element.removeEventListener('pointerleave', this.onLeave);
    this.element.removeEventListener('pointerdown', this.onDown);
    this.element.removeEventListener('pointerup', this.onUp);
    this.proxies = [];
  }

  private flushMove(): void {
    this.frame = 0;
    const event = this.pendingMove;
    this.pendingMove = null;
    if (!event || this.down) return;
    this.setHovered(this.pickAt(event));
  }

  private pickAt(event: PointerEvent): PickResult | null {
    const rect = this.element.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return this.pickNdc(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  private setHovered(pick: PickResult | null): void {
    if (pick?.id === this.hovered?.id && pick?.kind === this.hovered?.kind) return;
    this.hovered = pick;
    this.element.style.cursor = pick ? 'pointer' : '';
    this.handlers.hover(pick);
  }
}
