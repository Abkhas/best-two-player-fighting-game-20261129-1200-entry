// TIDEFALL — capture.mjs. Serves game/ over HTTP, drives headless Chromium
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
const p1Arg = process.argv.find((a) => a.startsWith('--p1'));
const p2Arg = process.argv.find((a) => a.startsWith('--p2'));
const REC_P1 = p1Arg ? p1Arg.split('=')[1] : 'STORM';
const REC_P2 = p2Arg ? p2Arg.split('=')[1] : 'UNDINE';

// v8 "TRAINING": the cover is STORM's STORMBREAK KO (the new fighter IS
// the cover); shot 2 is the select screen (4 cards with the FULL 7-move lists
// + stage pick + on-block + match-up notes); shot 3 is a LIVE training
// session — STORM vs UNDINE on CORAL REEF (the second stage, via
// &stage=reef) — the lab, run live until 2 trials are cleared with P1
// mid-attack: hitbox overlay (red attack box + blue hurtboxes), input
// display, combo-trials checklist, move info with on-block, surge meters,
// damage scaling. The trial checklist + inputs + surge are REAL, from this
// run (see main.js training-shot logic); shot 4 is the WINNER screen — a
// real seeded match (STORM vs UNDINE, &record=1) run live in the page,
// screenshotted at match end with the real match stats on it.
const SHOTS = [
  { name: '01-cover.jpg', shot: 'cover', p1: 'STORM', p2: 'REEF', stage: 'pier' },
  { name: '02-select.jpg', shot: 'select', stage: 'pier' },
  { name: '03-fight.jpg', shot: 'training', p1: 'STORM', p2: 'UNDINE', stage: 'reef', live: true },
  // NEW-RECORD (30 Nov): the winner shot MUST run the same match as the
  // record run (same seed, same pairing from --p1/--p2) so the winner
  // screen reproduces record.json exactly. The old hardcoded STORM vs
  // UNDINE winner shot ran a DIFFERENT match from the record whenever
  // --p1/--p2 differed — the winner screen then showed different numbers
  // from record.json. REC_P1/REC_P2 are read from the args above.
  { name: '04-winner.jpg', shot: 'winner', p1: REC_P1, p2: REC_P2, stage: 'pier', record: true },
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
      const pair = s.p1 ? `&p1=${s.p1}&p2=${s.p2}` : '';
      const stage = s.stage ? `&stage=${s.stage}` : '';
      const rec = s.record ? '&record=1' : '';
      await page.goto(base + `/index.html?shot=${s.shot}&seed=${SEED}${pair}${stage}${rec}`, { waitUntil: 'domcontentloaded' });
      // the winner and training shots run a full seeded match / lab session
      // live — give them the record timeout (300 s), not the staged-shot 60 s
      await page.waitForFunction('window.__shotReady === true', null, { timeout: (s.record || s.live) ? 300000 : 60000 });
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
      await page.goto(base + `/index.html?record=1&seed=${SEED}&p1=${REC_P1}&p2=${REC_P2}`, { waitUntil: 'domcontentloaded' });
      console.log('record match running (seed ' + SEED + ', ' + REC_P1 + ' vs ' + REC_P2 + ') ...');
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
