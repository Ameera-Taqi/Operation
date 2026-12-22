import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from '@playwright/test';

// M6.1 technical spike runner: node docs/migration/m6.1/spike/run.mjs (local Chrome, port 4310).
const ROOT = join(import.meta.dirname, '../../../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = url.startsWith('/three/')
    ? join(ROOT, 'node_modules/three', url.slice(7))
    : url.startsWith('/models/')
      ? join(ROOT, 'public/assets/models/library', url.slice(8))
      : join(import.meta.dirname, url === '/' ? 'index.html' : url);
  let body;
  try {
    body = await readFile(file);
  } catch {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(body);
}).listen(4310);

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto('http://localhost:4310/');
await page.waitForFunction(() => window.__spike, null, { timeout: 180000, polling: 500 });
const result = await page.evaluate(() => window.__spike);
await page.screenshot({ path: join(import.meta.dirname, 'spike-last-frame.png') });
await writeFile(join(import.meta.dirname, '../logs/11-spike.json'), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await browser.close();
server.close();
