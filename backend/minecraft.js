import dns from 'node:dns/promises';
import net from 'node:net';
import { HttpError } from '../api/_lib.js';

const COLORS = {
  black: '#555555', dark_blue: '#5555ff', dark_green: '#00aa00', dark_aqua: '#00aaaa', dark_red: '#d04040', dark_purple: '#aa00aa', gold: '#ffaa00', gray: '#aaaaaa',
  dark_gray: '#777777', blue: '#7777ff', green: '#55ff55', aqua: '#55ffff', red: '#ff5555', light_purple: '#ff55ff', yellow: '#ffff55', white: '#ffffff',
};
const CODES = Object.fromEntries(Object.values(COLORS).map((c, i) => ['0123456789abcdef'[i], c]));

function legacy(text, base) {
  const out = [];
  let style = { ...base };
  let buf = '';
  const push = () => { if (buf) out.push({ text: buf, ...style }); buf = ''; };
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '§' || i + 1 >= text.length) { buf += text[i]; continue; }
    const code = text[++i].toLowerCase();
    push();
    if (code === 'x') {
      const hex = text.slice(i + 1, i + 13).replace(/§/g, '');
      if (/^[0-9a-f]{6}$/i.test(hex)) { style = { color: `#${hex}` }; i += 12; }
    } else if (CODES[code]) style = { color: CODES[code] };
    else if (code === 'l') style = { ...style, bold: true };
    else if (code === 'r') style = { ...base };
  }
  push();
  return out;
}

export function parseMotd(node, base = {}, depth = 0) {
  if (node === null || node === undefined || depth > 40) return [];
  if (typeof node !== 'object') return legacy(String(node), base);
  if (Array.isArray(node)) return node.flatMap((n) => parseMotd(n, base, depth + 1));
  const style = { ...base };
  if (node.color) style.color = COLORS[node.color] || (/^#[0-9a-f]{6}$/i.test(node.color) ? node.color : style.color);
  if (typeof node.bold === 'boolean') style.bold = node.bold;
  return [...legacy(String(node.text ?? node.translate ?? ''), style), ...parseMotd(node.extra || [], style, depth + 1)];
}

function varint(value) {
  const bytes = [];
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v) b |= 0x80;
    bytes.push(b);
  } while (v);
  return Buffer.from(bytes);
}

function readVarint(buf, offset) {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    if (offset + i >= buf.length) return null;
    const b = buf[offset + i];
    value |= (b & 0x7f) << (7 * i);
    if (!(b & 0x80)) return { value, next: offset + i + 1 };
  }
  throw new Error('Invalid response');
}

const packet = (...parts) => {
  const body = Buffer.concat(parts);
  return Buffer.concat([varint(body.length), body]);
};

export function parseAddress(address) {
  const m = String(address || '').trim().replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '').match(/^([a-z0-9._-]+)(?::(\d{1,5}))?$/i);
  if (!m || (m[2] && (Number(m[2]) < 1 || Number(m[2]) > 65535))) throw new HttpError(400, "That server address doesn't look right. Use something like play.example.net or 1.2.3.4:25565.");
  return { host: m[1], port: m[2] ? Number(m[2]) : null };
}

async function resolve({ host, port }) {
  if (port || net.isIP(host)) return { host, port: port || 25565 };
  try {
    const records = await Promise.race([
      dns.resolveSrv(`_minecraft._tcp.${host}`),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
    ]);
    records.sort((a, b) => a.priority - b.priority || b.weight - a.weight);
    if (records[0]) return { host: records[0].name, port: records[0].port };
  } catch {}
  return { host, port: 25565 };
}

function query(target, name) {
  return new Promise((resolvePing, reject) => {
    const socket = net.connect({ host: target.host, port: target.port });
    let buf = Buffer.alloc(0);
    let status = null;
    let sentAt = 0;
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      fn(value);
    };
    const timer = setTimeout(() => (status ? finish(resolvePing, { status, latency: null }) : finish(reject, new Error('Timed out'))), 6000);

    socket.on('connect', () => {
      const hostBytes = Buffer.from(name, 'utf8');
      const port = Buffer.alloc(2);
      port.writeUInt16BE(target.port);
      socket.write(Buffer.concat([packet(varint(0), varint(-1), varint(hostBytes.length), hostBytes, port, varint(1)), packet(varint(0))]));
    });
    socket.on('data', (chunk) => {
      try {
        buf = Buffer.concat([buf, chunk]);
        if (buf.length > 2_000_000) throw new Error('Response too large');
        for (;;) {
          const len = readVarint(buf, 0);
          if (!len || buf.length < len.next + len.value) return;
          const body = buf.subarray(len.next, len.next + len.value);
          buf = buf.subarray(len.next + len.value);
          const id = readVarint(body, 0);
          if (id.value === 0 && !status) {
            const size = readVarint(body, id.next);
            status = JSON.parse(body.subarray(size.next, size.next + size.value).toString('utf8'));
            sentAt = Date.now();
            socket.write(packet(varint(1), Buffer.alloc(8)));
          } else if (id.value === 1 && status) {
            finish(resolvePing, { status, latency: Date.now() - sentAt });
            return;
          }
        }
      } catch (e) {
        finish(reject, e);
      }
    });
    socket.on('error', (e) => (status ? finish(resolvePing, { status, latency: null }) : finish(reject, e)));
    socket.on('close', () => (status ? finish(resolvePing, { status, latency: null }) : finish(reject, new Error('Connection closed'))));
  });
}

const REASONS = { ENOTFOUND: 'That address does not exist.', EAI_AGAIN: 'That address could not be looked up.', ECONNREFUSED: 'Nothing is running at that address.', 'Timed out': 'It did not answer in time.' };

export async function ping(address) {
  const parsed = parseAddress(address);
  const target = await resolve(parsed);
  try {
    const { status, latency } = await query(target, parsed.host);
    const players = status.players || {};
    const icon = typeof status.favicon === 'string' && status.favicon.startsWith('data:image/png;base64,') ? status.favicon : null;
    return {
      online: true,
      latency,
      version: legacy(String(status.version?.name || ''), {}).map((s) => s.text).join('').slice(0, 120),
      players: {
        online: Number(players.online) || 0,
        max: Number(players.max) || 0,
        sample: (Array.isArray(players.sample) ? players.sample : []).slice(0, 60).map((p) => legacy(String(p?.name || ''), {}).map((s) => s.text).join('')).filter((n) => n.trim()),
      },
      motd: parseMotd(status.description).slice(0, 400),
      icon,
      checkedAt: Date.now(),
    };
  } catch (e) {
    return { online: false, reason: REASONS[e.code] || REASONS[e.message] || 'It could not be reached.', checkedAt: Date.now() };
  }
}
