import { db, getJSON, one } from '../api/_lib.js';

const KEEP = 1000;
const event = (type, text, extra = {}) => ({ t: Date.now(), type, text, ...extra });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function write(id, events, key, snapshot) {
  const entries = events.map((e) => JSON.stringify(e));
  await db(
    ['SET', `ws:${id}:${key}`, JSON.stringify(snapshot)],
    ...(entries.length ? [['LPUSH', `ws:${id}:log`, ...entries], ['LTRIM', `ws:${id}:log`, '0', String(KEEP - 1)]] : []),
  );
}

export async function trackStatus(id, address, status) {
  const before = await getJSON(`ws:${id}:last`);
  const now = {
    address,
    online: status.online,
    players: status.players?.online ?? 0,
    max: status.players?.max ?? 0,
    names: status.online && status.players.sample.length === status.players.online ? [...status.players.sample].sort() : null,
    version: status.version || '',
    motd: (status.motd || []).map((p) => p.text).join('').replace(/\s+/g, ' ').trim(),
    misses: status.online ? 0 : (before?.address === address ? before.misses || 0 : 0) + 1,
  };
  const known = before?.address === address ? before : null;

  if (known?.online && !now.online && now.misses < 2) {
    await write(id, [], 'last', { ...known, misses: now.misses });
    return;
  }

  const events = [];
  if (!known) events.push(event(now.online ? 'up' : 'down', now.online ? `Tracking ${address}. Online with ${now.players} players` : `Tracking ${address}. It isn't answering`, now.online ? { n: now.players } : {}));
  else if (known.online !== now.online) events.push(event(now.online ? 'up' : 'down', now.online ? `Came online with ${now.players} players` : `Went offline. ${status.reason || ''}`.trim(), { n: now.online ? now.players : 0 }));
  else if (now.online) {
    if (known.names && now.names) {
      const joined = now.names.filter((n) => !known.names.includes(n));
      const left = known.names.filter((n) => !now.names.includes(n));
      joined.slice(0, 20).forEach((n) => events.push(event('join', `${n} joined`, { n: now.players })));
      left.slice(0, 20).forEach((n) => events.push(event('leave', `${n} left`, { n: now.players })));
    }
    if (!events.length && known.players !== now.players) events.push(event(now.players > known.players ? 'join' : 'leave', `${known.players} → ${now.players} players`, { n: now.players }));
    if (known.max !== now.max) events.push(event('change', `Player limit changed from ${known.max} to ${now.max}`));
    if (known.version !== now.version) events.push(event('change', `Version changed from ${known.version || 'unknown'} to ${now.version || 'unknown'}`));
    if (known.motd !== now.motd) events.push(event('change', `MOTD changed to “${now.motd.slice(0, 200)}”`));
  }
  if (!now.online && known) Object.assign(now, { version: known.version, motd: known.motd, max: known.max });
  if (events.length || !known || known.misses !== now.misses || !same(known.names, now.names)) await write(id, events, 'last', now);
}

export async function trackDomain(id, info) {
  const pick = (type) => info.records.filter((r) => r.type === type).map((r) => r.value).sort();
  const now = { host: info.host, dns: Object.fromEntries(['A', 'AAAA', 'CNAME', 'SRV', 'NS'].map((t) => [t, pick(t)])), site: info.website?.up ?? null };
  const before = await getJSON(`ws:${id}:dns`);
  const events = [];
  if (before?.host === now.host) {
    for (const [type, values] of Object.entries(now.dns)) {
      const old = before.dns[type] || [];
      if (values.length && old.length && !same(old, values)) events.push(event('dns', `${type} record changed from ${old.join(', ')} to ${values.join(', ')}`));
      if (!values.length && old.length) now.dns[type] = old;
    }
    if (before.site !== null && now.site !== null && before.site !== now.site) events.push(event(now.site ? 'up' : 'down', `Website ${now.site ? 'is back up' : 'stopped answering'}`));
  }
  if (events.length || !same(before, now)) await write(id, events, 'dns', now);
}

export const readLog = async (id) => (await one(['LRANGE', `ws:${id}:log`, '0', String(KEEP - 1)])).map((r) => JSON.parse(r));
export const clearLog = (id) => one(['DEL', `ws:${id}:log`]);
