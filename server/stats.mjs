/**
 * Who is using the app, without names (everyone shares one login): per login session its browser, a shortened IP
 * address and the pages it opened. Kept 90 days in a JSON-lines file on the volume; shown on a page only the
 * team knows the address of.
 */
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const STATS_PATH = '/statsjklm';
const KEEP_DAYS = 90;
const LIVE_MS = 5 * 60 * 1000;
/** Pings within a minute of the last event of a session add nothing. */
const PING_MS = 60 * 1000;
/** A pause longer than this starts a new visit. */
const VISIT_GAP_MS = 30 * 60 * 1000;
const ZONE = 'Europe/Brussels';

const PAGES = {
  '/dashboard': 'Dashboard', '/budget': 'Budget', '/merk': 'Merkpositionering', '/kalender': 'Kalender', '/content': 'Content',
  '/campagnes': 'Campagnes', '/beurzen': 'Beurzen & conferenties', '/pr': 'PR & vakmedia', '/impact': 'Impact', '/prospects': 'CRM Prospects',
};

/** A session id that cannot be turned back into the cookie. */
export const sessionId = (token) => createHash('sha256').update(`mc-stats:${token ?? ''}`).digest('hex').slice(0, 10);

/** The network, not the device: the last part of an IPv4 address, everything after the first three groups of IPv6. */
export function shortIp(ip = '') {
  const v4 = ip.replace(/^::ffff:/, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) return v4.replace(/\.\d+$/, '.x');
  return ip.includes(':') ? `${ip.split(':').slice(0, 3).join(':')}:…` : ip;
}

export function device(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Andere browser';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Macintosh|Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'onbekend systeem';
  return `${browser} op ${os}`;
}

/** Only app paths, so the log holds nothing someone typed. */
export const cleanPage = (page) => (typeof page === 'string' && /^\/[a-z0-9/-]{0,60}$/.test(page) ? page : '/');

export function visitLog(dir) {
  const file = join(dir, 'visits.jsonl');
  const last = new Map();
  let queue = mkdir(dir, { recursive: true }).then(() => prune()).catch(() => {});
  const enqueue = (task) => (queue = queue.then(task, task));

  async function read() {
    try {
      return (await readFile(file, 'utf8')).split('\n').filter(Boolean).flatMap((line) => {
        try { return [JSON.parse(line)]; } catch { return []; }
      });
    } catch {
      return [];
    }
  }

  async function prune(now = Date.now()) {
    const since = now - KEEP_DAYS * 864e5;
    const events = await read();
    const kept = events.filter((e) => e.t >= since);
    if (kept.length < events.length) await writeFile(file, kept.map((e) => `${JSON.stringify(e)}\n`).join(''));
  }

  return {
    /** `kind`: `login`, `view` (a page opened) or `ping` (the app is open and visible). */
    record({ sid, kind, page, ua, ip, now = Date.now() }) {
      if (kind === 'ping' && now - (last.get(sid) ?? 0) < PING_MS) return queue;
      last.set(sid, now);
      const event = { t: now, sid, kind, page: cleanPage(page), device: device(ua), ip: shortIp(ip) };
      return enqueue(() => appendFile(file, `${JSON.stringify(event)}\n`));
    },
    read: () => enqueue(read),
    prune: (now) => enqueue(() => prune(now)),
  };
}

/** Visits (a session's events without a long pause), the sessions active now, and page views. */
export function summarize(events, now = Date.now()) {
  const sorted = [...events].sort((a, b) => a.t - b.t);
  const visits = [];
  const open = new Map();
  for (const e of sorted) {
    let visit = open.get(e.sid);
    if (!visit || e.t - visit.to > VISIT_GAP_MS) {
      visit = { sid: e.sid, from: e.t, to: e.t, device: e.device, ip: e.ip, login: false, views: 0, pages: new Set(), page: e.page };
      visits.push(visit);
      open.set(e.sid, visit);
    }
    visit.to = e.t;
    visit.device = e.device;
    visit.ip = e.ip;
    if (e.kind === 'login') visit.login = true;
    if (e.kind === 'view') {
      visit.views += 1;
      visit.pages.add(e.page);
    }
    if (e.kind !== 'login') visit.page = e.page;
  }
  const views = sorted.filter((e) => e.kind === 'view');
  const count = (since) => {
    const n = new Map();
    for (const e of views.filter((e) => e.t >= since)) n.set(e.page, (n.get(e.page) ?? 0) + 1);
    return n;
  };
  const week = count(now - 7 * 864e5);
  const all = count(0);
  const pages = [...all].sort((a, b) => b[1] - a[1]).map(([page, total]) => ({ page, week: week.get(page) ?? 0, total }));
  return {
    live: visits.filter((v) => now - v.to <= LIVE_MS).reverse(),
    visits: visits.reverse(),
    pages,
    sessions: new Set(sorted.map((e) => e.sid)).size,
  };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pageName = (page) => PAGES[page] ?? (page === '/' ? 'Start' : page);
const time = (t) => new Intl.DateTimeFormat('nl-BE', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(t);
const day = (t) => new Intl.DateTimeFormat('nl-BE', { timeZone: ZONE, weekday: 'short', day: 'numeric', month: 'short' }).format(t);
const minutes = (ms) => {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, '0')}`;
};
const ago = (ms) => (ms < 60000 ? 'net nu' : `${minutes(ms)} geleden`);
const session = (sid) => `<span class="sid" title="Sessie ${esc(sid)}">#${esc(sid.slice(0, 4))}</span>`;

export function statsPage(events, now = Date.now()) {
  const { live, visits, pages, sessions } = summarize(events, now);
  const liveRows = live.map((v) => `<tr><td>${session(v.sid)}</td><td>${esc(v.device)}</td><td>${esc(v.ip)}</td><td>${esc(pageName(v.page))}</td><td>${ago(now - v.to)}</td><td>${time(v.from)}</td></tr>`).join('');
  const visitRows = visits.slice(0, 300).map((v) => `<tr><td>${day(v.from)}</td><td>${time(v.from)}–${time(v.to)}</td><td>${minutes(v.to - v.from)}</td><td>${session(v.sid)}${v.login ? ' <span class="tag">aangemeld</span>' : ''}</td><td>${esc(v.device)}</td><td>${esc(v.ip)}</td><td class="n">${v.views}</td><td>${esc([...v.pages].map(pageName).join(', '))}</td></tr>`).join('');
  const pageRows = pages.map((p) => `<tr><td>${esc(pageName(p.page))}</td><td class="n">${p.week}</td><td class="n">${p.total}</td></tr>`).join('');
  const empty = (cols, text) => `<tr><td colspan="${cols}" class="empty">${text}</td></tr>`;
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="60">
<title>Gebruik · Medipim Marketing Machine</title>
<style>
body { margin: 0; font: 14px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #1d2433; background: #f5f6f8; }
main { max-width: 1100px; margin: 0 auto; padding: 32px 24px 64px; }
h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 16px; margin: 32px 0 8px; }
p.lead { margin: 0; color: #5b6475; }
.cards { display: flex; gap: 12px; margin-top: 20px; flex-wrap: wrap; }
.card { background: #fff; border: 1px solid #e3e6eb; border-radius: 10px; padding: 12px 16px; min-width: 160px; }
.card b { display: block; font-size: 22px; } .card span { color: #5b6475; font-size: 12px; }
table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e3e6eb; border-radius: 10px; overflow: hidden; }
th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #eef0f3; vertical-align: top; }
th { font-size: 12px; color: #5b6475; font-weight: 600; background: #fafbfc; }
td.n, th.n { text-align: right; } td.empty { color: #5b6475; text-align: center; padding: 16px; }
.sid { font-family: ui-monospace, monospace; color: #5b6475; } .tag { font-size: 11px; background: #e8f1fb; color: #1f5fa8; border-radius: 4px; padding: 1px 5px; }
.note { color: #5b6475; font-size: 12px; margin-top: 24px; }
</style></head><body><main>
<h1>Gebruik van de Marketing Machine</h1>
<p class="lead">Iedereen deelt één login, dus hier staan geen namen: een sessie is één aanmelding in één browser. Ververst elke minuut.</p>
<div class="cards">
<div class="card"><b>${live.length}</b><span>nu online (laatste 5 min)</span></div>
<div class="card"><b>${visits.length}</b><span>bezoeken, laatste 90 dagen</span></div>
<div class="card"><b>${sessions}</b><span>sessies, laatste 90 dagen</span></div>
</div>
<h2>Nu online</h2>
<table><tr><th>Sessie</th><th>Browser</th><th>Netwerk</th><th>Pagina</th><th>Laatst actief</th><th>Bezig sinds</th></tr>${liveRows || empty(6, 'Niemand actief in de laatste 5 minuten.')}</table>
<h2>Bezoeken</h2>
<table><tr><th>Dag</th><th>Tijd</th><th>Duur</th><th>Sessie</th><th>Browser</th><th>Netwerk</th><th class="n">Pagina's</th><th>Bekeken</th></tr>${visitRows || empty(8, 'Nog geen bezoeken.')}</table>
<h2>Meest bekeken pagina's</h2>
<table><tr><th>Pagina</th><th class="n">Laatste 7 dagen</th><th class="n">Laatste 90 dagen</th></tr>${pageRows || empty(3, 'Nog geen paginaweergaven.')}</table>
<p class="note">Een bezoek eindigt na 30 minuten zonder activiteit. Het netwerk is het IP-adres zonder het laatste deel. Gegevens worden 90 dagen bewaard.</p>
</main></body></html>`;
}
