/* ============================================================================
   Tiny static dev server — no dependencies, just Node's built-in http module.
   Serves ./login-page and prints a clickable localhost URL.
   ========================================================================== */

const http = require('node:http');
const fs   = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, 'login-page');
const HOST = 'localhost';
const START_PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg':  'image/svg+xml',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.webp': 'image/webp',
  '.ico':  'image/x-icon',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end('Method Not Allowed');
    return;
  }

  const urlPath = decodeURIComponent(new URL(req.url, `http://${HOST}`).pathname);
  const target = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);

  // Never serve anything outside ./login-page.
  if (!target.startsWith(ROOT + path.sep) && target !== path.join(ROOT, 'index.html')) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  fs.readFile(target, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
         .end('<h1>404</h1><p>Not found. Try <a href="/">/</a></p>');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      // Always re-read from disk so a save + refresh shows the change.
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

/** If the port is taken, walk up until a free one is found. */
function listen(port, attemptsLeft = 15) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      listen(port + 1, attemptsLeft - 1);
    } else {
      console.error(err.message);
      process.exit(1);
    }
  });
  server.listen(port, HOST, () => {
    console.log(`\n  Aurelia login page running at:\n`);
    console.log(`  →  http://${HOST}:${port}\n`);
    console.log(`  Serving ${path.relative(process.cwd(), ROOT) || '.'}   ·   Ctrl+C to stop\n`);
  });
}

listen(START_PORT);
