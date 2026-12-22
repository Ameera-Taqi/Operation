import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

import { declutterLabels, type LabelBox, type LabelObstacle } from '../declutter';

export interface LabelSpec {
  readonly id: string;
  readonly text: string;
  readonly status: string;
  /** World anchor (below the plinth front edge, THREEJS §13). */
  readonly anchor: THREE.Vector3;
  readonly priority: number;
  /** Style modifier (`omc-scene-label--<variant>`): network hubs, groups, devices, captions. */
  readonly variant?: string;
}

/** Short status tag next to the label text (incident confidence, detection point). */
export interface LabelTag {
  readonly text: string;
  readonly tone: 'critical' | 'warning' | 'neutral' | 'accent';
}

/** Displaced labels keep this distance from the canvas edge. */
const DECLUTTER_EDGE_PX = 6;

/** World-space box of a model labels should not cover; `id` matches its label's owner. */
export interface LabelModelBox {
  readonly id: string;
  readonly box: THREE.Box3;
}

/** Emphasis classes of one label (THREEJS §14). */
export interface LabelState {
  readonly selected: boolean;
  readonly hovered: boolean;
  /** Outside the incident focus. */
  readonly dimmed: boolean;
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
  private camera: THREE.Camera | null = null;
  private obstacles: (() => readonly LabelModelBox[]) | null = null;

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
    this.removeAll();
    for (const spec of specs) this.addLabel(spec);
  }

  /** Adds or replaces one label (temporary device labels in the network view). */
  addLabel(spec: LabelSpec): void {
    this.removeLabel(spec.id);
    const element = this.renderer.domElement.ownerDocument.createElement('div');
    element.className = 'omc-scene-label';
    if (spec.variant) element.classList.add(`omc-scene-label--${spec.variant}`);
    element.dataset['id'] = spec.id;
    element.dataset['status'] = spec.status;
    const doc = element.ownerDocument;
    const pill = doc.createElement('div');
    pill.className = 'omc-scene-label__pill';
    const badge = doc.createElement('span');
    badge.className = 'omc-scene-label__badge';
    const text = doc.createElement('span');
    text.className = 'omc-scene-label__text';
    text.dir = this.direction;
    text.textContent = spec.text;
    pill.append(badge, text);
    element.appendChild(pill);
    const object = new CSS2DObject(element);
    object.position.copy(spec.anchor);
    object.center.set(0.5, 0);
    this.root.add(object);
    this.labels.set(spec.id, { object, element, priority: spec.priority });
  }

  removeLabel(id: string): void {
    const label = this.labels.get(id);
    if (!label) return;
    label.object.removeFromParent();
    label.element.remove();
    this.labels.delete(id);
  }

  has(id: string): boolean {
    return this.labels.has(id);
  }

  /** Status tags after the text; an empty list removes them. */
  setTags(id: string, tags: readonly LabelTag[]): void {
    const label = this.labels.get(id);
    if (!label) return;
    const pill = label.element.querySelector('.omc-scene-label__pill')!;
    for (const old of pill.querySelectorAll('.omc-scene-label__tag')) old.remove();
    for (const tag of tags) {
      const el = label.element.ownerDocument.createElement('span');
      el.className = 'omc-scene-label__tag';
      el.dataset['tone'] = tag.tone;
      el.dir = this.direction;
      el.textContent = tag.text;
      pill.appendChild(el);
    }
  }

  /**
   * Open-incident chip (count, coloured by the highest severity) next to the health badge; it
   * never changes the label status, so a healthy area with an incident device stays healthy.
   */
  setIncident(id: string, count: number, severity: string | null): void {
    const label = this.labels.get(id);
    if (!label) return;
    const pill = label.element.querySelector('.omc-scene-label__pill')!;
    let chip = pill.querySelector<HTMLElement>('.omc-scene-label__incident');
    if (!count || !severity) {
      chip?.remove();
      label.element.classList.remove('has-incident');
      return;
    }
    if (!chip) {
      chip = label.element.ownerDocument.createElement('span');
      chip.className = 'omc-scene-label__incident';
      pill.insertBefore(chip, pill.querySelector('.omc-scene-label__text'));
    }
    chip.dataset['severity'] = severity;
    chip.textContent = String(count);
    label.element.classList.add('has-incident');
  }

  /** Hides one label without removing it (layer visibility). */
  setHidden(id: string, hidden: boolean): void {
    const label = this.labels.get(id);
    if (label) label.object.visible = !hidden;
  }

  /** Updates text and status in place (language or scenario change). */
  updateLabel(id: string, text: string, status: string): void {
    const label = this.labels.get(id);
    if (!label) return;
    label.element.dataset['status'] = status;
    const span = this.textOf(label.element);
    if (span.textContent !== text) span.textContent = text;
  }

  setState(id: string, state: LabelState): void {
    const label = this.labels.get(id);
    if (!label) return;
    const list = label.element.classList;
    list.toggle('is-selected', state.selected);
    list.toggle('is-hovered', state.hovered);
    list.toggle('is-dimmed', state.dimmed);
  }

  /** Below the LOD zoom labels show the status badge only (THREEJS §13). */
  setCompact(compact: boolean): void {
    this.renderer.domElement.classList.toggle('is-compact', compact);
  }

  /** Label text follows the active language; anchor positions never mirror (THREEJS §13). */
  setDirection(direction: 'ltr' | 'rtl'): void {
    this.direction = direction;
    for (const { element } of this.labels.values()) {
      this.textOf(element).dir = direction;
      for (const tag of element.querySelectorAll<HTMLElement>('.omc-scene-label__tag'))
        tag.dir = direction;
    }
  }

  private textOf(element: HTMLElement): HTMLElement {
    return element.querySelector<HTMLElement>('.omc-scene-label__text')!;
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.camera = camera;
    if (this.visible) this.renderer.render(scene, camera);
  }

  /** Models the labels avoid (the scene's areas); `null` disables model avoidance. */
  setObstacles(source: (() => readonly LabelModelBox[]) | null): void {
    this.obstacles = source;
  }

  /**
   * Collision-aware placement on the current layout (THREEJS §13): selected and incident
   * labels first; labels avoid each other and other models, with a leader line when displaced.
   */
  declutter(): void {
    if (!this.visible || !this.labels.size) return;
    const boxes: LabelBox[] = [];
    for (const [id, label] of this.labels) {
      const el = label.element;
      el.style.setProperty('--omc-label-offset', '0px');
      el.style.setProperty('--omc-label-offset-x', '0px');
      if (el.style.display === 'none' || !label.object.visible) continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const list = el.classList;
      boxes.push({
        id,
        x: r.left,
        y: r.top,
        width: r.width,
        height: r.height,
        priority:
          label.priority +
          (list.contains('is-selected') ? 20 : 0) +
          (list.contains('has-incident') ? 3 : 0) -
          (list.contains('is-dimmed') ? 5 : 0),
        owner: id.replace(/^platform:/, ''),
      });
    }
    const r = this.renderer.domElement.getBoundingClientRect();
    const m = DECLUTTER_EDGE_PX;
    const viewport = {
      x: r.left + m,
      y: r.top + m,
      width: r.width - 2 * m,
      height: r.height - 2 * m,
    };
    for (const p of declutterLabels(boxes, this.projectObstacles(), viewport)) {
      const label = this.labels.get(p.id)!;
      const el = label.element;
      el.style.setProperty('--omc-label-offset', `${p.offsetY}px`);
      el.style.setProperty('--omc-label-offset-x', `${p.offsetX}px`);
      el.classList.toggle('omc-scene-label--leader', p.leader);
      if (!p.leader) continue;
      // Leader from the pill edge nearest the anchor (top when below it, bottom when above).
      const h = el.getBoundingClientRect().height;
      const vx = -p.offsetX;
      const vy = p.offsetY >= 0 ? -p.offsetY : -p.offsetY - h;
      el.style.setProperty('--omc-leader-top', p.offsetY >= 0 ? '0%' : '100%');
      el.style.setProperty('--omc-leader-len', `${Math.hypot(vx, vy)}px`);
      el.style.setProperty('--omc-leader-angle', `${Math.atan2(-vx, vy)}rad`);
    }
  }

  private projectObstacles(): LabelObstacle[] {
    if (!this.obstacles || !this.camera) return [];
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return [];
    const v = new THREE.Vector3();
    const out: LabelObstacle[] = [];
    for (const { id, box } of this.obstacles()) {
      let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < 8; i++) {
        v.set(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z,
        ).project(this.camera);
        const x = rect.left + ((v.x + 1) / 2) * rect.width;
        const y = rect.top + ((1 - v.y) / 2) * rect.height;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      out.push({ id, x: minX, y: minY, width: maxX - minX, height: maxY - minY });
    }
    return out;
  }

  /** Removes all labels and the model obstacles (mode switch). */
  clear(): void {
    this.obstacles = null;
    this.removeAll();
  }

  private removeAll(): void {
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
