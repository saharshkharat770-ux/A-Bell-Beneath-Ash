import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('D:/Files/a-bell-beneath-ash/package.json');
const { chromium } = require('playwright');

const rootDir = path.resolve('D:/Files/a-bell-beneath-ash');
const landSeq = path.join(rootDir, 'test-results', 'trailer-seq-land');
const portSeq = path.join(rootDir, 'test-results', 'trailer-seq-port');
const outDir = path.join(rootDir, 'release', 'store-assets');
fs.mkdirSync(outDir, { recursive: true });

const srv = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/encode.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><html><body style="margin:0;background:#000"><canvas id="c"></canvas></body></html>');
  }
  const dir = urlPath.startsWith('/land/') ? landSeq : portSeq;
  const fname = path.basename(urlPath);
  const fp = path.join(dir, fname);
  if (!fs.existsSync(fp)) {
    res.writeHead(404);
    return res.end('404');
  }
  res.writeHead(200, { 'Content-Type': 'image/jpeg' });
  fs.createReadStream(fp).pipe(res);
});

async function encodeSequence(browser, prefix, files, width, height, bps, outName) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4186/encode.html');

  const base64Mp4 = await page.evaluate(
    async ({ prefix, files, width, height, bps }) => {
      const canvas = document.getElementById('c');
      canvas.width = width;
      canvas.height = height;
      const ctx2d = canvas.getContext('2d');

      // Preload all JPEG images in batches of 40 so frame draw cadence hits crisp 30 FPS
      const imgs = [];
      for (const f of files) {
        const im = new Image();
        im.src = `${prefix}${f}`;
        await new Promise((r, j) => {
          im.onload = r;
          im.onerror = j;
        });
        imgs.push(im);
      }

      const stream = canvas.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.640028')
        ? 'video/mp4;codecs=avc1.640028'
        : 'video/mp4;codecs=avc1.42E01E';
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps });
      const chunks = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise((res) => {
        rec.onstop = res;
      });

      rec.start();
      const frameInterval = 1000 / 30;
      const t0 = performance.now();
      for (let i = 0; i < imgs.length; i++) {
        ctx2d.drawImage(imgs[i], 0, 0, width, height);
        const target = t0 + (i + 1) * frameInterval;
        while (performance.now() < target) {
          await new Promise((r) => setTimeout(r, Math.max(1, target - performance.now())));
        }
      }
      rec.stop();
      await done;

      const blob = new Blob(chunks, { type: 'video/mp4' });
      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    },
    { prefix, files, width, height, bps }
  );

  const outPath = path.join(outDir, outName);
  fs.writeFileSync(outPath, Buffer.from(base64Mp4, 'base64'));
  const szMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log(`Saved ${outName}: ${szMb} MB`);
  await ctx.close();
}

srv.listen(4186, '127.0.0.1', async () => {
  const landFiles = fs.readdirSync(landSeq).filter((f) => f.endsWith('.jpg')).sort();
  const portFiles = fs.readdirSync(portSeq).filter((f) => f.endsWith('.jpg')).sort();

  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  });

  await encodeSequence(browser, '/land/', landFiles, 1920, 1080, 6_500_000, 'preview_landscape_1920x1080.mp4');
  await encodeSequence(browser, '/port/', portFiles, 800, 1200, 4_500_000, 'preview_portrait_800x1200.mp4');

  await browser.close();
  srv.close();
  process.exit(0);
});
