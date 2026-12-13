import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('D:/Files/a-bell-beneath-ash/package.json');
const { chromium } = require('playwright');

const rootDir = path.resolve('D:/Files/a-bell-beneath-ash');
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'test-results', 'trailer-raw');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
};

const srv = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    return res.end();
  }
  const file = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end('404');
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

async function captureBeat(browser, beatName, fn) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await page.route('https://sdk.crazygames.com/**', (r) => r.fulfill({ status: 200, body: '' }));

  const cdp = await ctx.newCDPSession(page);
  const beatFrames = [];
  let recording = false;
  let recStart = 0;

  cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
    try {
      await cdp.send('Page.screencastFrameAck', { sessionId });
    } catch {
      // Page closing cleanly
    }
    if (!recording) return;
    const idx = beatFrames.length;
    const tMs = Date.now() - recStart;
    const fname = `${beatName}_${String(idx).padStart(4, '0')}.png`;
    fs.writeFileSync(path.join(outDir, fname), Buffer.from(data, 'base64'));
    beatFrames.push({ file: fname, tMs });
  });

  await page.goto('http://127.0.0.1:4185/');
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });

  await fn(page, {
    startRec: () => {
      recStart = Date.now();
      recording = true;
    },
    stopRec: () => {
      recording = false;
    },
  });

  recording = false;
  await cdp.send('Page.stopScreencast').catch(() => {});
  await ctx.close();
  console.log(`Beat ${beatName}: captured ${beatFrames.length} PNG frames`);
  return beatFrames;
}

srv.listen(4185, '127.0.0.1', async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-webgl'],
  });

  const manifest = [];

  // Beat 1 (~3.4s): First Bell Monument Toll in Rain ("THE LAST TOLL" Shot 2)
  manifest.push(...(await captureBeat(browser, 'b1_toll', async (p, rec) => {
    await p.waitForSelector('[data-testid="cinematic-overlay"]');
    await p.waitForTimeout(5400); // Skip straight into Shot 2 Bell Toll moment
    rec.startRec();
    await p.waitForTimeout(3400);
    rec.stopRec();
  })));

  // Beat 2 (~3.4s): Quiet Quay Drowned Lane Traversal, Parry & 3-Hit Combo + Charged Wave
  manifest.push(...(await captureBeat(browser, 'b2_combat', async (p, rec) => {
    await p.waitForSelector('[data-testid="btn-cinematic-skip"]');
    await p.click('[data-testid="btn-cinematic-skip"]');
    await p.waitForSelector('[data-testid="hud"]');
    await p.evaluate(() => {
      const d = window.__ABBA_DEBUG__;
      d.grantAllAbilities();
      d.warpRoom('quay_02_drowned_lane');
    });
    await p.waitForTimeout(600);
    await p.click('[data-testid="btn-cinematic-skip"]').catch(() => {});
    await p.waitForTimeout(260);
    rec.startRec();
    await p.keyboard.down('KeyD');
    await p.waitForTimeout(750);
    await p.keyboard.press('Space');
    await p.waitForTimeout(300);
    await p.keyboard.press('ShiftLeft');
    await p.waitForTimeout(260);
    await p.keyboard.up('KeyD');
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(220);
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(220);
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(250);
    await p.keyboard.down('KeyK');
    await p.waitForTimeout(540);
    await p.keyboard.up('KeyK');
    await p.waitForTimeout(450);
    rec.stopRec();
  })));

  // Beat 3 (~3.8s): The Drowned Ferryman Boss Reveal & Duel
  manifest.push(...(await captureBeat(browser, 'b3_ferryman', async (p, rec) => {
    await p.waitForSelector('[data-testid="btn-cinematic-skip"]');
    await p.click('[data-testid="btn-cinematic-skip"]');
    await p.evaluate(() => {
      const d = window.__ABBA_DEBUG__;
      d.grantAllAbilities();
      d.warpRoom('quay_08_broken_breakwater');
    });
    await p.waitForSelector('[data-testid="cinematic-overlay"]');
    await p.waitForTimeout(1900); // Wait for boss reveal silhouette & title card
    rec.startRec();
    await p.waitForTimeout(1300);
    await p.click('[data-testid="btn-cinematic-skip"]').catch(() => {});
    await p.waitForTimeout(550);
    await p.keyboard.down('KeyD');
    await p.waitForTimeout(800);
    await p.keyboard.up('KeyD');
    await p.keyboard.press('KeyF');
    await p.waitForTimeout(250);
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(200);
    await p.keyboard.down('KeyK');
    await p.waitForTimeout(540);
    await p.keyboard.up('KeyK');
    await p.waitForTimeout(300);
    rec.stopRec();
  })));

  // Beat 4 (~2.4s): Cinderworks Brass Widow Furnace Action
  manifest.push(...(await captureBeat(browser, 'b4_cinder', async (p, rec) => {
    await p.waitForSelector('[data-testid="btn-cinematic-skip"]');
    await p.click('[data-testid="btn-cinematic-skip"]');
    await p.evaluate(() => {
      const d = window.__ABBA_DEBUG__;
      d.grantAllAbilities();
      d.warpRoom('cinder_08_kiln_heart');
    });
    await p.waitForTimeout(1400);
    await p.click('[data-testid="btn-cinematic-skip"]').catch(() => {});
    await p.waitForTimeout(400);
    rec.startRec();
    await p.keyboard.down('KeyD');
    await p.waitForTimeout(650);
    await p.keyboard.press('ShiftLeft');
    await p.waitForTimeout(260);
    await p.keyboard.up('KeyD');
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(220);
    await p.keyboard.down('KeyK');
    await p.waitForTimeout(520);
    await p.keyboard.up('KeyK');
    await p.waitForTimeout(450);
    rec.stopRec();
  })));

  // Beat 5 (~2.5s): Hollow Belfry Final Spire Confrontation (The Registrar)
  manifest.push(...(await captureBeat(browser, 'b5_belfry', async (p, rec) => {
    await p.waitForSelector('[data-testid="btn-cinematic-skip"]');
    await p.click('[data-testid="btn-cinematic-skip"]');
    await p.evaluate(() => {
      const d = window.__ABBA_DEBUG__;
      d.grantAllAbilities();
      d.warpRoom('belfry_06_registrar_throne');
    });
    await p.waitForSelector('[data-testid="cinematic-overlay"]');
    await p.waitForTimeout(2200);
    rec.startRec();
    await p.waitForTimeout(1100);
    await p.click('[data-testid="btn-cinematic-skip"]').catch(() => {});
    await p.waitForTimeout(600);
    await p.keyboard.down('KeyD');
    await p.waitForTimeout(500);
    await p.keyboard.up('KeyD');
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(300);
    rec.stopRec();
  })));

  fs.writeFileSync(path.join(outDir, 'frames.json'), JSON.stringify(manifest));
  console.log('Total captured frames:', manifest.length);
  await browser.close();
  srv.close();
  process.exit(0);
});
