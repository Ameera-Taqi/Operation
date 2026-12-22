import { build } from 'esbuild';
const out = await build({
  entryPoints: [new URL('../../../../src/app/visualization/engine/declutter.ts', import.meta.url).pathname],
  bundle: true, format: 'esm', write: false, platform: 'node',
});
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const res = {};
for (const n of [11, 40, 100, 300]) {
  const boxes = Array.from({ length: n }, (_, i) => ({ id: 'l' + i, x: (i * 97) % 900, y: ((i * 53) % 500), width: 120, height: 22, priority: i % 4 }));
  for (let w = 0; w < 50; w++) mod.declutterLabels(boxes);
  const runs = 200, t0 = performance.now();
  let placed;
  for (let r = 0; r < runs; r++) placed = mod.declutterLabels(boxes);
  const ms = (performance.now() - t0) / runs;
  const rects = boxes.map((b, i) => ({ ...b, y: b.y + placed[i].offsetY }));
  res[n] = { meanMs: +ms.toFixed(4), overlapsAfter: mod.countOverlaps(rects), overlapsBefore: mod.countOverlaps(boxes), leaders: placed.filter((p) => p.leader).length };
}
console.log(JSON.stringify(res));
