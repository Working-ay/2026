import { gunzipSync } from 'node:zlib';
import { HttpError, getJSON, setJSON, one, str } from '../api/_lib.js';
import { decrypt, encrypt } from './secrets.js';
import { pluginFiles, workflow } from './template.js';

const WORKFLOW = '.github/workflows/build.yml';
const base = () => process.env.GITHUB_API_URL || 'https://api.github.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gh(token, path, { method = 'GET', json, as = 'json', timeout = 30000 } = {}) {
  let res;
  try {
    res = await fetch(`${base()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'ayrixmc-panel',
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: json !== undefined ? JSON.stringify(json) : undefined,
      redirect: as === 'location' ? 'manual' : 'follow',
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    throw new HttpError(502, e.name === 'TimeoutError' ? 'GitHub took too long to answer.' : "Couldn't reach GitHub.");
  }
  if (as === 'location' && res.status >= 300 && res.status < 400) return res.headers.get('location');
  if (!res.ok) {
    let message = '';
    try {
      const body = await res.json();
      message = [body.message, body.errors?.[0]?.message].filter(Boolean).join(': ');
    } catch {}
    if (res.status === 401) throw new HttpError(409, 'GitHub rejected your token. It may have expired, so connect a new one.');
    if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) throw new HttpError(429, 'GitHub is rate limiting you. Try again in a while.');
    if (res.status === 403) throw new HttpError(409, `GitHub said no: ${message || 'your token is missing a permission'}. It needs the repo and workflow permissions.`);
    const error = new HttpError(res.status === 404 ? 404 : res.status === 409 || res.status === 422 ? 409 : 502, res.status === 404 ? "GitHub can't find that, or your token can't see it." : `GitHub: ${message || res.status}`);
    error.github = res.status;
    throw error;
  }
  if (as === 'text') return res.text();
  if (as === 'buffer') {
    if (Number(res.headers.get('content-length')) > 60_000_000) throw new HttpError(413, 'This repository is too big to search here.');
    return Buffer.from(await res.arrayBuffer());
  }
  if (as === 'none' || res.status === 204) return null;
  return res.json();
}

export async function account() {
  const saved = await getJSON('settings:github');
  return saved ? { connected: true, login: saved.login } : { connected: false };
}

export async function connect(token) {
  const value = str(token, 400).trim();
  if (!value) throw new HttpError(400, 'Paste your GitHub token.');
  const user = await gh(value, '/user');
  await setJSON('settings:github', { login: user.login, token: encrypt(value) });
  return { connected: true, login: user.login };
}

export const disconnect = () => one(['DEL', 'settings:github']);

export async function token() {
  const saved = await getJSON('settings:github');
  if (!saved) throw new HttpError(409, 'Connect your GitHub account first.');
  return decrypt(saved.token, 'GitHub token');
}

const repoPath = (repo) => {
  if (!/^[\w.-]+\/[\w.-]+$/.test(String(repo || ''))) throw new HttpError(400, 'Pick a repository first.');
  return `/repos/${repo}`;
};
const refPath = (branch) => String(branch || '').split('/').map(encodeURIComponent).join('/');

export async function repos(t) {
  const all = [];
  for (let page = 1; page <= 5; page++) {
    const r = await gh(t, `/user/repos?per_page=100&sort=pushed&page=${page}`);
    all.push(...r.map((x) => ({ name: x.full_name, branch: x.default_branch, private: x.private, language: x.language, pushedAt: x.pushed_at })));
    if (r.length < 100) break;
  }
  return all;
}

export const branches = async (t, repo) => (await gh(t, `${repoPath(repo)}/branches?per_page=100`)).map((b) => b.name);

const head = async (t, repo, branch) => (await gh(t, `${repoPath(repo)}/git/ref/heads/${refPath(branch)}`)).object.sha;

export async function tree(t, repo, branch) {
  const sha = await head(t, repo, branch);
  const commit = await gh(t, `${repoPath(repo)}/git/commits/${sha}`);
  const r = await gh(t, `${repoPath(repo)}/git/trees/${commit.tree.sha}?recursive=1`);
  return { head: sha, truncated: Boolean(r.truncated), files: r.tree.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, sha: e.sha, size: e.size || 0 })) };
}

export async function blob(t, repo, sha) {
  if (!/^[0-9a-f]{40,64}$/.test(String(sha))) throw new HttpError(400, 'Pick a file first.');
  const r = await gh(t, `${repoPath(repo)}/git/blobs/${sha}`);
  if (r.size > 2_000_000) throw new HttpError(413, 'That file is over 2 MB.');
  const buf = Buffer.from(r.content, 'base64');
  if (buf.includes(0)) throw new HttpError(415, "That's a binary file, so it can't be edited here.");
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf);
  } catch {
    throw new HttpError(415, "That file isn't UTF-8 text.");
  }
}

export async function commit(t, repo, branch, baseSha, message, changes) {
  const list = (Array.isArray(changes) ? changes : []).slice(0, 300);
  if (!list.length) throw new HttpError(400, 'There is nothing to commit.');
  for (const c of list) {
    if (!c.path || /^\/|\/$|(^|\/)\.{1,2}(\/|$)|\/\//.test(c.path)) throw new HttpError(400, `"${str(c.path, 100)}" isn't a valid file path.`);
  }
  const current = await head(t, repo, branch);
  const parent = await gh(t, `${repoPath(repo)}/git/commits/${current}`);
  if (baseSha) {
    const latest = await gh(t, `${repoPath(repo)}/git/trees/${parent.tree.sha}?recursive=1`);
    const shas = new Map(latest.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));
    const clash = list.find((c) => (shas.get(c.path) || '') !== (c.ref || ''));
    if (clash && !(latest.truncated && current === baseSha)) throw new HttpError(412, `${clash.path} changed on GitHub since you opened it. Copy your version somewhere, reload the files, undo your change, then redo it on the new version.`);
  }
  const next = await gh(t, `${repoPath(repo)}/git/trees`, {
    method: 'POST',
    json: { base_tree: parent.tree.sha, tree: list.map((c) => ({ path: c.path, mode: c.path.split('/').pop() === 'gradlew' ? '100755' : '100644', type: 'blob', ...(c.delete ? { sha: null } : { content: String(c.content ?? '') }) })) },
  });
  const made = await gh(t, `${repoPath(repo)}/git/commits`, { method: 'POST', json: { message: str(message, 500).trim() || 'Update files', tree: next.sha, parents: [current] } });
  try {
    await gh(t, `${repoPath(repo)}/git/refs/heads/${refPath(branch)}`, { method: 'PATCH', json: { sha: made.sha, force: false } });
  } catch (e) {
    if (e.github === 422) throw new HttpError(412, 'Someone pushed at the same moment. Try the commit again.');
    throw e;
  }
  return made.sha;
}

export async function createPlugin(t, b) {
  const { files } = pluginFiles(b);
  const repo = await gh(t, '/user/repos', { method: 'POST', json: { name: b.name, private: true, auto_init: true, description: str(b.description, 300) } });
  let sha;
  for (let i = 0; i < 6 && !sha; i++) {
    try { sha = await head(t, repo.full_name, repo.default_branch); } catch (e) { if (i === 5) throw e; await sleep(700); }
  }
  await commit(t, repo.full_name, repo.default_branch, sha, 'Set up plugin project', Object.entries(files).map(([path, content]) => ({ path, content })));
  return { name: repo.full_name, branch: repo.default_branch };
}

export async function runs(t, repo, branch) {
  const r = await gh(t, `${repoPath(repo)}/actions/runs?branch=${encodeURIComponent(branch)}&per_page=12`);
  return r.workflow_runs.map((x) => ({ id: x.id, title: x.display_title || x.head_commit?.message || x.name, workflow: x.name, status: x.status, conclusion: x.conclusion, sha: x.head_sha, url: x.html_url, createdAt: Date.parse(x.created_at), updatedAt: Date.parse(x.updated_at) }));
}

export const addWorkflow = (t, repo, branch, java) => commit(t, repo, branch, null, 'Add build workflow', [{ path: WORKFLOW, content: workflow([17, 21, 25].includes(Number(java)) ? Number(java) : 25) }]);

export async function build(t, repo, branch) {
  const { workflows } = await gh(t, `${repoPath(repo)}/actions/workflows?per_page=100`);
  const active = workflows.filter((w) => w.state === 'active');
  const target = active.find((w) => w.path === WORKFLOW) || active.find((w) => /build/i.test(w.name + w.path)) || active[0];
  if (!target) throw new HttpError(409, 'This repository has no build set up yet.');
  try {
    await gh(t, `${repoPath(repo)}/actions/workflows/${target.id}/dispatches`, { method: 'POST', json: { ref: branch }, as: 'none' });
  } catch (e) {
    if (e.github === 422) throw new HttpError(409, `"${target.name}" can't be started by hand. It runs when you commit, or add workflow_dispatch to ${target.path}.`);
    throw e;
  }
}

export async function runDetails(t, repo, id) {
  const run = Number(id);
  if (!Number.isSafeInteger(run)) throw new HttpError(400, 'Pick a build first.');
  const [{ artifacts }, { jobs }] = await Promise.all([gh(t, `${repoPath(repo)}/actions/runs/${run}/artifacts`), gh(t, `${repoPath(repo)}/actions/runs/${run}/jobs`)]);
  const failed = jobs.find((j) => j.conclusion === 'failure');
  let log = '';
  if (failed) {
    try {
      const lines = (await gh(t, `${repoPath(repo)}/actions/jobs/${failed.id}/logs`, { as: 'text' })).split('\n').map((l) => l.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z /, '').replace(/\x1b\[[0-9;]*m/g, ''));
      const first = lines.findIndex((l) => /(^e: |error:|FAILURE:|ERROR|What went wrong)/.test(l));
      const start = first < 0 ? Math.max(0, lines.length - 150) : Math.max(0, first - 3);
      log = lines.slice(start, start + 150).join('\n').slice(0, 30000);
    } catch {}
  }
  return {
    artifacts: artifacts.filter((a) => !a.expired).map((a) => ({ id: a.id, name: a.name, size: a.size_in_bytes })),
    steps: jobs.flatMap((j) => (j.steps || []).map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion }))),
    log,
  };
}

export async function artifactUrl(t, repo, id) {
  if (!Number.isSafeInteger(Number(id))) throw new HttpError(400, 'Pick a build first.');
  const url = await gh(t, `${repoPath(repo)}/actions/artifacts/${Number(id)}/zip`, { as: 'location' });
  if (!url) throw new HttpError(502, "GitHub didn't give a download link. Try again.");
  return url;
}

const sources = new Map();

function untar(buf) {
  const files = [];
  const text = (at, length) => buf.toString('utf8', at, at + length).replace(/\0[\s\S]*$/, '');
  let longName = '';
  for (let at = 0; at + 512 <= buf.length && buf[at];) {
    const size = parseInt(text(at + 124, 12).trim(), 8) || 0;
    const type = String.fromCharCode(buf[at + 156]);
    const body = buf.subarray(at + 512, at + 512 + size);
    if (type === 'x') longName = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1] || '';
    else if (type !== 'g') {
      const prefix = text(at + 345, 155);
      const name = longName || (prefix ? `${prefix}/${text(at, 100)}` : text(at, 100));
      longName = '';
      if ((type === '0' || type === '\0') && size <= 1_000_000 && !body.includes(0)) files.push({ path: name.slice(name.indexOf('/') + 1), text: body.toString('utf8') });
    }
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

export async function search(t, repo, sha, text, matchCase) {
  const query = str(text, 200);
  if (query.trim().length < 2) throw new HttpError(400, 'Type at least 2 characters.');
  if (!/^[0-9a-f]{40,64}$/.test(String(sha))) throw new HttpError(400, 'Reload the files first.');
  const key = `${repo}@${sha}`;
  if (!sources.has(key)) {
    const packed = await gh(t, `${repoPath(repo)}/tarball/${sha}`, { as: 'buffer', timeout: 60000 });
    let files;
    try {
      files = untar(gunzipSync(packed, { maxOutputLength: 200_000_000 }));
    } catch {
      throw new HttpError(413, 'This repository is too big to search here.');
    }
    if (sources.size >= 3) sources.delete(sources.keys().next().value);
    sources.set(key, files);
  }
  const needle = matchCase ? query : query.toLowerCase();
  const results = [];
  for (const file of sources.get(key)) {
    const lines = file.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const column = (matchCase ? lines[i] : lines[i].toLowerCase()).indexOf(needle);
      if (column < 0) continue;
      results.push({ path: file.path, line: i + 1, column: column + 1, text: lines[i].slice(Math.max(0, column - 60), column + 200).trimEnd() });
      if (results.length >= 500) return { results, more: true };
    }
  }
  return { results, more: false };
}