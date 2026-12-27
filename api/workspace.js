import { handle, send, readBody, requireAuth, log, HttpError } from './_lib.js';
import * as store from '../backend/workspaces.js';
import * as github from '../backend/github.js';
import { ping } from '../backend/minecraft.js';
import { inspect } from '../backend/domain.js';
import { clearLog, readLog, trackDomain, trackStatus } from '../backend/tracker.js';

const repo = (fn) => async (b) => fn(await github.token(), b);

const withAddress = async (id) => {
  const ws = await store.load(id);
  if (!ws.address) throw new HttpError(400, 'Add an address to this workspace first.');
  return ws;
};

const actions = {
  list: async () => ({ workspaces: await store.list() }),
  get: async (b) => ({ workspace: store.publicView(await store.load(b.id)) }),
  create: async (b) => {
    const workspace = await store.create(b.data || {});
    await log('workspace', `Created the ${workspace.name} workspace`);
    return { workspace };
  },
  update: async (b) => ({ workspace: await store.update(b.id, b.data || {}) }),
  remove: async (b) => {
    const ws = await store.remove(b.id);
    await log('workspace', `Deleted the ${ws.name} workspace`);
    return {};
  },

  ping: async (b) => {
    const ws = await withAddress(b.id);
    const status = await ping(ws.address);
    await trackStatus(ws.id, ws.address, status);
    return { status, ...(b.log ? { log: await readLog(ws.id) } : {}) };
  },
  domain: async (b) => {
    const ws = await withAddress(b.id);
    const domain = await inspect(ws.address);
    await trackDomain(ws.id, domain);
    return { domain };
  },
  clearLog: async (b) => (await clearLog((await store.load(b.id)).id), {}),

  notes: async (b) => ({ notes: await store.notes(b.id) }),
  saveNote: async (b) => ({ note: await store.saveNote(b.id, b.note || {}) }),
  deleteNote: async (b) => (await store.deleteNote(b.id, b.noteId), {}),

  github: async () => github.account(),
  githubConnect: async (b) => github.connect(b.token),
  githubDisconnect: async () => (await github.disconnect(), {}),
  repos: repo(async (t) => ({ repos: await github.repos(t) })),
  branches: repo(async (t, b) => ({ branches: await github.branches(t, b.repo) })),
  tree: repo((t, b) => github.tree(t, b.repo, b.branch)),
  blob: repo(async (t, b) => ({ content: await github.blob(t, b.repo, b.sha) })),
  search: repo((t, b) => github.search(t, b.repo, b.head, b.text, b.matchCase)),
  commit: repo(async (t, b) => ({ sha: await github.commit(t, b.repo, b.branch, b.base, b.message, b.changes) })),
  createPlugin: repo(async (t, b) => ({ repo: await github.createPlugin(t, b) })),
  addWorkflow: repo(async (t, b) => ({ sha: await github.addWorkflow(t, b.repo, b.branch, b.java) })),
  runs: repo(async (t, b) => ({ runs: await github.runs(t, b.repo, b.branch) })),
  build: repo(async (t, b) => (await github.build(t, b.repo, b.branch), {})),
  run: repo((t, b) => github.runDetails(t, b.repo, b.run)),
  artifact: repo(async (t, b) => ({ url: await github.artifactUrl(t, b.repo, b.artifact) })),
};

export default handle({
  POST: async (req, res) => {
    requireAuth(req);
    const body = await readBody(req);
    if (!Object.hasOwn(actions, body.do)) throw new HttpError(400, 'Unknown action.');
    send(res, 200, { ok: true, ...(await actions[body.do](body)) });
  },
});