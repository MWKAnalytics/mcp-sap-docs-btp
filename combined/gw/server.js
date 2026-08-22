'use strict';
// Auth-Proxy vor dem Docs-Server (gleicher Container, localhost).
// Oeffentlich auf $PORT; prueft Bearer-Token; leitet an BACKEND_URL weiter.
// /health prueft zusaetzlich das Docs-Backend, damit CF bei Docs-Absturz neu startet.
const http = require('http');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 8080;
const BACKEND = new URL(process.env.BACKEND_URL || 'http://127.0.0.1:3122');
const TOKEN = process.env.GW_BEARER_TOKEN || '';

function tokenOk(header) {
  if (!TOKEN) return false;
  const p = 'Bearer ';
  if (!header || !header.startsWith(p)) return false;
  const got = Buffer.from(header.slice(p.length));
  const want = Buffer.from(TOKEN);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    const hr = http.request(
      { hostname: BACKEND.hostname, port: BACKEND.port || 80, path: '/health', method: 'GET', timeout: 4000 },
      (br) => { br.resume(); const ok = br.statusCode === 200; res.writeHead(ok ? 200 : 503, { 'content-type': 'text/plain' }); res.end(ok ? 'ok' : 'backend-unhealthy'); }
    );
    hr.on('timeout', () => hr.destroy(new Error('timeout')));
    hr.on('error', () => { res.writeHead(503, { 'content-type': 'text/plain' }); res.end('backend-down'); });
    hr.end();
    return;
  }
  if (!tokenOk(req.headers['authorization'])) {
    res.writeHead(401, { 'content-type': 'application/json', 'www-authenticate': 'Bearer' });
    res.end('{"error":"unauthorized"}');
    return;
  }
  const pr = http.request(
    { protocol: BACKEND.protocol, hostname: BACKEND.hostname, port: BACKEND.port || 80, path: req.url, method: req.method, headers: { ...req.headers, host: BACKEND.host } },
    (br) => { res.writeHead(br.statusCode || 502, br.headers); br.pipe(res); }
  );
  pr.on('error', (e) => { res.writeHead(502, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'bad_gateway', detail: String(e) })); });
  req.pipe(pr);
});

server.listen(PORT, () => console.log(`auth-proxy on :${PORT} -> ${BACKEND.origin}`));
