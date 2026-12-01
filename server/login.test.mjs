import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { attempts, checkCredentials, loginLang, loginPage, readCookie, sessionCookie, sessionToken, validSession } from './login.mjs';

const env = { BASIC_AUTH_USER: 'medipim', BASIC_AUTH_HASH: bcrypt.hashSync('Geheim-1l', 4) };

describe('login', () => {
  it('accepts the name in any case and a pasted password with spaces around it, nothing else', async () => {
    expect(await checkCredentials(' Medipim ', 'Geheim-1l\n', env)).toBe(true);
    expect(await checkCredentials('medipim', 'Geheim-1I', env)).toBe(false);
    expect(await checkCredentials('someone', 'Geheim-1l', env)).toBe(false);
    expect(await checkCredentials(undefined, undefined, env)).toBe(false);
    expect(await checkCredentials('', '', {})).toBe(true);
  });

  it('signs sessions that expire and stop working when the password changes', () => {
    const now = Date.parse('2026-12-01T12:00:00Z');
    const token = sessionToken(env, now);
    expect(validSession(token, env, now)).toBe(true);
    expect(validSession(token, env, now + 31 * 864e5)).toBe(false);
    expect(validSession(token.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), env, now)).toBe(false);
    expect(validSession(`${now + 1e12}.${token.split('.')[1]}`, env, now)).toBe(false);
    expect(validSession(token, { ...env, BASIC_AUTH_HASH: bcrypt.hashSync('nieuw', 4) }, now)).toBe(false);
    expect(validSession(undefined, env, now)).toBe(false);
  });

  it('reads the session from the cookie header and sets it HttpOnly, Secure over https', () => {
    expect(readCookie('a=1; mc_session=123.abc==; b=2')).toBe('123.abc==');
    expect(readCookie('a=1')).toBeUndefined();
    expect(sessionCookie('t', true)).toMatch(/^mc_session=t; Path=\/; Max-Age=2592000; HttpOnly; SameSite=Lax; Secure$/);
    expect(sessionCookie('t', false)).not.toContain('Secure');
  });

  it('locks an address after eight wrong attempts for a quarter of an hour', () => {
    const a = attempts();
    const now = 0;
    for (let i = 0; i < 7; i++) a.fail('1.2.3.4', now);
    expect(a.locked('1.2.3.4', now)).toBe(false);
    a.fail('1.2.3.4', now);
    expect(a.locked('1.2.3.4', now)).toBe(true);
    expect(a.locked('5.6.7.8', now)).toBe(false);
    expect(a.locked('1.2.3.4', now + 16 * 60e3)).toBe(false);
  });

  it('shows the page in English for English browsers and escapes the name it repeats', () => {
    expect(loginLang('en-GB,en;q=0.9')).toBe('en');
    expect(loginLang('nl-BE,nl;q=0.9,en;q=0.8')).toBe('nl');
    const page = loginPage({ lang: 'nl', error: 'wrong', name: '"><script>' });
    expect(page).toContain('Gebruikersnaam of wachtwoord klopt niet');
    expect(page).not.toContain('<script>');
  });
});
