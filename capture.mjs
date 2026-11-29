// EMBERFALL — capture.mjs. Serves game/ over HTTP, drives headless Chromium
// via playwright-core (same library the Turkey/physics entries used), takes
// the 4 staged screenshots (1280x800 JPEG, each <= 256 KiB) and runs the
// seeded AI-vs-AI record match into record.json.
// Usage: node capture.mjs [--shots] [--record] [--seed N]
import http from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun-spot-the-difference-20261121/dev/node_modules/playwright-core');

const here = dirname(fileURLToPath(import.meta.url));
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

const args = new Set(process.argv.slice(2));
const seedArg = process.argv.find((a) => a.startsWith('--seed'));
const SEED = seedArg ? seedArg.split('=')[1] : '7';

const SHOTS = [
  { name: '01-cover.jpg', shot: 'cover' },
  { name: '02-footsies.jpg', shot: 'footsies' },
  { name: '03-parry.jpg', shot: 'parry' },
  { name: '04-super.jpg', shot: 'super' },
];

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      try {
        const url = decodeURIComponent(req.url.split('?')[0]);
        const p = join(gameDir, url === '/' ? 'index.html' : url);
        if (!p.startsWith(gameDir)) { res.writeHead(403); res.end(); return; }
        const data = await readFile(p);
        res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
        res.end(data);
      } catch { res.writeHead(404); res.end('not found'); }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function main() {
  const { srv, port } = await serve();
  const base = 'file://' + gameDir; // file:// avoids Chrome's local-network-access block on 127.0.0.1
  const errors = [];
  let browser;
  let code = 0;
  try {
    browser = await chromium.launch({
      executablePath: '/opt/meta-chromium/chrome',
      args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader',
        '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests',
        '--hatch-webgl-allowed-domains-file=/tmp/webgl-domains.txt',
        '--hatch-webgl-allowed-domains-sha256=8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6'],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    async function shot(s) {
      await page.goto(base + `/index.html?shot=${s.shot}&seed=${SEED}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction('window.__shotReady === true', null, { timeout: 60000 });
      await page.waitForTimeout(500);
      let quality = 82;
      let size = 0;
      for (const q of [82, 74, 64, 55]) {
        await page.screenshot({ path: join(shotsDir, s.name), type: 'jpeg', quality: q });
        size = (await stat(join(shotsDir, s.name))).size;
        quality = q;
        if (size <= 262144) break;
      }
      console.log('wrote', s.name, size, 'bytes', 'quality', quality, size <= 262144 ? 'OK' : 'OVER 256KiB');
      if (errors.length) { console.log('errors during', s.shot + ':'); errors.splice(0).forEach((e) => console.log('  ', e)); }
      return size;
    }

    if (args.has('--shots')) {
      for (const s of SHOTS) await shot(s);
    }

    if (args.has('--record')) {
      await page.goto(base + `/index.html?record=1&seed=${SEED}`, { waitUntil: 'domcontentloaded' });
      console.log('record match running (seed ' + SEED + ') ...');
      await page.waitForFunction('window.__recordDone === true', null, { timeout: 300000 });
      const rec = await page.evaluate(() => window.__record);
      await writeFile(join(here, 'record.json'), JSON.stringify(rec, null, 2) + '\n');
      console.log('wrote record.json:', rec.winner, 'wins', rec.score, 'in', rec.duration_s + 's,', rec.events.length, 'events');
      if (errors.length) { console.log('errors during record:'); errors.splice(0).forEach((e) => console.log('  ', e)); }
    }
  } catch (err) {
    console.error('CAPTURE FAILED:', err.message);
    code = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    srv.close();
  }
  process.exit(code);
}

main();
