/**
 * Login with a form and a signed session cookie instead of the browser's basic auth prompt, which some browsers
 * (Edge on Windows) keep refusing after one wrong or cancelled attempt. Basic auth headers still work for scripts.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';

export const COOKIE = 'mc_session';
const DAYS = 30;
const MAX_FAILURES = 8;
const LOCK_MS = 15 * 60 * 1000;

/** Signing key; follows the password hash, so changing the password logs everyone out. */
const secret = (env) => env.SESSION_SECRET || createHash('sha256').update(`mc-session:${env.BASIC_AUTH_HASH ?? ''}`).digest('hex');
const sign = (value, env) => createHmac('sha256', secret(env)).update(value).digest('base64url');

export const loginRequired = (env) => !!(env.BASIC_AUTH_USER && env.BASIC_AUTH_HASH);

/** Case and surrounding spaces in the name, and spaces around a pasted password, do not matter. */
export async function checkCredentials(name, password, env) {
  if (!loginRequired(env)) return true;
  const sameName = String(name ?? '').trim().toLowerCase() === env.BASIC_AUTH_USER.trim().toLowerCase();
  return sameName && await bcrypt.compare(String(password ?? '').trim(), env.BASIC_AUTH_HASH);
}

export function sessionToken(env, now = Date.now()) {
  const expires = String(now + DAYS * 864e5);
  return `${expires}.${sign(expires, env)}`;
}

export function validSession(token, env, now = Date.now()) {
  const [expires, signature] = String(token ?? '').split('.');
  if (!expires || !signature || Number(expires) < now) return false;
  const expected = Buffer.from(sign(expires, env));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function readCookie(header, name = COOKIE) {
  for (const part of String(header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return undefined;
}

export function sessionCookie(token, secure) {
  return `${COOKIE}=${token}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export const clearedCookie = (secure) => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

/** Wrong attempts per address; after too many, logging in from there waits a quarter of an hour. */
export function attempts() {
  const failures = new Map();
  return {
    locked(ip, now = Date.now()) {
      const f = failures.get(ip);
      if (f && now - f.since > LOCK_MS) failures.delete(ip);
      return (failures.get(ip)?.count ?? 0) >= MAX_FAILURES;
    },
    fail(ip, now = Date.now()) {
      const f = failures.get(ip);
      failures.set(ip, f && now - f.since <= LOCK_MS ? { ...f, count: f.count + 1 } : { count: 1, since: now });
    },
    reset: (ip) => failures.delete(ip),
  };
}

const TEXT = {
  nl: {
    title: 'Inloggen', name: 'Gebruikersnaam', password: 'Wachtwoord', submit: 'Inloggen', show: 'Wachtwoord tonen',
    wrong: 'Gebruikersnaam of wachtwoord klopt niet. Probeer opnieuw.',
    locked: 'Te veel mislukte pogingen. Probeer het over een kwartier opnieuw.',
  },
  en: {
    title: 'Log in', name: 'Username', password: 'Password', submit: 'Log in', show: 'Show password',
    wrong: 'Username or password is incorrect. Please try again.',
    locked: 'Too many failed attempts. Please try again in a quarter of an hour.',
  },
};

export const loginLang = (acceptLanguage) => (/^en\b/i.test(String(acceptLanguage ?? '')) ? 'en' : 'nl');

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function loginPage({ lang = 'nl', error, name = '' } = {}) {
  const t = TEXT[lang];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${t.title} · Medipim Marketing Machine</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
  :root { --mp-brand-bg: #00779b; --mp-brand-bg-dark: #0a6a8a; --mp-brand-content-strong: #07566e; --mp-bg-base: #f1f4f6;
    --mp-bg-elevated: #fbfcfd; --mp-border-default: #d9e0e7; --mp-error-content: #881337; --mp-error-bg: #ffd8da;
    --mp-content-primary: #0f1a2e; --mp-content-tertiary: #606b85; --mp-content-stay-light: #f3f3f5; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: var(--mp-bg-base);
    color: var(--mp-content-primary); font: 16px/1.5 "Segoe UI", system-ui, -apple-system, sans-serif; }
  main { width: 100%; max-width: 380px; background: var(--mp-bg-elevated); border: 1px solid var(--mp-border-default);
    border-radius: 12px; padding: 32px; }
  .brand { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin-bottom: 28px; }
  .brand img { display: block; height: 28px; width: auto; }
  .brand span { margin-left: -0.06em; font-size: 22.9px; line-height: 1.2; font-weight: 500; font-variant-caps: all-small-caps;
    color: var(--mp-content-tertiary); white-space: nowrap; }
  h1 { margin: 0 0 4px; font-size: 20px; color: var(--mp-brand-content-strong); }
  label { display: block; font-size: 14px; font-weight: 600; margin: 16px 0 6px; }
  input[type=text], input[type=password] { width: 100%; font: inherit; padding: 10px 12px; border: 1px solid var(--mp-border-default);
    border-radius: 8px; background: var(--mp-bg-elevated); color: inherit; }
  input:focus { outline: 2px solid var(--mp-brand-bg); outline-offset: 1px; }
  .show { display: flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 14px; font-weight: 400; }
  button { width: 100%; margin-top: 24px; padding: 12px; font: inherit; font-weight: 600; color: var(--mp-content-stay-light); background: var(--mp-brand-bg);
    border: 0; border-radius: 8px; cursor: pointer; }
  button:hover { background: var(--mp-brand-bg-dark); }
  .error { margin: 0 0 8px; padding: 10px 12px; border-radius: 8px; background: var(--mp-error-bg); color: var(--mp-error-content); font-size: 14px; }
</style>
</head>
<body>
<main>
  <div class="brand"><img src="/medipim-logo.svg" alt="Medipim" width="168" height="28"><span>Marketing Machine</span></div>
  <h1>${t.title}</h1>
  ${error ? `<p class="error" role="alert">${t[error]}</p>` : ''}
  <form method="post" action="/login">
    <label for="name">${t.name}</label>
    <input id="name" name="name" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${escape(name)}" ${name ? '' : 'autofocus'}>
    <label for="password">${t.password}</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required ${name ? 'autofocus' : ''}>
    <label class="show"><input type="checkbox" onchange="document.getElementById('password').type = this.checked ? 'text' : 'password'"> ${t.show}</label>
    <button type="submit">${t.submit}</button>
  </form>
</main>
</body>
</html>`;
}
