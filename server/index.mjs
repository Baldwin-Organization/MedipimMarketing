/**
 * Serves the built app behind a login and answers /api/impact/* from Search Console, Google Analytics and
 * Teamleader, and /api/crm/prospects from the MediMapper CRM, so no key ever reaches the browser. Settings come
 * from the environment (on Railway) or .env.local.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { prospects } from './crm.mjs';
import { ads, analytics, searchConsole } from './google.mjs';
import { attempts, checkCredentials, clearedCookie, loginLang, loginPage, loginRequired, readCookie, sessionCookie, sessionToken, validSession } from './login.mjs';
import { STATS_PATH, sessionId, statsPage, visitLog } from './stats.mjs';
import { teamleader } from './teamleader.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

const local = join(ROOT, '.env.local');
if (existsSync(local)) {
  for (const m of readFileSync(local, 'utf8').matchAll(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/gm)) process.env[m[1]] ??= m[2].trim();
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

if (process.env.RAILWAY_ENVIRONMENT && !(process.env.BASIC_AUTH_USER && process.env.BASIC_AUTH_HASH)) {
  throw new Error('Set BASIC_AUTH_USER and BASIC_AUTH_HASH: the app is not served without a login.');
}

/** Checked headers, so bcrypt runs once per login instead of on every request. */
const accepted = new Set();
async function authorized(req) {
  if (!loginRequired(process.env)) return true;
  if (validSession(readCookie(req.headers.cookie), process.env)) return true;
  const header = req.headers.authorization;
  if (!header?.startsWith('Basic ')) return false;
  if (accepted.has(header)) return true;
  const [name, ...rest] = Buffer.from(header.slice(6), 'base64').toString().split(':');
  const ok = await checkCredentials(name, rest.join(':'), process.env);
  if (ok) accepted.add(header);
  return ok;
}

const failures = attempts();
const visits = visitLog(process.env.STATS_DIR ?? (existsSync('/data') ? '/data' : join(ROOT, '.data')));
setInterval(() => visits.prune(), 864e5).unref();
const sessionOf = (req) => sessionId(readCookie(req.headers.cookie) ?? req.headers.authorization ?? clientIp(req));
const secure = (req) => req.headers['x-forwarded-proto'] === 'https';
const clientIp = (req) => String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0].trim();

function html(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', ...headers }).end(body);
}

async function formBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) break;
  }
  return new URLSearchParams(body);
}

async function login(req, res) {
  const lang = loginLang(req.headers['accept-language']);
  if (req.method !== 'POST') return html(res, 200, loginPage({ lang }));
  const ip = clientIp(req);
  if (failures.locked(ip)) return html(res, 429, loginPage({ lang, error: 'locked' }));
  const form = await formBody(req);
  if (await checkCredentials(form.get('name'), form.get('password'), process.env)) {
    failures.reset(ip);
    const token = sessionToken(process.env);
    visits.record({ sid: sessionId(token), kind: 'login', page: '/', ua: req.headers['user-agent'], ip });
    return res.writeHead(303, { Location: '/', 'Set-Cookie': sessionCookie(token, secure(req)), 'Cache-Control': 'no-store' }).end();
  }
  failures.fail(ip);
  console.log(JSON.stringify({ route: '/login', failed: true }));
  html(res, 401, loginPage({ lang, error: failures.locked(ip) ? 'locked' : 'wrong', name: form.get('name') ?? '' }));
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ROUTES = { search: searchConsole, analytics, ads, teamleader };

/** Answers per route and period are kept a quarter of an hour; the sources update a few times a day at most. */
const cache = new Map();
const TTL = 15 * 60 * 1000;

async function api(res, url) {
  const route = ROUTES[url.pathname.replace('/api/impact/', '')];
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  if (!route || !ISO.test(from ?? '') || !ISO.test(to ?? '') || from > to) return send(res, 400, { error: 'bad_request' });
  const key = `${url.pathname}?${from}:${to}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL && url.searchParams.get('fresh') !== '1') return send(res, 200, hit.data);
  try {
    const data = await route(from, to);
    cache.set(key, { at: Date.now(), data });
    send(res, 200, data);
  } catch (err) {
    console.error(JSON.stringify({ route: url.pathname, error: String(err?.message ?? err) }));
    send(res, err?.code === 'not_configured' ? 503 : 502, { error: err?.code ?? 'upstream', message: String(err?.message ?? err) });
  }
}

async function crm(req, res) {
  try {
    const data = await prospects();
    const json = JSON.stringify(data);
    if (!/\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) return send(res, 200, data);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store', Vary: 'Accept-Encoding' })
      .end(gzipSync(json));
  } catch (err) {
    console.error(JSON.stringify({ route: '/api/crm/prospects', error: String(err?.message ?? err) }));
    send(res, err?.code === 'not_configured' ? 503 : 502, { error: err?.code ?? 'upstream', message: String(err?.message ?? err) });
  }
}

async function track(req, res) {
  if (req.method !== 'POST') return res.writeHead(405).end();
  const body = await formBody(req);
  const kind = body.get('kind');
  if (kind === 'view' || kind === 'ping') {
    visits.record({ sid: sessionOf(req), kind, page: body.get('page'), ua: req.headers['user-agent'], ip: clientIp(req) });
  }
  res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
}

function file(res, pathname) {
  let path = normalize(join(DIST, decodeURIComponent(pathname)));
  if (!path.startsWith(DIST + sep) || !existsSync(path) || statSync(path).isDirectory()) {
    if (pathname.startsWith('/assets/')) return res.writeHead(404).end();
    path = join(DIST, 'index.html');
  }
  if (!existsSync(path)) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
    'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  createReadStream(path).pipe(res);
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/health') return res.writeHead(200).end();
  if (url.pathname === '/favicon.svg' || url.pathname === '/medipim-logo.svg') return file(res, url.pathname);
  if (url.pathname === '/login') return login(req, res);
  if (url.pathname === '/logout') return res.writeHead(303, { Location: '/login', 'Set-Cookie': clearedCookie(secure(req)) }).end();
  if (!(await authorized(req))) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/assets/')) return send(res, 401, { error: 'login_required' });
    return res.writeHead(303, { Location: '/login', 'Cache-Control': 'no-store' }).end();
  }
  if (url.pathname.startsWith('/api/impact/')) return api(res, url);
  if (url.pathname === '/api/crm/prospects') return crm(req, res);
  if (url.pathname === '/api/track') return track(req, res);
  if (url.pathname === STATS_PATH) return html(res, 200, statsPage(await visits.read()));
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  file(res, url.pathname);
}).listen(Number(process.env.PORT ?? 8787), () => console.log(`listening on ${process.env.PORT ?? 8787}`));
