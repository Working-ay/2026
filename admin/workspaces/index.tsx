import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { LogEvent, ServerStatus, Workspace, call } from '../../lib/workspaces';
import { usePanel } from '../context';
import { Badge } from '../ui';
import { CodeTab } from './Code';
import { HomeTab } from './Home';
import { WorkspacesList } from './List';
import { NotesTab } from './Notes';
import { SettingsTab } from './Settings';
import { Logo, WorkspaceContext, usePoll } from './shared';
import { useLeaveGuard } from './buffers';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'code', label: 'Code' },
  { id: 'notes', label: 'Notes' },
  { id: 'settings', label: 'Settings' },
];

const WorkspacePage: React.FC<{ id: string; tab: string }> = ({ id, tab }) => {
  const { onError } = usePanel();
  const navigate = useNavigate();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [failed, setFailed] = useState('');
  const [log, setLog] = useState<LogEvent[] | null>(null);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [visited, setVisited] = useState<string[]>([tab]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => { setVisited((v) => (v.includes(tab) ? v : [...v, tab])); }, [tab]);
  useEffect(() => { call<{ workspace: Workspace }>('get', { id }).then((r) => setWs(r.workspace)).catch((e) => { setFailed(e.message); if (e instanceof ApiError && e.status === 401) onError(e); }); }, [id, onError]);

  const address = ws?.address || '';
  const refresh = useCallback(async () => {
    if (!address) return;
    try {
      const r = await call<{ status: ServerStatus; log: LogEvent[] }>('ping', { id, log: true });
      setStatus(r.status);
      setLog(r.log);
    } catch (e) {
      onError(e);
    }
  }, [id, address, onError]);
  useEffect(() => setStatus(null), [address]);
  usePoll(refresh, 15000, !!address, `${id}:${address}`);

  const save = useCallback((data: Record<string, unknown>) => {
    const work = queue.current.then(async () => {
      try {
        setWs((await call<{ workspace: Workspace }>('update', { id, data })).workspace);
        return true;
      } catch (e) {
        onError(e);
        return false;
      }
    });
    queue.current = work;
    return work;
  }, [id, onError]);

  if (failed) return <div className="py-24 text-center"><p className="font-serif text-2xl">Couldn't open this workspace</p><p className="mt-2 text-sm text-dim">{failed}</p><Link to="/panel/workspaces" className="inline-block mt-6 px-4 py-2 rounded-xl border border-line text-sm hover:bg-white/5">All workspaces</Link></div>;
  if (!ws) return <div className="space-y-4"><div className="h-12 w-64 rounded-xl bg-surface animate-pulse" /><div className="h-72 rounded-2xl bg-surface animate-pulse" /></div>;

  const go = (t: string) => navigate(`/panel/workspaces/${id}${t === 'overview' ? '' : `/${t}`}`);
  const content: Record<string, React.ReactNode> = { overview: <HomeTab status={status} log={log} refresh={refresh} onCleared={() => setLog([])} />, code: <CodeTab />, notes: <NotesTab />, settings: <SettingsTab /> };

  return (
    <WorkspaceContext.Provider value={{ ws, setWs, save, tab, go }}>
      <Link to="/panel/workspaces" className="inline-flex items-center gap-1.5 text-sm text-dim hover:text-ink transition-colors"><ArrowLeft size={14} /> Workspaces</Link>
      <header className="mt-4 flex flex-wrap items-center gap-4">
        <Logo name={ws.name} src={ws.logo || status?.icon} size="w-12 h-12" />
        <div className="min-w-0 flex-1"><h1 className="font-serif text-3xl tracking-tight truncate">{ws.name}</h1>{ws.description && <p className="mt-0.5 text-sm text-muted line-clamp-1">{ws.description}</p>}</div>
        {status && <Badge tone={status.online ? 'good' : 'bad'}>{status.online ? `${status.players!.online} playing` : 'Offline'}</Badge>}
      </header>
      <div className="mt-6 mb-4 flex flex-wrap items-center gap-3 border-b border-line">
        <nav aria-label="Workspace" className="flex gap-5 overflow-x-auto no-scrollbar flex-1">
          {TABS.map((t) => <button key={t.id} onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined} className={`shrink-0 pb-3 text-sm border-b-2 -mb-px transition-colors ${tab === t.id ? 'text-ink border-ink' : 'text-muted border-transparent hover:text-ink'}`}>{t.label}</button>)}
        </nav>
      </div>
      {TABS.filter((t) => t.id === tab || visited.includes(t.id)).map((t) => <div key={t.id} hidden={t.id !== tab}>{content[t.id]}</div>)}
    </WorkspaceContext.Provider>
  );
};

const WorkspaceRoute: React.FC = () => {
  const { id = '', tab = 'overview' } = useParams();
  if (!TABS.some((t) => t.id === tab)) return <Navigate to={`/panel/workspaces/${id}`} replace />;
  return <WorkspacePage key={id} id={id} tab={tab} />;
};

const Workspaces: React.FC = () => {
  useLeaveGuard();
  return (
    <Routes>
      <Route index element={<WorkspacesList />} />
      <Route path=":id/:tab?" element={<WorkspaceRoute />} />
    </Routes>
  );
};

export default Workspaces;
