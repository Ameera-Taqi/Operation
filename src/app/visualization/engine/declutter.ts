/**
 * Label declutter (THREEJS §13): greedy vertical displacement in priority order. Runs on camera
 * change end, resize, language change and rebuild — not on a timer. Pure: works on screen rects.
 */
export interface LabelBox {
  readonly id: string;
  /** Anchor-relative rect in CSS pixels before displacement. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Higher first (focused, selected, critical, …). */
  readonly priority: number;
}

export interface LabelPlacement {
  readonly id: string;
  /** Downward offset in CSS pixels (labels sit below their plinth). */
  readonly offsetY: number;
  /** Displaced beyond `leaderAbovePx`: draw a leader line. */
  readonly leader: boolean;
}

export const DECLUTTER = { gapPx: 4, leaderAbovePx: 12, maxShiftPx: 160, stepPx: 2 } as const;

const overlaps = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.width + gap &&
  b.x < a.x + a.width + gap &&
  a.y < b.y + b.height + gap &&
  b.y < a.y + a.height + gap;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function declutterLabels(boxes: readonly LabelBox[]): LabelPlacement[] {
  const order = [...boxes].sort((a, b) => b.priority - a.priority || a.y - b.y || a.x - b.x);
  const placed: Rect[] = [];
  const result = new Map<string, LabelPlacement>();
  for (const box of order) {
    let offset = 0;
    const rect: Rect = { x: box.x, y: box.y, width: box.width, height: box.height };
    while (offset <= DECLUTTER.maxShiftPx) {
      rect.y = box.y + offset;
      const hit = placed.find((p) => overlaps(rect, p, DECLUTTER.gapPx));
      if (!hit) break;
      offset = hit.y + hit.height + DECLUTTER.gapPx - box.y;
      offset = Math.ceil(offset / DECLUTTER.stepPx) * DECLUTTER.stepPx;
    }
    offset = Math.min(offset, DECLUTTER.maxShiftPx);
    rect.y = box.y + offset;
    placed.push(rect);
    result.set(box.id, { id: box.id, offsetY: offset, leader: offset > DECLUTTER.leaderAbovePx });
  }
  return boxes.map((b) => result.get(b.id)!);
}

/** Number of intersecting pairs (VA-3D6 check). */
export function countOverlaps(rects: readonly Rect[]): number {
  let n = 0;
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) if (overlaps(rects[i]!, rects[j]!, 0)) n++;
  }
  return n;
}
