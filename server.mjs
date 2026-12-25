// Lokalny serwer Taniochy: statyki z public/ + API z app.mjs.
// Bez DATABASE_URL używa SQLite (data/taniocha.sqlite), z DATABASE_URL — Neon/Postgres.
// Zmienne: PORT, OWNER_CODE, PAYMENT_ACCOUNT, PAYMENT_RECIPIENT, PAYMENT_BLIK_PHONE.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
import { createQuery } from './db.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const port = Number(process.env.PORT || 3000);

const { query, kind } = await createQuery({
  databaseUrl: process.env.DATABASE_URL,
  sqlitePath: path.join(root, 'data', 'taniocha.sqlite'),
});
const app = createApp({
  query,
  ownerCode: process.env.OWNER_CODE,
  payment: {
    account: process.env.PAYMENT_ACCOUNT,
    recipient: process.env.PAYMENT_RECIPIENT,
    blikPhone: process.env.PAYMENT_BLIK_PHONE,
  },
});

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};
const SECURITY = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:",
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
    });
    const response = await app(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
    return;
  }
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  if (file === '/regulamin') file = '/regulamin.html';
  if (file === '/prywatnosc') file = '/prywatnosc.html';
  const filePath = path.normalize(path.join(publicDir, file));
  if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { ...SECURITY, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Nie znaleziono.');
    return;
  }
  res.writeHead(200, { ...SECURITY, 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
  res.end(fs.readFileSync(filePath));
});

server.listen(port, () => {
  console.log(`Taniocha działa: http://localhost:${port} (baza: ${kind})`);
});
