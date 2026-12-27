import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eraser, ExternalLink, Globe, Pencil, Power, RefreshCw } from 'lucide-react';
import { siteOrigin, timeAgo } from '../../lib/api';
import { DomainInfo, LogEvent, Note, ServerStatus, call } from '../../lib/workspaces';
import { usePanel } from '../context';
import { Badge, Button, Card, ConfirmButton, IconButton, Segmented, copyText, useToast } from '../ui';
import { Motd, usePoll, useWorkspace } from './shared';
import { Tasks } from './Notes';

const LOOK: Record<LogEvent['type'], { icon: React.ElementType; tone: string }> = {
  up: { icon: Power, tone: 'text-emerald-300' },
  down: { icon: Power, tone: 'text-rose-300' },
  join: { icon: ArrowUp, tone: 'text-emerald-300' },
  leave: { icon: ArrowDown, tone: 'text-dim' },
  change: { icon: Pencil, tone: 'text-amber-200' },
  dns: { icon: Globe, tone: 'text-amber-200' },
};

const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const date = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const daysLeft = (t: number) => Math.floor((t - Date.now()) / 864e5);

const Chart: React.FC<{ log: LogEvent[]; now: number | null }> = ({ log, now }) => {
  const data = useMemo(() => {
    const from = Date.now() - 864e5;
    const points = log.filter((e) => e.n !== undefined && e.t > from).map((e) => ({ t: e.t, n: e.n! })).reverse();
    if (now !== null) points.push({ t: Date.now(), n: now });
    return points;
  }, [log, now]);
  if (data.length < 3) return null;
  const start = data[0].t;
  const span = Math.max(1, data[data.length - 1].t - start);
  const top = Math.max(...data.map((p) => p.n), 1);
  const x = (t: number) => ((t - start) / span) * 100;
  const y = (n: number) => 38 - (n / top) * 34;
  const path = data.map((p, i) => (i ? `H${x(p.t).toFixed(2)}V${y(p.n).toFixed(2)}` : `M0,${y(p.n).toFixed(2)}`)).join('');
  return (
    <div className="mt-6">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-20 w-full text-ink" role="img" aria-label={`Players since ${clock(start)}, highest ${top}`}>
        <path d={`${path}V40H0Z`} fill="currentColor" opacity="0.07" />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="mt-1.5 flex justify-between text-xs text-dim tabular-nums"><span>{clock(start).slice(0, 5)}</span><span>highest seen {top}</span><span>now</span></p>
    </div>
  );
};

const Log: React.FC<{ log: LogEvent[] | null; live: boolean; onCleared: () => void }> = ({ log, live, onCleared }) => {
  const { ws } = useWorkspace();
  const { onError } = usePanel();
  const [filter, setFilter] = useState<'all' | 'players' | 'changes'>('all');
  const shown = (log || []).filter((e) => filter === 'all' || (['join', 'leave'].includes(e.type) ? filter === 'players' : filter === 'changes'));
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 p-2.5 pl-4 border-b border-line">
        <p className="flex items-center gap-2 text-sm text-ink mr-auto"><span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-emerald-400' : 'bg-rose-400'}`} />Live log</p>
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'players', label: 'Players' }, { value: 'changes', label: 'Changes' }]} />
        <ConfirmButton small label="Clear log" icon={<Eraser size={14} />} confirmLabel="Clear it?" onConfirm={() => call('clearLog', { id: ws.id }).then(onCleared).catch(onError)} />
      </div>
      <ol className="h-[380px] overflow-y-auto py-2" tabIndex={0} aria-label="Live log">
        {shown.slice(0, 400).map((e, i) => {
          const { icon: Icon, tone } = LOOK[e.type];
          return (
            <React.Fragment key={`${e.t}-${e.text}-${i}`}>
              {(i === 0 || day(shown[i - 1].t) !== day(e.t)) && <li className="px-4 pt-2 pb-1 text-xs text-dim">{day(e.t)}</li>}
              <li className="flex items-start gap-3 px-4 py-1 text-[13px]"><span className="font-mono text-xs text-dim tabular-nums pt-0.5">{clock(e.t)}</span><Icon size={13} className={`mt-1 shrink-0 ${tone}`} /><span className="text-muted break-words min-w-0">{e.text}</span></li>
            </React.Fragment>
          );
        })}
        {log && !shown.length && <li className="px-4 py-10 text-center text-sm text-dim">Nothing yet. Changes show up here as they happen.</li>}
        {!log && <li className="px-4 py-10 text-center text-sm text-dim">Checking…</li>}
      </ol>
      <p className="px-4 py-2.5 border-t border-line text-xs text-dim">Checks every 15 seconds while this page is open.</p>
    </Card>
  );
};

const Fact: React.FC<{ label: string; children: React.ReactNode; sub?: React.ReactNode; warn?: boolean }> = ({ label, children, sub, warn }) => (
  <div className="min-w-0"><p className="text-xs text-dim">{label}</p><p className={`mt-1 text-sm break-words ${warn ? 'text-amber-200' : 'text-ink'}`}>{children}</p>{sub && <p className="mt-0.5 text-xs text-dim break-words">{sub}</p>}</div>
);

const Domain: React.FC = () => {
  const { ws, tab } = useWorkspace();
  const toast = useToast();
  const [info, setInfo] = useState<DomainInfo | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { setInfo(null); setError(''); }, [ws.address]);
  usePoll(async () => {
    try {
      setInfo((await call<{ domain: DomainInfo }>('domain', { id: ws.id })).domain);
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }, 300000, tab === 'overview', `${ws.id}:${ws.address}`);

  if (!info) return error ? <Card className="p-5 text-sm text-muted">{error}</Card> : <div className="h-64 rounded-2xl bg-surface animate-pulse" />;
  const { website: site, certificate: cert, registration: reg, bedrock } = info;
  return (
    <>
      <Card className="p-5">
        <p className="text-sm text-ink">Behind the {info.isIp ? 'address' : 'domain'}</p>
        <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-5">
          {info.networks.map((n) => <Fact key={n.ip} label="Hosted on" sub={[n.ip, n.country, n.asn].filter(Boolean).join(' · ')}>{n.name || n.reverse || 'Unknown network'}</Fact>)}
          {bedrock && <Fact label="Bedrock" sub={`Port ${bedrock.port} · ${bedrock.version}`}>{bedrock.online} / {bedrock.max} players</Fact>}
          {site && <Fact label={`Website ${site.host}`} warn={!site.up} sub={site.up ? [`${site.status}`, `${site.ms} ms`, site.server].filter(Boolean).join(' · ') : undefined}>{site.up ? site.title || 'Online' : 'Not answering'}</Fact>}
          {cert && <Fact label="SSL certificate" warn={!cert.trusted || daysLeft(cert.expires) < 14} sub={[cert.issuer, cert.trusted ? '' : 'not trusted'].filter(Boolean).join(' · ')}>{daysLeft(cert.expires) < 0 ? 'Expired' : `${daysLeft(cert.expires)} days left`}</Fact>}
          {reg?.expires && <Fact label="Domain expires" warn={daysLeft(reg.expires) < 30} sub={reg.registrar}>{date(reg.expires)}</Fact>}
          {reg?.created && <Fact label="Registered">{date(reg.created)}</Fact>}
        </div>
        {!info.networks.length && !site?.up && <p className="mt-2 text-sm text-dim">Nothing public could be found for this one.</p>}
      </Card>
      {info.records.length > 0 && (
        <Card className="overflow-hidden">
          <p className="px-5 pt-4 pb-3 text-sm text-ink">DNS records</p>
          <ul className="divide-y divide-line border-t border-line">
            {info.records.map((r, i) => (
              <li key={i}><button onClick={async () => { if (await copyText(r.value)) toast('Copied'); }} title="Copy" className="w-full flex items-start gap-4 px-5 py-2.5 text-left hover:bg-white/[0.02]"><span className="w-12 shrink-0 text-xs text-dim font-mono pt-0.5">{r.type}</span><span className="min-w-0"><span className="block text-[13px] font-mono text-muted break-all">{r.value}</span><span className="block text-xs text-dim break-all">{r.name}</span></span></button></li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
};

export const HomeTab: React.FC<{ status: ServerStatus | null; log: LogEvent[] | null; refresh: () => Promise<void>; onCleared: () => void }> = ({ status, log, refresh, onCleared }) => {
  const { ws, go, tab } = useWorkspace();
  const toast = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [checking, setChecking] = useState(false);
  usePoll(async () => setNotes((await call<{ notes: Note[] }>('notes', { id: ws.id })).notes.filter((n) => n.pinned)), 300000, tab === 'overview', ws.id);
  const p = status?.players;

  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-3 items-start">
      <div className="space-y-3 min-w-0">
        {!ws.address ? (
          <Card className="p-5 flex flex-wrap items-center gap-4"><p className="flex-1 text-sm text-muted">Add the server's domain or IP and this page fills itself in.</p><Button size="sm" onClick={() => go('settings')}>Add address</Button></Card>
        ) : (
          <>
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <button onClick={async () => { if (await copyText(ws.address)) toast('Address copied'); }} className="font-mono text-sm text-ink inline-flex items-center gap-2 min-w-0" title="Copy address"><span className="truncate">{ws.address}</span><Copy size={12} className="text-dim shrink-0" /></button>
                <span className="ml-auto" />
                {status && <Badge tone={status.online ? 'good' : 'bad'}>{status.online ? 'Online' : 'Offline'}</Badge>}
                <IconButton label="Check again" disabled={checking} onClick={async () => { setChecking(true); await refresh(); setChecking(false); }}><RefreshCw size={14} className={checking ? 'animate-spin' : ''} /></IconButton>
              </div>
              {!status ? <div className="mt-4 h-20 rounded-xl bg-raised animate-pulse" /> : !status.online ? <p className="mt-4 text-sm text-muted">{status.reason}</p> : (
                <>
                  <div className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
                    <div><p className="font-serif text-4xl tabular-nums">{p!.online}<span className="text-dim text-xl"> / {p!.max}</span></p><p className="mt-1 text-xs text-dim">players online</p></div>
                    <div className="min-w-0"><p className="text-sm text-ink break-words">{status.version || '–'}</p><p className="mt-1 text-xs text-dim">version</p></div>
                    <div><p className="text-sm text-ink tabular-nums">{status.latency ?? '–'} ms</p><p className="mt-1 text-xs text-dim">ping from Vercel, not from you</p></div>
                  </div>
                  {!!status.motd?.length && <div className="mt-5 p-3 rounded-xl bg-bg border border-line"><Motd parts={status.motd} /></div>}
                  {!!p!.sample.length && <div className="mt-4 flex flex-wrap gap-1.5">{p!.sample.map((n, i) => <span key={i} className="px-2 py-1 rounded-md bg-raised text-xs text-muted">{n}</span>)}</div>}
                </>
              )}
              {log && <Chart log={log} now={status?.online ? p!.online : null} />}
            </Card>
            <Log log={log} live={!!status?.online} onCleared={onCleared} />
            <Domain />
          </>
        )}
      </div>
      <div className="space-y-3">
        {(ws.panelUrl || ws.links.length > 0) && (
          <Card className="p-2">
            {[...(ws.panelUrl ? [{ id: 'panel', label: 'Open panel', url: ws.panelUrl }] : []), ...ws.links].map((l) => (
              <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-muted hover:text-ink hover:bg-white/[0.04]"><span className="flex-1 truncate">{l.label || l.url}</span><ExternalLink size={13} className="text-dim shrink-0" /></a>
            ))}
          </Card>
        )}
        <Tasks limit={5} />
        {notes.map((n) => (
          <button key={n.id} onClick={() => go('notes')} className="block w-full text-left p-4 rounded-2xl border border-line bg-surface hover:border-white/15 transition-colors"><span className="block font-serif text-lg truncate">{n.title || 'Untitled'}</span><span className="block mt-1 text-sm text-muted line-clamp-4 whitespace-pre-line">{n.body}</span></button>
        ))}
        <p className="px-1 text-xs text-dim break-all">{siteOrigin().replace(/^https?:\/\//, '')}/panel/workspaces/{ws.id} · {status ? `checked ${timeAgo(status.checkedAt)}` : 'checking'}</p>
      </div>
    </div>
  );
};
