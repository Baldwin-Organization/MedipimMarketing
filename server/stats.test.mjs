import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanPage, device, sessionId, shortIp, statsPage, summarize, visitLog } from './stats.mjs';

const EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const at = (hhmm) => Date.parse(`2026-12-03T${hhmm}:00+01:00`);

describe('usage stats', () => {
  it('keeps no device address, cookie or typed text', () => {
    expect(shortIp('81.82.123.45')).toBe('81.82.123.x');
    expect(shortIp('::ffff:10.0.0.7')).toBe('10.0.0.x');
    expect(shortIp('2a02:1810:4d0b:1a00::1')).toBe('2a02:1810:4d0b:…');
    expect(sessionId('123.abc')).toMatch(/^[0-9a-f]{10}$/);
    expect(sessionId('123.abc')).not.toContain('abc');
    expect([cleanPage('/budget'), cleanPage('/kalender/2027'), cleanPage('/x?q=geheim'), cleanPage(42)]).toEqual(['/budget', '/kalender/2027', '/', '/']);
    expect([device(EDGE), device(SAFARI), device('')]).toEqual(['Edge op Windows', 'Safari op macOS', 'Andere browser op onbekend systeem']);
  });

  it('groups a session into visits after 30 minutes without activity and shows who was active in the last 5', () => {
    const e = (t, sid, kind, page = '/budget') => ({ t: at(t), sid, kind, page, device: 'Edge op Windows', ip: '81.82.123.x' });
    const events = [
      e('09:00', 'a', 'login', '/'), e('09:00', 'a', 'view', '/dashboard'), e('09:02', 'a', 'view'), e('09:10', 'a', 'ping'),
      e('10:00', 'a', 'view'), e('10:03', 'b', 'view', '/kalender'), e('10:04', 'b', 'ping', '/kalender'),
    ];
    const s = summarize(events, at('10:06'));
    expect(s.live.map((v) => [v.sid, v.page])).toEqual([['b', '/kalender']]);
    expect(s.visits.map((v) => [v.sid, v.from === at('09:00') ? 'first' : 'later', v.views, v.login])).toEqual([['b', 'later', 1, false], ['a', 'later', 1, false], ['a', 'first', 2, true]]);
    expect(s.pages).toEqual([{ page: '/budget', week: 2, total: 2 }, { page: '/dashboard', week: 1, total: 1 }, { page: '/kalender', week: 1, total: 1 }]);
    const html = statsPage(events, at('10:06'));
    expect(html).toContain('Kalender');
    expect(html).toContain('09:00–09:10');
    expect(statsPage([], at('10:06'))).toContain('Niemand actief');
  });

  it('writes to a file, skips pings close together and drops what is older than 90 days', async () => {
    const log = visitLog(mkdtempSync(join(tmpdir(), 'mc-stats-')));
    const now = Date.parse('2026-12-03T09:00:00Z');
    await log.record({ sid: 's', kind: 'view', page: '/budget', ua: EDGE, ip: '81.82.123.45', now: now - 91 * 864e5 });
    await log.record({ sid: 's', kind: 'view', page: '/budget', ua: EDGE, ip: '81.82.123.45', now });
    await log.record({ sid: 's', kind: 'ping', page: '/budget', ua: EDGE, ip: '81.82.123.45', now: now + 30000 });
    await log.record({ sid: 's', kind: 'ping', page: '/budget', ua: EDGE, ip: '81.82.123.45', now: now + 90000 });
    expect((await log.read()).map((e) => e.kind)).toEqual(['view', 'view', 'ping']);
    await log.prune(now);
    const kept = await log.read();
    expect(kept.map((e) => [e.kind, e.t - now])).toEqual([['view', 0], ['ping', 90000]]);
    expect(kept[0]).toMatchObject({ page: '/budget', device: 'Edge op Windows', ip: '81.82.123.x' });
  });
});
