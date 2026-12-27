import crypto from 'node:crypto';
import { HttpError, db, getJSON, mgetJSON, one, setJSON, str } from '../api/_lib.js';
import { parseAddress } from './minecraft.js';

const slug = (s) => str(s, 40).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const id = () => crypto.randomBytes(6).toString('hex');
const rows = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);

const webLink = (value) => {
  const text = str(value, 1000).trim();
  if (!text) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (/^(https?|discord|mailto):$/.test(url.protocol)) return url.href;
  } catch {}
  throw new HttpError(400, `"${str(text, 60)}" isn't a link I can open.`);
};

export const publicView = ({ panelKey, hidden, commands, ...ws }) => ws;

export async function load(key) {
  const ws = /^[a-z0-9-]{1,60}$/.test(String(key || '')) && (await getJSON(`ws:${key}`));
  if (!ws) throw new HttpError(404, 'That workspace no longer exists.');
  return ws;
}

export async function list() {
  const ids = await one(['SMEMBERS', 'ws:ids']);
  const all = await mgetJSON(ids.map((x) => `ws:${x}`));
  return all.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name)).map(publicView);
}

function apply(ws, b) {
  if ('name' in b) {
    ws.name = str(b.name, 80).trim();
    if (!ws.name) throw new HttpError(400, 'Give the workspace a name.');
  }
  if ('address' in b) {
    const value = str(b.address, 255).trim();
    if (value) {
      const { host, port } = parseAddress(value);
      ws.address = port ? `${host}:${port}` : host;
    } else ws.address = '';
  }
  if ('description' in b) ws.description = str(b.description, 500).trim();
  if ('logo' in b) ws.logo = str(b.logo, 1000).trim();
  if ('pinned' in b) ws.pinned = Boolean(b.pinned);
  if ('panelUrl' in b) ws.panelUrl = webLink(b.panelUrl);
  if ('links' in b) ws.links = rows(b.links, 100).map((l) => ({ id: str(l?.id, 20) || id(), label: str(l?.label, 80).trim(), url: webLink(l?.url) })).filter((l) => l.url);
  if ('repos' in b) ws.repos = rows(b.repos, 100).map((r) => ({ name: str(r?.name, 200), branch: str(r?.branch, 200) })).filter((r) => r.name && r.branch);
  if ('tasks' in b) ws.tasks = rows(b.tasks, 500).map((t) => ({ id: str(t?.id, 20) || id(), text: str(t?.text, 500), done: Boolean(t?.done) })).filter((t) => t.text.trim());
  delete ws.panelKey;
  delete ws.hidden;
  delete ws.commands;
  ws.updatedAt = Date.now();
  return ws;
}

export async function create(b) {
  const ws = apply({ name: '', address: '', description: '', logo: '', pinned: false, panelUrl: '', links: [], repos: [], tasks: [], createdAt: Date.now() }, { ...b, name: b.name });
  const root = slug(ws.name) || 'project';
  const taken = new Set(await one(['SMEMBERS', 'ws:ids']));
  let key = root;
  for (let n = 2; taken.has(key); n++) key = `${root}-${n}`;
  ws.id = key;
  await db(['SET', `ws:${key}`, JSON.stringify(ws)], ['SADD', 'ws:ids', key]);
  return publicView(ws);
}

export async function update(key, patch) {
  const ws = apply(await load(key), patch);
  await setJSON(`ws:${key}`, ws);
  return publicView(ws);
}

export async function remove(key) {
  const ws = await load(key);
  await db(['DEL', `ws:${key}`, `ws:${key}:notes`, `ws:${key}:log`, `ws:${key}:last`, `ws:${key}:dns`], ['SREM', 'ws:ids', key]);
  return ws;
}

export const notes = async (key) => (await getJSON(`ws:${(await load(key)).id}:notes`)) || [];

export async function saveNote(key, b) {
  const all = await notes(key);
  const now = Date.now();
  let note = all.find((n) => n.id === b.id);
  if (b.id && !note) throw new HttpError(404, 'That note was deleted.');
  if (!note) {
    note = { id: id(), createdAt: now };
    all.unshift(note);
  }
  Object.assign(note, { title: str(b.title, 200), body: str(b.body, 50000), pinned: Boolean(b.pinned), updatedAt: now });
  if (JSON.stringify(all).length > 900_000) throw new HttpError(413, 'This workspace has too many notes to store. Delete some old ones.');
  await setJSON(`ws:${key}:notes`, all);
  return note;
}

export async function deleteNote(key, noteId) {
  await setJSON(`ws:${key}:notes`, (await notes(key)).filter((n) => n.id !== noteId));
}
