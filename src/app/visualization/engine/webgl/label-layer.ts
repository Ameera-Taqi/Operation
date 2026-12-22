import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

import { declutterLabels, type LabelBox } from '../declutter';

export interface LabelSpec {
  readonly id: string;
  readonly text: string;
  readonly status: string;
  /** World anchor (below the plinth front edge, THREEJS §13). */
  readonly anchor: THREE.Vector3;
  readonly priority: number;
}

/**
 * CSS2D labels (THREEJS §13): real DOM text that follows the active language, `aria-hidden`
 * (the asset rail and area list are the accessible equivalents), decluttered only when asked
 * (camera settle, resize, language change, rebuild) — never on a timer.
 */
export class LabelLayer {
  readonly renderer = new CSS2DRenderer();
  readonly root = new THREE.Group();
  private readonly labels = new Map<
    string,
    { object: CSS2DObject; element: HTMLElement; priority: number }
  >();
  private visible = true;
  private direction: 'ltr' | 'rtl' = 'ltr';

  constructor(host: HTMLElement) {
    const el = this.renderer.domElement;
    el.className = 'omc-scene-labels';
    el.setAttribute('aria-hidden', 'true');
    el.dataset['testid'] = 'scene-labels';
    host.appendChild(el);
    this.root.name = 'labels';
  }

  setSize(width: number, height: number): void {
    this.renderer.setSize(width, height);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.visible = visible;
    this.renderer.domElement.style.display = visible ? '' : 'none';
  }

  /** Replaces all labels (rebuild). */
  setLabels(specs: readonly LabelSpec[]): void {
    this.clear();
    for (const spec of specs) {
      const element = this.renderer.domElement.ownerDocument.createElement('div');
      element.className = 'omc-scene-label';
      element.dataset['id'] = spec.id;
      element.dataset['status'] = spec.status;
      const text = element.ownerDocument.createElement('span');
      text.className = 'omc-scene-label__text';
      text.dir = this.direction;
      text.textContent = spec.text;
      element.appendChild(text);
      const object = new CSS2DObject(element);
      object.position.copy(spec.anchor);
      object.center.set(0.5, 0);
      this.root.add(object);
      this.labels.set(spec.id, { object, element, priority: spec.priority });
    }
  }

  /** Updates text and status in place (language or scenario change). */
  updateLabel(id: string, text: string, status: string): void {
    const label = this.labels.get(id);
    if (!label) return;
    label.element.dataset['status'] = status;
    const span = label.element.firstElementChild as HTMLElement;
    if (span.textContent !== text) span.textContent = text;
  }

  /** Label text follows the active language; anchor positions never mirror (THREEJS §13). */
  setDirection(direction: 'ltr' | 'rtl'): void {
    this.direction = direction;
    for (const { element } of this.labels.values())
      (element.firstElementChild as HTMLElement).dir = direction;
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.visible) this.renderer.render(scene, camera);
  }

  /** Greedy vertical declutter on the current layout (THREEJS §13). */
  declutter(): void {
    if (!this.visible || !this.labels.size) return;
    const boxes: LabelBox[] = [];
    for (const [id, label] of this.labels) {
      label.element.style.setProperty('--omc-label-offset', '0px');
      if (label.element.style.display === 'none') continue;
      const r = label.element.getBoundingClientRect();
      if (!r.width) continue;
      boxes.push({
        id,
        x: r.left,
        y: r.top,
        width: r.width,
        height: r.height,
        priority: label.priority,
      });
    }
    for (const placement of declutterLabels(boxes)) {
      const label = this.labels.get(placement.id)!;
      label.element.style.setProperty('--omc-label-offset', `${placement.offsetY}px`);
      label.element.classList.toggle('omc-scene-label--leader', placement.leader);
    }
  }

  clear(): void {
    for (const { object } of this.labels.values()) {
      object.removeFromParent();
      object.element.remove();
    }
    this.labels.clear();
  }

  dispose(): void {
    this.clear();
    this.renderer.domElement.remove();
  }
}
