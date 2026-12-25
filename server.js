'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const PORT = Number(process.env.PORT || 4200);
const HOST = process.env.HOST || '0.0.0.0';

// Auto-detect: extracted ZIP folder (__dirname), sibling ./browser, or repo ./dist/apotik_fe_v2/browser
const candidateDirs = [
  __dirname,
  path.join(__dirname, 'browser'),
  path.join(__dirname, 'dist', 'apotik_fe_v2', 'browser'),
];

const DIST_DIR = candidateDirs.find(function (dir) {
  return fs.existsSync(path.join(dir, 'index.html'));
});

if (!DIST_DIR) {
  console.error('[ERROR] File index.html hasil build tidak ditemukan.');
  console.error('Jalankan build-prod.bat terlebih dahulu sebelum menjalankan server ini.');
  process.exit(1);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = {
  '.html': true,
  '.js': true,
  '.mjs': true,
  '.css': true,
  '.json': true,
  '.svg': true,
  '.txt': true,
};

function sendFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isHtml = ext === '.html';
  const cacheControl = isHtml
    ? 'no-cache, no-store, must-revalidate'
    : 'public, max-age=2592000, immutable';

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const useGzip = Boolean(COMPRESSIBLE[ext]) && acceptEncoding.indexOf('gzip') !== -1;

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  };
  if (useGzip) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
  }

  res.writeHead(200, headers);
  const stream = fs.createReadStream(filePath);
  stream.on('error', function () {
    if (!res.headersSent) res.writeHead(500);
    res.end('Internal Server Error');
  });

  if (useGzip) {
    stream.pipe(zlib.createGzip()).pipe(res);
  } else {
    stream.pipe(res);
  }
}

const server = http.createServer(function (req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    res.end('Method Not Allowed');
    return;
  }

  const rawUrl = (req.url || '/').split('?')[0];
  let decodedPath = '/';
  try {
    decodedPath = decodeURIComponent(rawUrl);
  } catch (e) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const normalized = path.normalize(decodedPath).replace(/^(\.\.[/\\])+/, '');
  const targetFile = path.join(DIST_DIR, normalized);

  // Never serve server.js / start-server-fe.bat publicly
  const baseName = path.basename(targetFile).toLowerCase();
  if (baseName !== 'server.js' && baseName !== 'start-server-fe.bat' && fs.existsSync(targetFile) && fs.statSync(targetFile).isFile()) {
    sendFile(req, res, targetFile);
    return;
  }

  // SPA Fallback: /main/... -> index.html
  sendFile(req, res, path.join(DIST_DIR, 'index.html'));
});

function getLanIp() {
  const nets = os.networkInterfaces();
  const keys = Object.keys(nets);
  for (let i = 0; i < keys.length; i++) {
    const addrs = nets[keys[i]] || [];
    for (let j = 0; j < addrs.length; j++) {
      const addr = addrs[j];
      if ((addr.family === 'IPv4' || addr.family === 4) && !addr.internal) {
        return addr.address;
      }
    }
  }
  return '<IP-SERVER-INI>';
}

server.listen(PORT, HOST, function () {
  const lanIp = getLanIp();
  console.log('==================================================');
  console.log('  APOTIK FE V2 - ON-PREMISE STATIC WEB SERVER');
  console.log('==================================================');
  console.log('  Node    : ' + process.version);
  console.log('  NodeExe : ' + process.execPath);
  console.log('  Folder  : ' + DIST_DIR);
  console.log('  Local   : http://localhost:' + PORT + '/');
  console.log('  LAN     : http://' + lanIp + ':' + PORT + '/');
  console.log('  Mode    : Production (Gzip + SPA Fallback aktif)');
  console.log('  Tekan Ctrl+C untuk mematikan server.');
  console.log('==================================================');
});
