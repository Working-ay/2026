import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Download, ExternalLink, FilePlus, Folder, GitCommitHorizontal, Github, Hammer, Loader2, Pencil, Plus, RefreshCw, Trash2, Undo2, X } from 'lucide-react';
import { ApiError, timeAgo } from '../../lib/api';
import { WorkspaceRepo, bytes, call } from '../../lib/workspaces';
import { usePanel } from '../context';
import { Badge, Button, Card, ConfirmButton, Field, IconButton, Input, Segmented, TextArea, useToast } from '../ui';
import { OpenFile, buffers, changed, getScope, useBuffers } from './buffers';
import { Dialog, Select, usePoll, useWorkspace } from './shared';

const Editor = lazy(() => import('./Editor'));

interface RepoFile { path: string; sha: string; size: number }
interface Tree { head: string; truncated: boolean; files: RepoFile[] }
interface Run { id: number; title: string; workflow: string; status: string; conclusion: string | null; url: string; createdAt: number; updatedAt: number }
interface RunDetails { artifacts: { id: number; name: string; size: number }[]; steps: { name: string; status: string; conclusion: string | null }[]; log: string }

const TOKEN_LINK = 'https://github.com/settings/tokens/new?scopes=repo,workflow&description=AyrixMC%20panel';

const Connect: React.FC<{ onDone: (login: string) => void }> = ({ onDone }) => {
  const { onError } = usePanel();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      onDone((await call<{ login: string }>('githubConnect', { token })).login);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-6 max-w-xl mx-auto">
      <Github size={20} className="text-muted" />
      <h2 className="mt-4 font-serif text-2xl">Connect GitHub</h2>
      <p className="mt-2 text-sm text-muted leading-relaxed">Your plugin code lives in GitHub, and GitHub builds the jars for you. You only connect once for all workspaces.</p>
      <ol className="mt-4 space-y-1.5 text-sm text-muted list-decimal pl-5">
        <li><a href={TOKEN_LINK} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-2 decoration-dim">Open GitHub's token page</a>. The right boxes (repo and workflow) are already ticked.</li>
        <li>Pick an expiry, press Generate token, and copy it.</li>
        <li>Paste it here.</li>
      </ol>
      <form onSubmit={submit} className="mt-5 flex gap-2">
        <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_…" autoComplete="off" aria-label="GitHub token" />
        <Button variant="primary" loading={busy} disabled={!token.trim()}>Connect</Button>
      </form>
      <p className="mt-3 text-xs text-dim">Stored encrypted. It's never sent back to the browser.</p>
    </Card>
  );
};

const AddRepo: React.FC<{ onAdd: (r: WorkspaceRepo) => Promise<void>; onClose: () => void; existing: string[] }> = ({ onAdd, onClose, existing }) => {
  const { onError } = usePanel();
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [repos, setRepos] = useState<{ name: string; branch: string; private: boolean; language: string | null; pushedAt: string }[] | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState({ name: '', pkg: 'cc.ayrixmc.', mc: '26.2', language: 'java' as 'java' | 'kotlin' });

  useEffect(() => {
    call('repos').then((r) => setRepos(r.repos)).catch((e) => { setRepos([]); onError(e); });
  }, [onError]);

  const add = async (r: WorkspaceRepo) => {
    setBusy(r.name);
    await onAdd(r);
    setBusy('');
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('new');
    try {
      const { repo } = await call('createPlugin', form);
      await onAdd(repo);
    } catch (err) {
      onError(err);
    } finally {
      setBusy('');
    }
  };

  const setName = (name: string) => setForm((f) => {
    const auto = (n: string) => `cc.ayrixmc.${n.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    return { ...f, name, pkg: f.pkg === auto(f.name) ? auto(name) : f.pkg };
  });

  return (
    <Dialog title="Add a plugin" onClose={onClose} wide>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'existing', label: 'From my GitHub' }, { value: 'new', label: 'Start a new one' }]} />
      {mode === 'existing' ? (
        <div className="mt-4">
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your repositories" aria-label="Search repositories" />
          <ul className="mt-3 max-h-80 overflow-y-auto divide-y divide-line rounded-xl border border-line">
            {repos === null && <li className="p-6 text-center"><Loader2 size={16} className="animate-spin inline text-dim" /></li>}
            {repos?.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => (
              <li key={r.name}>
                <button disabled={!!busy || existing.includes(r.name)} onClick={() => add({ name: r.name, branch: r.branch })} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03] disabled:opacity-40">
                  <span className="flex-1 min-w-0"><span className="block text-sm text-ink truncate">{r.name}</span><span className="block text-xs text-dim mt-0.5">{[r.private ? 'Private' : 'Public', r.language, `pushed ${timeAgo(Date.parse(r.pushedAt))}`].filter(Boolean).join(' · ')}</span></span>
                  {busy === r.name ? <Loader2 size={14} className="animate-spin" /> : existing.includes(r.name) ? <Check size={14} /> : <Plus size={14} className="text-dim" />}
                </button>
              </li>
            ))}
            {repos?.length === 0 && <li className="p-6 text-center text-sm text-dim">No repositories found.</li>}
          </ul>
        </div>
      ) : (
        <form onSubmit={create} className="mt-5 grid sm:grid-cols-2 gap-4">
          <Field label="Plugin name" hint="Letters and numbers, starting with a capital"><Input autoFocus value={form.name} onChange={(e) => setName(e.target.value)} placeholder="ShardBoost" spellCheck={false} /></Field>
          <Field label="Minecraft version"><Input value={form.mc} onChange={(e) => setForm({ ...form, mc: e.target.value })} placeholder="26.2" /></Field>
          <Field label="Package"><Input value={form.pkg} onChange={(e) => setForm({ ...form, pkg: e.target.value })} className="font-mono" spellCheck={false} /></Field>
          <div><span className="block text-xs text-muted mb-1.5">Language</span><Segmented value={form.language} onChange={(language) => setForm({ ...form, language })} options={[{ value: 'java', label: 'Java' }, { value: 'kotlin', label: 'Kotlin' }]} /></div>
          <div className="sm:col-span-2 flex items-center justify-between gap-4 pt-1">
            <p className="text-xs text-dim">Makes a private repository with a Paper plugin that builds straight away.</p>
            <Button variant="primary" loading={busy === 'new'} disabled={!form.name.trim()}>Create</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
};

const Builds: React.FC<{ repo: WorkspaceRepo; hasWorkflow: boolean; onChanged: () => void; pulse: number; unsaved: boolean }> = ({ repo, hasWorkflow, onChanged, pulse, unsaved }) => {
  const { tab } = useWorkspace();
  const { onError } = usePanel();
  const toast = useToast();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [details, setDetails] = useState<{ id: number; data: RunDetails } | null>(null);
  const [getting, setGetting] = useState(0);
  const [java, setJava] = useState('25');
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(0);
  const target = { repo: repo.name, branch: repo.branch };

  useEffect(() => { if (pulse) setUntil(Date.now() + 60000); }, [pulse]);
  const working = runs?.some((r) => r.status !== 'completed') || Date.now() < until;

  usePoll(async () => {
    try {
      const r = await call<{ runs: Run[] }>('runs', target);
      setRuns(r.runs);
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }, working ? 5000 : 60000, tab === 'code' && hasWorkflow, `${repo.name}/${repo.branch}/${pulse}`);

  const opened = runs?.find((r) => r.id === open);
  const stamp = opened ? `${opened.id}:${opened.status}:${opened.status === 'completed' ? '' : opened.updatedAt}` : '';
  useEffect(() => {
    if (!stamp || !open) return;
    let stale = false;
    call<RunDetails>('run', { ...target, run: open }).then((data) => { if (!stale) setDetails({ id: open, data }); }).catch((e) => { if (!stale) onError(e); });
    return () => { stale = true; };
  }, [stamp, repo.name]);

  const build = async () => {
    setBusy(true);
    try {
      await call('build', target);
      setUntil(Date.now() + 60000);
      toast('Build started. It usually takes a minute or two.');
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const download = async (artifact: number) => {
    setGetting(artifact);
    try {
      window.location.assign((await call<{ url: string }>('artifact', { repo: repo.name, artifact })).url);
    } catch (e) {
      onError(e);
    } finally {
      setGetting(0);
    }
  };

  const setup = async () => {
    setBusy(true);
    try {
      await call('addWorkflow', { ...target, java });
      toast('Build set up. The first one is running.');
      onChanged();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  if (!hasWorkflow) {
    return (
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1"><p className="text-sm text-ink">Builds aren't set up here yet</p><p className="mt-0.5 text-xs text-dim">This adds one file so GitHub builds your jar on every commit. Works with Gradle and Maven.</p></div>
        <Select value={java} onChange={(e) => setJava(e.target.value)} aria-label="Java version"><option value="25">Java 25 (26.x)</option><option value="21">Java 21 (1.20.5 – 1.21)</option><option value="17">Java 17 (older)</option></Select>
        <Button variant="primary" loading={busy} onClick={setup}>Set up builds</Button>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-3 pl-4 border-b border-line">
        <p className="text-sm text-ink">Builds {unsaved && <span className="text-xs text-dim ml-2">Commit first to include your changes</span>}</p>
        <Button size="sm" icon={<Hammer size={13} />} loading={busy} onClick={build}>Build now</Button>
      </div>
      {error && <p className="px-4 py-3 text-sm text-muted border-b border-line">{error}</p>}
      {runs?.length === 0 && <p className="p-6 text-center text-sm text-dim">No builds yet. Commit something or press Build now.</p>}
      {!runs && !error && <div className="h-16 animate-pulse bg-raised/40" />}
      <ul className="divide-y divide-line">
        {runs?.slice(0, 6).map((r) => {
          const done = r.status === 'completed';
          const good = r.conclusion === 'success';
          const d = details?.id === r.id ? details.data : null;
          return (
            <li key={r.id}>
              <button onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.02]">
                <ChevronRight size={14} className={`text-dim transition-transform shrink-0 ${open === r.id ? 'rotate-90' : ''}`} />
                <span className="flex-1 min-w-0"><span className="block text-sm text-ink truncate">{r.title}</span><span className="block text-xs text-dim mt-0.5">{r.workflow} · {timeAgo(r.createdAt)}</span></span>
                <Badge tone={!done ? 'wait' : good ? 'good' : 'bad'}>{!done ? (r.status === 'queued' ? 'Queued' : 'Building') : good ? 'Built' : r.conclusion === 'cancelled' ? 'Cancelled' : 'Failed'}</Badge>
              </button>
              {open === r.id && (
                <div className="px-4 pb-4 pl-11 space-y-3">
                  {!d ? <p className="text-xs text-dim">Loading…</p> : (
                    <>
                      {!done && <p className="text-xs text-muted">{d.steps.find((s) => s.status === 'in_progress')?.name || 'Waiting for a machine'}…</p>}
                      {done && good && d.artifacts.map((a) => (
                        <div key={a.id} className="flex items-center gap-3 text-sm"><span className="flex-1 truncate text-muted">{a.name} <span className="text-dim text-xs">{bytes(a.size)}</span></span><Button size="sm" variant="primary" icon={<Download size={13} />} loading={getting === a.id} onClick={() => download(a.id)}>Download jar</Button></div>
                      ))}
                      {done && good && !d.artifacts.length && <p className="text-xs text-dim">This build didn't keep any files, or they've expired.</p>}
                      {d.log && <pre className="max-h-72 overflow-auto p-3 rounded-xl bg-bg border border-line text-xs font-mono text-rose-200 whitespace-pre-wrap break-words">{d.log}</pre>}
                    </>
                  )}
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-dim hover:text-ink">Open on GitHub <ExternalLink size={11} /></a>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
};

type Node = { name: string; path: string; children?: Node[] };

function nest(paths: string[]): Node[] {
  const root: Node = { name: '', path: '', children: [] };
  const dirs = new Map([['', root]]);
  for (const path of paths) {
    const parts = path.split('/');
    let parent = root;
    parts.forEach((name, i) => {
      const full = parts.slice(0, i + 1).join('/');
      if (i === parts.length - 1) return parent.children!.push({ name, path: full });
      let next = dirs.get(full);
      if (!next) {
        next = { name, path: full, children: [] };
        dirs.set(full, next);
        parent.children!.push(next);
      }
      parent = next;
    });
  }
  const tidy = (n: Node): Node => {
    if (!n.children) return n;
    let node = n;
    while (node.path && node.children!.length === 1 && node.children![0].children) node = { ...node.children![0], name: `${node.name}/${node.children![0].name}` };
    return { ...node, children: node.children!.map(tidy).sort((a, b) => Number(!a.children) - Number(!b.children) || a.name.localeCompare(b.name)) };
  };
  return tidy(root).children!;
}

const Repo: React.FC<{ repo: WorkspaceRepo }> = ({ repo }) => {
  const { ws, save } = useWorkspace();
  const { onError } = usePanel();
  const toast = useToast();
  const target = { repo: repo.name, branch: repo.branch };
  const scope = `code-${ws.id}-${repo.name}-${repo.branch}`;
  const { files: buffered, active } = useBuffers(scope);
  const [tree, setTree] = useState<Tree | null>(null);
  const [error, setError] = useState('');
  const [branches, setBranches] = useState<string[]>([repo.branch]);
  const [q, setQ] = useState('');
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [ask, setAsk] = useState<{ kind: 'new' | 'rename'; path: string } | { kind: 'commit' } | null>(null);
  const [answer, setAnswer] = useState('');
  const [pulse, setPulse] = useState(0);
  const treeRef = useRef<Tree | null>(null);
  treeRef.current = tree;

  const load = useCallback(async () => {
    setError('');
    try {
      const t = await call<Tree>('tree', { repo: repo.name, branch: repo.branch });
      setTree(t);
      const now = getScope(scope);
      const shas = new Map(t.files.map((f) => [f.path, f.sha]));
      buffers.replace(scope, now.files.filter((f) => changed(f) || shas.get(f.path) === f.ref), now.active);
      return t;
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 401) onError(e);
      setError(e.message);
      return null;
    }
  }, [repo.name, repo.branch, scope, onError]);

  useEffect(() => {
    load();
    call<{ branches: string[] }>('branches', { repo: repo.name }).then((r) => setBranches([...new Set([repo.branch, ...r.branches])])).catch(() => {});
  }, [load, repo.name, repo.branch]);

  const edits = buffered.filter(changed);
  const tabs = buffered.filter((f) => f.open && !f.deleted);
  const file = tabs.find((f) => f.path === active) || null;
  const marks = useMemo(() => new Map(edits.map((f) => [f.path, f.deleted ? 'D' : f.original === null ? 'A' : 'M'])), [edits]);
  const paths = useMemo(() => {
    const all = new Set([...(tree?.files.map((f) => f.path) || []), ...edits.map((f) => f.path)]);
    return [...all].filter((p) => p.toLowerCase().includes(q.toLowerCase()));
  }, [tree, edits, q]);
  const nodes = useMemo(() => nest(paths), [paths]);

  const fetchFile = async (path: string): Promise<OpenFile | null> => {
    const entry = treeRef.current?.files.find((f) => f.path === path);
    if (!entry) return null;
    const { content } = await call<{ content: string }>('blob', { repo: repo.name, sha: entry.sha });
    const bom = content.startsWith('\uFEFF');
    const text = bom ? content.slice(1) : content;
    return { path, original: text, value: text, ref: entry.sha, bom, open: true };
  };

  const openFile = async (path: string) => {
    if (busy) return;
    const existing = getScope(scope).files.find((f) => f.path === path);
    if (existing?.deleted) return;
    if (existing) { buffers.patch(scope, path, { open: true }); return buffers.focus(scope, path); }
    setBusy(path);
    try {
      const f = await fetchFile(path);
      if (f) buffers.put(scope, f);
    } catch (e) {
      onError(e);
    } finally {
      setBusy('');
    }
  };

  const close = (path: string) => {
    const f = getScope(scope).files.find((x) => x.path === path)!;
    if (!changed(f)) return buffers.drop(scope, path);
    const at = tabs.findIndex((x) => x.path === path);
    buffers.patch(scope, path, { open: false });
    if (active === path) buffers.focus(scope, (tabs[at + 1] || tabs[at - 1])?.path || null);
  };

  const undo = (path: string) => {
    const f = getScope(scope).files.find((x) => x.path === path);
    if (!f) return;
    const latest = tree?.files.find((x) => x.path === path)?.sha;
    if (f.original === null || f.ref !== latest) buffers.drop(scope, path);
    else if (f.open) buffers.patch(scope, path, { value: f.original, deleted: false });
    else buffers.drop(scope, path);
  };

  const remove = async (path: string) => {
    const f = getScope(scope).files.find((x) => x.path === path);
    if (f?.original === null) return buffers.drop(scope, path);
    const entry = tree?.files.find((x) => x.path === path);
    if (!entry) return;
    if (active === path) close(path);
    buffers.put(scope, { path, original: f?.original ?? '', value: f?.original ?? '', ref: entry.sha, deleted: true, open: false, bom: f?.bom }, false);
  };

  const exists = (path: string) => {
    const f = getScope(scope).files.find((x) => x.path === path);
    return f ? !f.deleted : Boolean(tree?.files.some((x) => x.path === path));
  };

  const submitName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ask || ask.kind === 'commit') return;
    const path = answer.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!path || path.endsWith('/') || /(^|\/)\.{1,2}(\/|$)|\/\//.test(path)) return toast('Type a file path like src/main/java/Example.java', 'error');
    if (path === ask.path && ask.kind === 'rename') return setAsk(null);
    if (exists(path)) return toast('That file already exists', 'error');
    setBusy('name');
    try {
      const revived = getScope(scope).files.find((x) => x.path === path && x.deleted);
      const put = (value: string, bom?: boolean) => buffers.put(scope, revived ? { ...revived, original: revived.original || null, value, deleted: false, open: true, bom } : { path, original: null, value, ref: '', open: true, bom });
      if (ask.kind === 'new') put('');
      else {
        const current = getScope(scope).files.find((x) => x.path === ask.path) || (await fetchFile(ask.path));
        if (!current) return;
        await remove(ask.path);
        put(current.value, current.bom);
      }
      setAsk(null);
    } catch (err) {
      onError(err);
    } finally {
      setBusy('');
    }
  };

  const commit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tree || busy) return;
    const sent = edits.map((f) => ({ ...f }));
    setBusy('commit');
    try {
      await call('commit', { ...target, base: tree.head, message: answer, changes: sent.map((f) => (f.deleted ? { path: f.path, ref: f.ref, delete: true } : { path: f.path, ref: f.ref, content: (f.bom ? '\uFEFF' : '') + f.value })) });
      const t = await call<Tree>('tree', target).catch(() => null);
      const shas = new Map<string, string>((t || tree).files.map((f: RepoFile) => [f.path, f.sha]));
      const now = getScope(scope);
      const next = now.files.flatMap((f) => {
        const s = sent.find((x) => x.path === f.path);
        if (!s) return [f];
        if (s.deleted) return f.deleted ? [] : [f];
        const saved = { ...f, original: s.value, ref: shas.get(f.path) || f.ref };
        return saved.open || changed(saved) ? [saved] : [];
      });
      buffers.replace(scope, next, now.active);
      if (t) setTree(t);
      else load();
      setAsk(null);
      setPulse((n) => n + 1);
      toast(`Committed ${sent.length} file${sent.length === 1 ? '' : 's'} to ${repo.branch}`);
    } catch (err) {
      onError(err);
    } finally {
      setBusy('');
    }
  };

  const switchBranch = (branch: string) => save({ repos: ws.repos.map((r) => (r.name === repo.name ? { ...r, branch } : r)) });
  const startCommit = () => { if (edits.length) { setAnswer(''); setAsk({ kind: 'commit' }); } };

  const render = (list: Node[], depth: number): React.ReactNode =>
    list.map((n) => {
      const pad = { paddingLeft: 12 + depth * 14 };
      if (n.children) {
        const shut = folded.has(n.path) && !q;
        return (
          <li key={`d:${n.path}`}>
            <button style={pad} aria-expanded={!shut} onClick={() => setFolded((s) => { const next = new Set(s); next.has(n.path) ? next.delete(n.path) : next.add(n.path); return next; })} className="w-full flex items-center gap-1.5 pr-2 py-1.5 text-left text-[13px] text-muted hover:text-ink">
              <ChevronRight size={12} className={`shrink-0 transition-transform ${shut ? '' : 'rotate-90'}`} /><Folder size={13} className="shrink-0 text-dim" /><span className="truncate">{n.name}</span>
            </button>
            {!shut && <ul>{render(n.children, depth + 1)}</ul>}
          </li>
        );
      }
      const mark = marks.get(n.path);
      return (
        <li key={n.path} className={`group flex items-center pr-1 ${active === n.path ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}>
          <button style={{ paddingLeft: pad.paddingLeft + 18 }} onClick={() => openFile(n.path)} className={`flex-1 min-w-0 flex items-center gap-2 py-1.5 text-left text-[13px] ${mark === 'D' ? 'line-through text-dim' : 'text-ink'}`}>
            <span className="truncate">{n.name}</span>
            {busy === n.path && <Loader2 size={11} className="animate-spin shrink-0" />}
            {mark && <span className={`ml-auto text-[10px] font-mono ${mark === 'A' ? 'text-emerald-300' : mark === 'D' ? 'text-rose-300' : 'text-amber-200'}`}>{mark}</span>}
          </button>
          <span className="flex lg:hidden lg:group-hover:flex lg:group-focus-within:flex shrink-0">
            {mark && <IconButton label={`Undo changes to ${n.path}`} onClick={() => undo(n.path)} className="!w-6 !h-7"><Undo2 size={12} /></IconButton>}
            {mark !== 'D' && <IconButton label={`Rename ${n.path}`} onClick={() => { setAnswer(n.path); setAsk({ kind: 'rename', path: n.path }); }} className="!w-6 !h-7"><Pencil size={12} /></IconButton>}
            {mark !== 'D' && <IconButton label={`Delete ${n.path}`} onClick={() => remove(n.path)} className="!w-6 !h-7"><Trash2 size={12} /></IconButton>}
          </span>
        </li>
      );
    });

  return (
    <div className="space-y-3">
      <div className="grid lg:grid-cols-[280px_1fr] gap-3">
        <Card className={`overflow-hidden flex-col lg:h-[70vh] ${file ? 'hidden lg:flex' : 'flex'}`}>
          <div className="p-2.5 border-b border-line space-y-2">
            <Select value={repo.branch} onChange={(e) => switchBranch(e.target.value)} aria-label="Branch" className="w-full !py-1.5 text-xs">{branches.map((b) => <option key={b}>{b}</option>)}</Select>
            <div className="flex items-center gap-1">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a file" aria-label="Find a file" className="!py-1.5 text-xs" />
              <IconButton label="New file" onClick={() => { setAnswer(active?.includes('/') ? active.slice(0, active.lastIndexOf('/') + 1) : ''); setAsk({ kind: 'new', path: '' }); }}><FilePlus size={14} /></IconButton>
              <IconButton label="Reload from GitHub" onClick={load}><RefreshCw size={13} /></IconButton>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto py-1.5 min-h-[200px]">
            {error ? <p className="p-4 text-sm text-muted">{error}</p> : !tree ? <div className="p-3 space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-6 rounded bg-raised animate-pulse" />)}</div> : <ul>{render(nodes, 0)}</ul>}
            {tree?.truncated && <p className="p-3 text-xs text-dim">This repository is huge, so GitHub only listed part of it.</p>}
          </div>
          <div className="p-2.5 border-t border-line">
            <Button variant="primary" className="w-full" icon={<GitCommitHorizontal size={15} />} disabled={!edits.length} onClick={startCommit}>{edits.length ? `Commit ${edits.length} change${edits.length === 1 ? '' : 's'}` : 'No changes'}</Button>
          </div>
        </Card>

        <Card className={`overflow-hidden flex-col h-[70vh] ${file ? 'flex' : 'hidden lg:flex'}`}>
          {file ? (
            <>
              <div className="flex border-b border-line">
                <button onClick={() => buffers.focus(scope, null)} className="lg:hidden p-3 text-muted" aria-label="Back to files"><ArrowLeft size={16} /></button>
                <div role="tablist" className="flex overflow-x-auto no-scrollbar">
                  {tabs.map((f) => (
                    <div key={f.path} className={`shrink-0 flex items-center border-r border-line text-xs ${f.path === active ? 'text-ink bg-white/[0.05]' : 'text-muted'}`}>
                      <button role="tab" aria-selected={f.path === active} title={f.path} onClick={() => buffers.focus(scope, f.path)} className="pl-3.5 py-3 flex items-center gap-2">{f.path.split('/').pop()}{changed(f) && <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />}</button>
                      <button onClick={() => close(f.path)} className="px-2.5 py-3 text-dim hover:text-ink" aria-label={`Close ${f.path}`}><X size={12} /></button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="relative flex-1 min-h-0">
                <Suspense fallback={<div className="p-6 text-sm text-dim">Loading the editor…</div>}>
                  <Editor scope={scope} path={file.path} value={file.value} open={tabs.map((f) => f.path)} onChange={(p, value) => buffers.patch(scope, p, { value })} onSave={startCommit} />
                </Suspense>
              </div>
              <p className="px-4 py-2 border-t border-line text-xs text-dim font-mono truncate">{file.path}</p>
            </>
          ) : <div className="m-auto text-center px-6"><p className="text-sm text-muted">Pick a file to start editing</p><p className="mt-1 text-xs text-dim">Edits stay here until you commit them. Ctrl + S opens the commit box.</p></div>}
        </Card>
      </div>

      {tree && <Builds repo={repo} hasWorkflow={tree.files.some((f) => /^\.github\/workflows\/.+\.ya?ml$/.test(f.path))} onChanged={() => { load(); setPulse((n) => n + 1); }} pulse={pulse} unsaved={edits.length > 0} />}

      {ask && ask.kind !== 'commit' && (
        <Dialog title={ask.kind === 'new' ? 'New file' : 'Rename or move'} onClose={() => setAsk(null)} wide>
          <form onSubmit={submitName}>
            <Field label="Path" hint="Folders are made for you."><Input autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} className="font-mono" spellCheck={false} placeholder="src/main/java/cc/ayrixmc/Example.java" /></Field>
            <div className="mt-5 flex justify-end gap-2"><Button type="button" onClick={() => setAsk(null)}>Cancel</Button><Button variant="primary" loading={busy === 'name'}>{ask.kind === 'new' ? 'Create' : 'Rename'}</Button></div>
          </form>
        </Dialog>
      )}
      {ask?.kind === 'commit' && (
        <Dialog title={`Commit to ${repo.branch}`} onClose={() => setAsk(null)}>
          <form onSubmit={commit}>
            <ul className="max-h-48 overflow-y-auto rounded-xl border border-line divide-y divide-line">
              {edits.map((f) => <li key={f.path} className="flex items-center gap-3 px-3 py-2 text-xs font-mono"><span className="text-muted break-all flex-1">{f.path}</span><span className="text-dim font-sans">{f.deleted ? 'deleted' : f.original === null ? 'new' : 'edited'}</span></li>)}
            </ul>
            <Field label="What changed?" className="mt-4"><TextArea autoFocus rows={2} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Fix shard payout on death" /></Field>
            <div className="mt-5 flex justify-end gap-2"><Button type="button" onClick={() => setAsk(null)}>Cancel</Button><Button variant="primary" loading={busy === 'commit'} disabled={!answer.trim() || !edits.length}>Commit</Button></div>
          </form>
        </Dialog>
      )}
    </div>
  );
};

export const CodeTab: React.FC = () => {
  const { ws, save } = useWorkspace();
  const { onError } = usePanel();
  const [account, setAccount] = useState<{ connected: boolean; login?: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [current, setCurrent] = useState('');
  const repo = ws.repos.find((r) => r.name === current) || ws.repos[0];

  useEffect(() => { call('github').then(setAccount).catch(onError); }, [onError]);

  if (!account) return <div className="h-64 rounded-2xl bg-surface animate-pulse" />;
  if (!account.connected) return <Connect onDone={(login) => setAccount({ connected: true, login })} />;

  const add = async (r: WorkspaceRepo) => {
    if (await save({ repos: [...ws.repos.filter((x) => x.name !== r.name), r] })) { setCurrent(r.name); setAdding(false); }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {ws.repos.map((r) => (
          <button key={r.name} onClick={() => setCurrent(r.name)} aria-pressed={r === repo} title={r.name} className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${r === repo ? 'bg-raised text-ink border-white/15' : 'border-line text-muted hover:text-ink'}`}>{r.name.split('/')[1]}</button>
        ))}
        <Button size="sm" icon={<Plus size={13} />} onClick={() => setAdding(true)}>Add plugin</Button>
        <span className="ml-auto flex items-center gap-1 text-xs text-dim">
          {repo && <ConfirmButton small label={`Remove ${repo.name.split('/')[1]} from this workspace`} icon={<span>Remove from workspace</span>} confirmLabel="— sure? GitHub keeps it" onConfirm={() => save({ repos: ws.repos.filter((r) => r.name !== repo.name) })} />}
          <Github size={13} /> {account.login}
          <ConfirmButton small label="Disconnect GitHub" icon={<X size={13} />} confirmLabel="Disconnect GitHub?" onConfirm={() => call('githubDisconnect').then(() => setAccount({ connected: false })).catch(onError)} />
        </span>
      </div>
      {repo ? <Repo key={`${repo.name}@${repo.branch}`} repo={repo} /> : (
        <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-white/10">
          <p className="text-ink">No plugins here yet</p>
          <p className="mt-1 text-sm text-dim max-w-md mx-auto">Bring in a Java or Kotlin plugin from GitHub, or start a fresh one that already builds.</p>
          <Button variant="primary" className="mt-5" icon={<Plus size={15} />} onClick={() => setAdding(true)}>Add plugin</Button>
        </div>
      )}
      {adding && <AddRepo existing={ws.repos.map((r) => r.name)} onClose={() => setAdding(false)} onAdd={add} />}
    </div>
  );
};
