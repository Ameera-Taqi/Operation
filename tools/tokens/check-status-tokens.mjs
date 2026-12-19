// DS-12: the SCSS status base colours must equal the domain's KPI_STATUS_COLOR.
// Usage: npm run tokens:check
import { readFileSync } from 'node:fs';

const scss = readFileSync('src/styles/tokens/_primitives.scss', 'utf8');
const domain = readFileSync('src/app/core/domain/kpi-thresholds.ts', 'utf8');

const block = /KPI_STATUS_COLOR[^{]*\{([\s\S]*?)\};/.exec(domain)?.[1];
if (!block) throw new Error('KPI_STATUS_COLOR not found');
const expected = Object.fromEntries(
  [...block.matchAll(/STATUS\.(\w+)\]:\s*'(#[0-9a-f]{6})'/gi)].map(([, key, color]) => [key.toLowerCase(), color]),
);

let failures = 0;
for (const [status, color] of Object.entries(expected)) {
  const actual = new RegExp(`${status}: \\(base: (#[0-9a-f]{6})`).exec(scss)?.[1];
  const ok = actual === color;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${status.padEnd(12)} domain ${color}  scss ${actual ?? '(missing)'}`);
}
if (Object.keys(expected).length !== 4) {
  console.error(`expected 4 statuses, found ${Object.keys(expected).length}`);
  failures++;
}
process.exit(failures ? 1 : 0);
