import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Boxes, Pin, Plus } from 'lucide-react';
import { ServerStatus, Workspace, call } from '../../lib/workspaces';
import { usePanel } from '../context';
import { Badge, Button, Empty, Field, IconButton, Input, PageHeader, SearchBox } from '../ui';
import { Dialog, Logo, Select, usePoll } from './shared';

const WorkspaceCard: React.FC<{ ws: Workspace; onPin: () => void }> = ({ ws, onPin }) => {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  usePoll(async () => setStatus((await call<{ status: ServerStatus }>('ping', { id: ws.id })).status), 60000, !!ws.address, `${ws.id}:${ws.address}`);
  const open = ws.tasks.filter((t) => !t.done).length;
  return (
    <div className="relative group">
      <Link to={`/panel/workspaces/${ws.id}`} className="block h-full p-5 rounded-2xl border border-line bg-surface hover:border-white/15 transition-colors">
        <div className="flex items-center gap-3 pr-8">
          <Logo name={ws.name} src={ws.logo || status?.icon} />
          <div className="min-w-0"><p className="text-ink truncate">{ws.name}</p><p className="text-xs text-dim font-mono truncate mt-0.5">{ws.address || 'No address yet'}</p></div>
        </div>
        {ws.description && <p className="mt-4 text-sm text-muted line-clamp-2">{ws.description}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-dim min-h-[22px]">
          {ws.address && (status ? <Badge tone={status.online ? 'good' : 'bad'}>{status.online ? `${status.players!.online} / ${status.players!.max} playing` : 'Offline'}</Badge> : <Badge tone="wait">Checking</Badge>)}
          {ws.repos.length > 0 && <span>{ws.repos.length} plugin{ws.repos.length === 1 ? '' : 's'}</span>}
          {open > 0 && <span>{open} to do</span>}
        </div>
      </Link>
      <span className={`absolute top-4 right-3 ${ws.pinned ? '' : 'lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100'}`}><IconButton label={ws.pinned ? 'Unpin' : 'Pin to top'} onClick={onPin}><Pin size={14} fill={ws.pinned ? 'currentColor' : 'none'} /></IconButton></span>
    </div>
  );
};

const Create: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { draft, onError } = usePanel();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', address: '', description: '', logo: '', panelUrl: '' });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { workspace } = await call<{ workspace: Workspace }>('create', { data: form });
      navigate(`/panel/workspaces/${workspace.id}`);
    } catch (err) {
      onError(err);
      setBusy(false);
    }
  };
  return (
    <Dialog title="New workspace" onClose={onClose} wide>
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
        {draft.projects.length > 0 && (
          <Field label="Copy from a project on your site (optional)" className="sm:col-span-2">
            <Select className="w-full" defaultValue="" onChange={(e) => { const p = draft.projects.find((x) => x.id === e.target.value); if (p) set({ name: p.name, address: p.ip || '', description: p.description, logo: p.logo || '' }); }}><option value="">Start fresh</option>{draft.projects.map((p) => <option key={p.id} value={p.id}>{p.name || 'Untitled'}</option>)}</Select>
          </Field>
        )}
        <Field label="Name"><Input autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="IditiSMP" /></Field>
        <Field label="Domain or IP"><Input value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="play.example.net" spellCheck={false} /></Field>
        <Field label="Panel link (optional)" className="sm:col-span-2"><Input value={form.panelUrl} onChange={(e) => set({ panelUrl: e.target.value })} placeholder="https://panel.example.net" spellCheck={false} /></Field>
        <div className="sm:col-span-2 flex justify-end gap-2 pt-1"><Button type="button" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!form.name.trim()}>Create workspace</Button></div>
      </form>
    </Dialog>
  );
};

export const WorkspacesList: React.FC = () => {
  const { onError } = usePanel();
  const [list, setList] = useState<Workspace[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => { call<{ workspaces: Workspace[] }>('list').then((r) => setList(r.workspaces)).catch((e) => { setFailed(true); onError(e); }); }, [onError]);
  const pin = async (ws: Workspace) => {
    try {
      const { workspace } = await call<{ workspace: Workspace }>('update', { id: ws.id, data: { pinned: !ws.pinned } });
      setList((all) => all!.map((x) => (x.id === ws.id ? workspace : x)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name)));
    } catch (e) {
      onError(e);
    }
  };
  const s = q.toLowerCase();
  const shown = list?.filter((w) => `${w.name} ${w.address} ${w.description}`.toLowerCase().includes(s));
  return (
    <div className="fade-up">
      <PageHeader title="Workspaces" subtitle="One page per server: what its domain shows, live, with your notes and plugins." actions={<Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreating(true)}>New workspace</Button>} />
      {list && list.length > 6 && <div className="mb-4"><SearchBox value={q} onChange={setQ} placeholder="Search workspaces" /></div>}
      {failed ? <p className="py-16 text-center text-sm text-dim">Couldn't load your workspaces. Refresh to try again.</p> : !shown ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-36 rounded-2xl bg-surface animate-pulse" />)}</div>
      ) : list!.length === 0 ? (
        <Empty icon={<Boxes size={18} />} title="No workspaces yet" text="Add a server like IditiSMP and everything you need for it lives on one page." action={<Button variant="primary" icon={<Plus size={15} />} onClick={() => setCreating(true)}>Add your first</Button>} />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{shown.map((w) => <WorkspaceCard key={w.id} ws={w} onPin={() => pin(w)} />)}{!shown.length && <p className="text-sm text-dim">Nothing matches that.</p>}</div>
      )}
      {creating && <Create onClose={() => setCreating(false)} />}
    </div>
  );
};
