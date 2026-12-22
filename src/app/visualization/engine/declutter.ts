/**
 * Label declutter (THREEJS §13): greedy placement in priority order. Each label tries its anchor
 * position, then above its own model, then beside it, then downward steps; a candidate must clear
 * every placed label and every other model's screen rect. Runs on camera settle, resize, language
 * change and rebuild — not on a timer. Pure: works on screen rects.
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
  /** Obstacle id of the label's own model (never avoided). */
  readonly owner?: string;
}

/** Screen rect of a model the labels should not cover. */
export interface LabelObstacle {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface LabelPlacement {
  readonly id: string;
  readonly offsetX: number;
  readonly offsetY: number;
  /** Displaced beyond `leaderAbovePx`: draw a leader line to the anchor. */
  readonly leader: boolean;
}

export const DECLUTTER = {
  gapPx: 4,
  leaderAbovePx: 12,
  maxShiftPx: 160,
  stepPx: 2,
  /** Model rects are bounding boxes: shrink them so labels may touch silhouettes' corners. */
  obstacleInset: 0.18,
  /** Gap between a label moved above its model and the model top. */
  aboveGapPx: 6,
} as const;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.width + gap &&
  b.x < a.x + a.width + gap &&
  a.y < b.y + b.height + gap &&
  b.y < a.y + a.height + gap;

const overlapArea = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

const inset = (r: LabelObstacle, k: number): Rect => ({
  x: r.x + r.width * k,
  y: r.y + r.height * k,
  width: r.width * (1 - 2 * k),
  height: r.height * (1 - 2 * k),
});

export function declutterLabels(
  boxes: readonly LabelBox[],
  obstacles: readonly LabelObstacle[] = [],
  /** Displaced labels must stay inside this rect (the canvas); the anchor position is exempt. */
  viewport?: Readonly<Rect>,
): LabelPlacement[] {
  const order = [...boxes].sort((a, b) => b.priority - a.priority || a.y - b.y || a.x - b.x);
  const solid = obstacles.map((o) => ({ id: o.id, rect: inset(o, DECLUTTER.obstacleInset) }));
  const placed: Rect[] = [];
  const result = new Map<string, LabelPlacement>();
  for (const box of order) {
    const outside = (r: Rect) =>
      !!viewport &&
      (r.x < viewport.x ||
        r.y < viewport.y ||
        r.x + r.width > viewport.x + viewport.width ||
        r.y + r.height > viewport.y + viewport.height);
    const at = (dx: number, dy: number): Rect => ({
      x: box.x + dx,
      y: box.y + dy,
      width: box.width,
      height: box.height,
    });
    // Labels and the canvas edge are hard limits; covering a model is a cost (least wins).
    let chosen: [number, number] | null = null;
    let best = Infinity;
    for (const [dx, dy] of candidates(box, obstacles)) {
      const r = at(dx, dy);
      if ((dx || dy) && outside(r)) continue;
      if (placed.some((p) => overlaps(r, p, DECLUTTER.gapPx))) continue;
      const cost = solid.reduce(
        (sum, o) => (o.id === box.owner ? sum : sum + overlapArea(r, o.rect)),
        0,
      );
      if (cost < best) {
        best = cost;
        chosen = [dx, dy];
        if (cost === 0) break;
      }
    }
    // No label-free spot: fall back to the downward push that clears the other labels.
    if (!chosen) {
      let offset = 0;
      while (offset <= DECLUTTER.maxShiftPx) {
        const hit = placed.find((p) => overlaps(at(0, offset), p, DECLUTTER.gapPx));
        if (!hit) break;
        offset = hit.y + hit.height + DECLUTTER.gapPx - box.y;
        offset = Math.ceil(offset / DECLUTTER.stepPx) * DECLUTTER.stepPx;
      }
      chosen = [0, Math.min(offset, DECLUTTER.maxShiftPx)];
    }
    const [offsetX, offsetY] = chosen;
    placed.push(at(offsetX, offsetY));
    result.set(box.id, {
      id: box.id,
      offsetX,
      offsetY,
      leader: Math.hypot(offsetX, offsetY) > DECLUTTER.leaderAbovePx,
    });
  }
  return boxes.map((b) => result.get(b.id)!);
}

/** Candidate offsets in preference order. */
function candidates(box: LabelBox, obstacles: readonly LabelObstacle[]): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  const own = box.owner ? obstacles.find((o) => o.id === box.owner) : undefined;
  if (own) {
    const above = own.y - DECLUTTER.aboveGapPx - box.height - box.y;
    if (above < 0) out.push([0, above]);
  }
  const side = box.width / 2 + DECLUTTER.gapPx * 2;
  for (const dy of [0, box.height / 2, -box.height - DECLUTTER.gapPx, box.height + DECLUTTER.gapPx])
    out.push([side, dy], [-side, dy]);
  for (let dy = DECLUTTER.stepPx * 4; dy <= DECLUTTER.maxShiftPx; dy += DECLUTTER.stepPx * 4)
    out.push([0, dy]);
  return out;
}

/** Number of intersecting pairs (VA-3D6 check). */
export function countOverlaps(rects: readonly Rect[]): number {
  let n = 0;
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) if (overlaps(rects[i]!, rects[j]!, 0)) n++;
  }
  return n;
}
