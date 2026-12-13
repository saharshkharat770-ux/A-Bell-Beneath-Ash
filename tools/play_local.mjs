import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

function parseArgs(argv) {
  let port = 4173;
  let openBrowser = true;
  let forceBuild = false;
  let browser = 'default';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--no-open') {
      openBrowser = false;
    } else if (arg === '--build' || arg === '--rebuild') {
      forceBuild = true;
    } else if (arg === '--port' && argv[i + 1]) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
      i += 1;
    } else if (arg === '--browser' && argv[i + 1]) {
      browser = argv[i + 1].toLowerCase();
      i += 1;
    }
  }
  return { port, openBrowser, forceBuild, browser };
}

function ensureBuiltDist(forceBuild) {
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (!forceBuild && fs.existsSync(indexHtml)) {
    return;
  }
  console.log(forceBuild ? '[launcher] Rebuilding production bundle...' : '[launcher] dist/ not found; building game first...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const res = spawnSync(npmCmd, ['run', 'build'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0 || !fs.existsSync(indexHtml)) {
    throw new Error('Production build failed; cannot launch local server.');
  }
}

function createStaticServer() {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/' || relPath === '') {
      relPath = '/index.html';
    }

    const safeRel = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(DIST_DIR, safeRel);
    if (!filePath.startsWith(DIST_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      const asIndex = path.join(filePath, 'index.html');
      if (fs.existsSync(asIndex)) {
        filePath = asIndex;
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Not found: ${safeRel}`);
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function listenWithFallback(server, preferredPort) {
  return new Promise((resolve, reject) => {
    const maxPort = preferredPort + 15;
    let current = preferredPort;

    const tryListen = () => {
      const onError = (err) => {
        if (err && err.code === 'EADDRINUSE') {
          current = current < maxPort ? current + 1 : 0;
          server.removeListener('listening', onListening);
          server.listen(current, '127.0.0.1');
        } else {
          reject(err);
        }
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : current;
        resolve(boundPort);
      };

      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(current, '127.0.0.1');
    };

    tryListen();
  });
}

function launchBrowser(url, browser) {
  try {
    if (process.platform === 'win32') {
      if (browser === 'chrome' && fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')) {
        spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [url], { detached: true, stdio: 'ignore' }).unref();
        return;
      }
      if (browser === 'edge' && fs.existsSync('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe')) {
        spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', [url], { detached: true, stdio: 'ignore' }).unref();
        return;
      }
      spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (err) {
    console.warn(`[launcher] Could not auto-open browser (${err.message}). Open this URL manually: ${url}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  ensureBuiltDist(opts.forceBuild);

  const server = createStaticServer();
  const actualPort = await listenWithFallback(server, opts.port);
  const url = `http://127.0.0.1:${actualPort}/`;

  console.log('');
  console.log('==========================================================');
  console.log('  A BELL BENEATH ASH — Local PC Test Launcher');
  console.log('==========================================================');
  console.log(`  Game URL : ${url}`);
  console.log('  Controls : A/D Move | Space Jump | J Light | K Heavy/Charge');
  console.log('             Shift Dodge/Dash | F Parry | E Interact | Q Heal');
  console.log('             1 Cinderstep | 2 Tidegrip | 3 Echo Sight');
  console.log('             S+K (Air) Bellfall | M Map | I Relics | P Pause');
  console.log('----------------------------------------------------------');
  console.log('  Keep this window open while playing.');
  console.log('  Press Ctrl+C or close this window when done.');
  console.log('==========================================================');
  console.log('');

  if (opts.openBrowser) {
    launchBrowser(url, opts.browser);
  }

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 500).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[launcher] Fatal error:', err);
  process.exit(1);
});
