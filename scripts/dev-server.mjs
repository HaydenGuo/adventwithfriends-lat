import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest } from '../src/server/api.mjs';
import { createSqliteAdapter } from '../src/server/db.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const distDir = path.join(root, 'dist');
const dbPath = path.join(root, '.dev-data', 'local.sqlite');
const migrationSql = fs.readFileSync(
  path.join(root, 'migrations', '0001_init.sql'),
  'utf8',
);

const db = createSqliteAdapter(dbPath, migrationSql);
const migration0002 = fs.readFileSync(
  path.join(root, 'migrations', '0002_member_accounts.sql'),
  'utf8',
);
try {
  await db.exec(migration0002);
} catch (err) {
  if (!/duplicate column name/i.test(String(err?.message || ''))) {
    throw err;
  }
}
const port = Number(process.env.PORT || 8788);
const host = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function readNodeRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function toWebHeaders(nodeHeaders) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(nodeHeaders)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, String(value));
    }
  }
  return headers;
}

function resolveStaticFile(pathname) {
  const distResolved = path.resolve(distDir);
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  const trimmed = decodedPath.replace(/^\/+/, '');
  const candidates = [];
  if (!trimmed) {
    candidates.push(path.join(distResolved, 'index.html'));
  } else {
    candidates.push(path.join(distResolved, trimmed));
    if (!path.extname(trimmed)) {
      candidates.push(path.join(distResolved, trimmed, 'index.html'));
      candidates.push(path.join(distResolved, `${trimmed}.html`));
    }
  }

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (
      resolved !== distResolved &&
      !resolved.startsWith(distResolved + path.sep)
    ) {
      continue;
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return resolved;
    }
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(
      req.url || '/',
      `http://${req.headers.host || `${host}:${port}`}`,
    );

    if (reqUrl.pathname === '/api' || reqUrl.pathname.startsWith('/api/')) {
      const method = (req.method || 'GET').toUpperCase();
      const body =
        method === 'GET' || method === 'HEAD'
          ? undefined
          : await readNodeRequestBody(req);
      const webReq = new Request(reqUrl.toString(), {
        method,
        headers: toWebHeaders(req.headers),
        body,
      });

      const apiRes = await handleApiRequest(
        webReq,
        { DB: db },
        {
          now: process.env.MOCK_NOW
            ? () => new Date(process.env.MOCK_NOW)
            : undefined,
        },
      );

      res.statusCode = apiRes.status;
      if (typeof apiRes.headers.getSetCookie === 'function') {
        const setCookies = apiRes.headers.getSetCookie();
        if (setCookies.length > 0) {
          res.setHeader('set-cookie', setCookies);
        }
      }
      apiRes.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') {
          res.setHeader(key, value);
        }
      });

      const buf = Buffer.from(await apiRes.arrayBuffer());
      res.end(method === 'HEAD' ? undefined : buf);
      return;
    }

    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Method Not Allowed');
      return;
    }

    const filePath = resolveStaticFile(reqUrl.pathname);
    if (!filePath) {
      res.statusCode = 404;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('content-type', MIME_TYPES[ext] || 'application/octet-stream');
    if (method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('Dev server error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'INTERNAL_ERROR' }));
    } else {
      res.end();
    }
  }
});

server.listen(port, host, () => {
  console.log(`Advent With Friends dev server listening on http://${host}:${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
