// DS-18 / THREEJS §5: the app's GLB models must be byte-identical copies of the Blender library
// exports and of the M0 baseline manifest. Read-only; never copies or rewrites files.
// Usage: npm run assets:check
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const APP = 'public/assets/models/library';
const SOURCE = 'blender/library/glb';
const MANIFEST = 'backups/omc-baseline-2026-12-19.files.sha256';
const EXPECTED = [
  'applications',
  'branches',
  'core_systems',
  'corporate_network',
  'data_center',
  'databases',
  'firewall',
  'ids_ips',
  'internet',
  'user_services',
  'vpn',
].map((id) => `${id}_v01.glb`);

const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const baseline = new Map(
  readFileSync(MANIFEST, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [hash, path] = line.split(/ {2}/);
      return [path, hash];
    }),
);

let failures = 0;
const present = readdirSync(APP)
  .filter((f) => f.endsWith('.glb'))
  .sort();
for (const extra of present.filter((f) => !EXPECTED.includes(f))) {
  failures++;
  console.log(`FAIL unexpected model ${extra}`);
}
let bytes = 0;
for (const name of EXPECTED) {
  const app = join(APP, name);
  if (!existsSync(app)) {
    failures++;
    console.log(`FAIL missing ${app}`);
    continue;
  }
  const actual = sha(app);
  const source = sha(join(SOURCE, name));
  const m0 = baseline.get(`prototype/blender/library/glb/${name}`);
  const ok = actual === source && actual === m0;
  if (!ok) failures++;
  bytes += readFileSync(app).length;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(26)} ${actual.slice(0, 12)}  source ${source === actual ? '=' : '≠'}  M0 ${m0 === actual ? '=' : m0 ? '≠' : 'missing'}`,
  );
}
console.log(
  `${EXPECTED.length - failures}/${EXPECTED.length} models verified, ${(bytes / 1e6).toFixed(2)} MB`,
);
process.exit(failures ? 1 : 0);
