import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const kvUrl = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const kvToken = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function remote(cmds) {
  const res = await fetch(`${kvUrl()}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${kvToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!res.ok) throw new HttpError(500, `Database error (${res.status})`);
  const out = await res.json();
  return out.map((r) => {
    if (r.error) throw new HttpError(500, `Database error: ${r.error}`);
    return r.result;
  });
}

const FILE = path.join(process.cwd(), '.data', 'db.json');

function local(cmds) {
  let store = {};
  try { store = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  const now = Date.now();
  const live = (k) => {
    const e = store[k];
    if (!e) return undefined;
    if (e.x && e.x < now) { delete store[k]; return undefined; }
    return e;
  };
  const list = (k) => live(k) || (store[k] = { v: [] });
  const results = cmds.map(([op, ...a]) => {
    switch (String(op).toUpperCase()) {
      case 'GET': return live(a[0])?.v ?? null;
      case 'SET': store[a[0]] = { v: String(a[1]) }; return 'OK';
      case 'DEL': return a.filter((k) => live(k) && delete store[k]).length;
      case 'MGET': return a.map((k) => live(k)?.v ?? null);
      case 'SADD': { const e = list(a[0]); a.slice(1).forEach((m) => !e.v.includes(m) && e.v.push(m)); return 1; }
      case 'SREM': { const e = live(a[0]); if (e) e.v = e.v.filter((m) => !a.slice(1).includes(m)); return 1; }
      case 'SMEMBERS': return live(a[0])?.v ?? [];
      case 'LPUSH': { const e = list(a[0]); e.v.unshift(...a.slice(1).reverse()); return e.v.length; }
      case 'LTRIM': { const e = live(a[0]); if (e) e.v = e.v.slice(Number(a[1]), Number(a[2]) + 1); return 'OK'; }
      case 'LRANGE': { const e = live(a[0]); const end = Number(a[2]); return e ? e.v.slice(Number(a[1]), end < 0 ? undefined : end + 1) : []; }
      case 'INCR': { const e = live(a[0]) || (store[a[0]] = { v: '0' }); e.v = String(Number(e.v) + 1); return Number(e.v); }
      case 'EXPIRE': { const e = live(a[0]); if (e) e.x = now + Number(a[1]) * 1000; return e ? 1 : 0; }
      default: throw new HttpError(500, `Unsupported command ${op}`);
    }
  });
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(store));
  return results;
}

export async function db(...cmds) {
  if (kvUrl() && kvToken()) return remote(cmds);
  if (process.env.VERCEL) throw new HttpError(500, 'No database connected. In Vercel, open Storage and connect Upstash Redis to this project.');
  return local(cmds);
}

export const one = async (cmd) => (await db(cmd))[0];
export const getJSON = async (key) => {
  const v = await one(['GET', key]);
  return v ? JSON.parse(v) : null;
};
export const setJSON = (key, value) => one(['SET', key, JSON.stringify(value)]);
export const mgetJSON = async (keys) => {
  if (!keys.length) return [];
  const vals = await one(['MGET', ...keys]);
  return vals.filter(Boolean).map((v) => JSON.parse(v));
};

export async function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8') || '{}');
    return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

export function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

export const query = (req) => new URL(req.url, 'http://localhost').searchParams;
export const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();

const secret = () => crypto.createHash('sha256').update(`ayrix-panel:${process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || ''}`).digest();
const sign = (v) => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
const safeEqual = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

export const isConfigured = () => Boolean(process.env.ADMIN_PASSWORD);
export const passwordMatches = (input) => isConfigured() && safeEqual(input, process.env.ADMIN_PASSWORD);

export function newSession() {
  const value = String(Date.now() + 7 * 864e5);
  return `${value}.${sign(value)}`;
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function isAuthed(req) {
  if (!isConfigured()) return false;
  const [value, sig] = String(cookies(req).ayrix_session || '').split('.');
  if (!value || !sig || !safeEqual(sig, sign(value))) return false;
  return Number(value) > Date.now();
}

export function sessionCookie(req, value, maxAge) {
  const local = /^(localhost|127\.0\.0\.1)/.test(String(req.headers.host || ''));
  return `ayrix_session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${local ? '' : '; Secure'}`;
}

export function requireAuth(req) {
  if (!isAuthed(req)) throw new HttpError(401, 'Please sign in again.');
}

export async function log(type, text) {
  await db(
    ['LPUSH', 'activity', JSON.stringify({ t: Date.now(), type, text })],
    ['LTRIM', 'activity', '0', '199'],
  );
}

export const str = (v, max = 500) => String(v ?? '').slice(0, max);

export function handle(methods) {
  return async (req, res) => {
    try {
      const fn = methods[req.method];
      if (!fn) return send(res, 405, { error: 'Method not allowed' });
      await fn(req, res);
    } catch (e) {
      if (!(e instanceof HttpError)) console.error(e);
      send(res, e instanceof HttpError ? e.status : 500, { error: e instanceof HttpError ? e.message : 'Something went wrong on the server.' });
    }
  };
}
