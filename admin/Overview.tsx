import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSignature, FolderKanban, Star, ImageUp, Plus, Eye, EyeOff, Check, X, LogIn, Pencil, ArrowRight, Copy, Activity, Boxes,
} from 'lucide-react';
import { api, timeAgo, siteOrigin, prettyLink } from '../lib/api';
import { effectiveStatus } from '../lib/agreements';
import { usePanel } from './context';
import { Badge, Card, Toggle, copyText, useToast } from './ui';

type Entry = { t: number; type: string; text: string };

const ICONS: Record<string, React.ElementType> = {
  accepted: Check,
  declined: X,
  viewed: Eye,
  login: LogIn,
  content: Pencil,
  agreement: FileSignature,
  image: ImageUp,
  workspace: Boxes,
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'Burning the midnight oil';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

const Stat: React.FC<{ label: string; value: React.ReactNode; sub?: string; to: string; icon: React.ElementType }> = ({ label, value, sub, to, icon: Icon }) => (
  <Link to={to} className="group p-5 rounded-2xl border border-line bg-surface hover:border-white/15 transition-colors">
    <div className="flex items-center justify-between text-dim">
      <span className="text-xs">{label}</span>
      <Icon size={15} className="group-hover:text-ink transition-colors" />
    </div>
    <p className="mt-3 font-serif text-3xl text-ink tabular-nums">{value}</p>
    {sub && <p className="mt-1 text-xs text-dim">{sub}</p>}
  </Link>
);

export const Overview: React.FC = () => {
  const { draft, update, agreements, onError } = usePanel();
  const toast = useToast();
  const [activity, setActivity] = useState<Entry[] | null>(null);

  useEffect(() => {
    api<{ activity: Entry[] }>('activity').then((r) => setActivity(r.activity)).catch(onError);
  }, [onError]);

  const current = draft.projects.filter((p) => p.status === 'current').length;
  const visibleReviews = draft.reviews.filter((r) => !r.hidden);
  const avg = visibleReviews.length ? visibleReviews.reduce((s, r) => s + r.rating, 0) / visibleReviews.length : 0;
  const list = agreements || [];
  const statusOf = (a: (typeof list)[number]) => effectiveStatus(a);
  const pending = list.filter((a) => statusOf(a) === 'pending');
  const accepted = list.filter((a) => statusOf(a) === 'accepted').length;

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="fade-up">
      <p className="text-sm text-dim">{today}</p>
      <h1 className="mt-1 font-serif text-4xl tracking-tight">{greeting()}, Ayrix</h1>
      <p className="mt-2 text-muted">
        {pending.length > 0
          ? `${pending.length} agreement${pending.length === 1 ? ' is' : 's are'} waiting on a reply.`
          : 'Everything is quiet. Nothing is waiting on you right now.'}
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link to="/panel/agreements/new" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-ink text-bg text-sm font-medium hover:bg-white transition-colors">
          <Plus size={15} /> New agreement
        </Link>
        <Link to="/panel/workspaces" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-line bg-surface text-sm hover:bg-white/[0.06] transition-colors">
          <Boxes size={15} /> Workspaces
        </Link>
        <Link to="/panel/projects?new=1" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-line bg-surface text-sm hover:bg-white/[0.06] transition-colors">
          <FolderKanban size={15} /> Add project
        </Link>
        <Link to="/panel/images" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-line bg-surface text-sm hover:bg-white/[0.06] transition-colors">
          <ImageUp size={15} /> Get an image link
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Agreements" value={list.length} sub={`${accepted} accepted · ${pending.length} waiting`} to="/panel/agreements" icon={FileSignature} />
        <Stat label="Projects" value={draft.projects.length} sub={`${current} current`} to="/panel/projects" icon={FolderKanban} />
        <Stat label="Reviews" value={visibleReviews.length} sub={avg ? `${avg.toFixed(1)} ★ average` : 'No reviews yet'} to="/panel/reviews" icon={Star} />
        <Stat label="Gallery" value={draft.gallery.length} sub="screenshots" to="/panel/gallery" icon={ImageUp} />
      </div>

      <Card className="mt-3 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Toggle
          checked={draft.hero.commissionsOpen}
          onChange={(v) => update((c) => ({ ...c, hero: { ...c.hero, commissionsOpen: v } }))}
          label="Show “commissions open” on the home page"
          hint={draft.hero.commissionsOpen ? 'Visitors see the badge above your name.' : 'The badge is hidden right now.'}
        />
        <Link to="/panel/site" className="text-xs text-dim hover:text-ink transition-colors">Edit home page →</Link>
      </Card>

      <div className="mt-10 grid lg:grid-cols-5 gap-8">
        <section className="lg:col-span-3">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm text-muted">Waiting for a reply</h2>
            <Link to="/panel/agreements" className="text-xs text-dim hover:text-ink transition-colors inline-flex items-center gap-1">All agreements <ArrowRight size={12} /></Link>
          </div>
          {agreements === null ? (
            <div className="h-24 rounded-2xl bg-surface animate-pulse" />
          ) : pending.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-white/10 text-sm text-dim">
              No open agreements. When you send one, you'll see here if your client has opened it.
            </div>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {pending.slice(0, 6).map((a) => (
                <div key={a.slug} className="flex items-center gap-3 p-4">
                  <div className="w-9 h-9 rounded-full bg-raised flex items-center justify-center text-sm text-muted uppercase shrink-0">{a.client.charAt(0)}</div>
                  <Link to={`/panel/agreements/${a.slug}`} className="flex-1 min-w-0">
                    <p className="text-sm text-ink truncate">{a.client} <span className="text-dim">· {a.title}</span></p>
                    <p className="text-xs text-dim mt-0.5 flex items-center gap-1.5">
                      {a.viewedAt ? <><Eye size={12} /> Opened {timeAgo(a.lastViewedAt || a.viewedAt)}{(a.views || 0) > 1 && ` · ${a.views} views`}</> : <><EyeOff size={12} /> Not opened yet · sent {timeAgo(a.createdAt)}</>}
                    </p>
                  </Link>
                  <button
                    onClick={async () => { if (await copyText(`${siteOrigin()}/${a.slug}`)) toast(`Copied ${prettyLink(`/${a.slug}`)}`); }}
                    className="p-2 rounded-lg text-dim hover:text-ink hover:bg-white/5 transition-colors"
                    title="Copy link"
                  >
                    <Copy size={14} />
                  </button>
                </div>
              ))}
            </Card>
          )}
        </section>

        <section className="lg:col-span-2">
          <h2 className="text-sm text-muted mb-3">Recent activity</h2>
          {activity === null ? (
            <div className="h-40 rounded-2xl bg-surface animate-pulse" />
          ) : activity.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-white/10 text-sm text-dim flex items-center gap-2"><Activity size={14} /> Nothing yet.</div>
          ) : (
            <ol className="relative">
              {activity.slice(0, 12).map((e, i) => {
                const Icon = ICONS[e.type] || Activity;
                const highlight = e.type === 'accepted' || e.type === 'declined';
                return (
                  <li key={i} className="flex gap-3 pb-4 relative">
                    {i < Math.min(activity.length, 12) - 1 && <span className="absolute left-[13px] top-7 bottom-0 w-px bg-line" />}
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${highlight ? 'bg-ink text-bg' : 'bg-surface border border-line text-dim'}`}>
                      <Icon size={13} />
                    </span>
                    <div className="pt-1 min-w-0">
                      <p className="text-sm text-ink leading-snug">{e.text}</p>
                      <p className="text-xs text-dim mt-0.5">{timeAgo(e.t)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {draft.updatedAt && <p className="mt-10 text-xs text-dim">Site last saved {timeAgo(draft.updatedAt)}.</p>}
      {agreements && agreements.some((a) => statusOf(a) === 'accepted') && (
        <div className="mt-2">
          <Badge tone="good">Latest signature: {agreements.filter((a) => a.respondedAt && a.status === 'accepted').sort((a, b) => (b.respondedAt || 0) - (a.respondedAt || 0))[0]?.client}</Badge>
        </div>
      )}
    </div>
  );
};
