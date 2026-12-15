import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Copy, MessageSquare, ExternalLink, FileSignature, Wand2, FileText, File, Eye, EyeOff, Check, X, Clock, RotateCcw, Lock, ArrowLeft, Pencil,
} from 'lucide-react';
import { api, timeAgo, fullDate, siteOrigin, prettyLink } from '../lib/api';
import { Agreement, AgreementSection, AgreementStatus, RESERVED, SERVICES, effectiveStatus, generateTerms, standardTerms, toSlug } from '../lib/agreements';
import { Rich } from '../lib/text';
import { usePanel } from './context';
import {
  Badge, Button, Card, ConfirmButton, Empty, Field, IconButton, Input, MoveButtons, PageHeader, SearchBox, Segmented, TextArea, Toggle, copyText, move, useToast,
} from './ui';

const STATUS: Record<AgreementStatus, { label: string; tone: 'good' | 'bad' | 'wait' | 'default' }> = {
  pending: { label: 'Waiting', tone: 'wait' },
  accepted: { label: 'Accepted', tone: 'good' },
  declined: { label: 'Declined', tone: 'bad' },
  expired: { label: 'Expired', tone: 'default' },
};

const linkFor = (slug: string) => `${siteOrigin()}/${slug}`;
const messageFor = (a: { client: string; slug: string }) =>
  `Hey ${a.client}! Here are the terms for our work together:\n${linkFor(a.slug)}\n\nHave a read, and if you're happy with everything, type your name and hit Accept. Any questions, just ask.`;

const useCopy = () => {
  const toast = useToast();
  return async (text: string, done: string) => {
    if (await copyText(text)) toast(done);
    else toast("Couldn't copy. Your browser blocked it.", 'error');
  };
};

export const AgreementsList: React.FC = () => {
  const { agreements, setAgreements, onError } = usePanel();
  const copy = useCopy();
  const toast = useToast();
  const [filter, setFilter] = useState<'all' | AgreementStatus>('all');
  const [q, setQ] = useState('');

  const list = agreements || [];
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: list.length, pending: 0, accepted: 0, declined: 0, expired: 0 };
    list.forEach((a) => c[effectiveStatus(a)]++);
    return c;
  }, [list]);

  const shown = list.filter((a) => {
    if (filter !== 'all' && effectiveStatus(a) !== filter) return false;
    const s = q.toLowerCase();
    return !s || [a.client, a.title, a.slug].some((x) => x.toLowerCase().includes(s));
  });

  const remove = async (slug: string) => {
    try {
      await api(`agreements?slug=${encodeURIComponent(slug)}`, { method: 'DELETE' });
      setAgreements((all) => all.filter((a) => a.slug !== slug));
      toast('Agreement deleted');
    } catch (e) {
      onError(e);
    }
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Agreements"
        subtitle="Write terms for a client and send them their own link. You'll see here when they accept."
        actions={<Link to="/panel/agreements/new"><Button variant="primary" icon={<Plus size={15} />}>New agreement</Button></Link>}
      />

      {agreements === null ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-2xl bg-surface animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <Empty
          icon={<FileSignature size={18} />}
          title="No agreements yet"
          text="Make one for a client like tjox, and they'll get a page at your-site/tjox to read and accept."
          action={<Link to="/panel/agreements/new"><Button variant="primary" icon={<Plus size={15} />}>Create your first one</Button></Link>}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between mb-4">
            <div className="flex gap-1 overflow-x-auto no-scrollbar">
              {(['all', 'pending', 'accepted', 'declined', 'expired'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-sm transition-colors ${filter === f ? 'bg-raised text-ink' : 'text-muted hover:text-ink'}`}
                >
                  {f === 'all' ? 'All' : STATUS[f].label} <span className="text-dim ml-1 tabular-nums">{counts[f]}</span>
                </button>
              ))}
            </div>
            <SearchBox value={q} onChange={setQ} placeholder="Search clients or links" />
          </div>

          {shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-dim">Nothing matches that.</p>
          ) : (
            <Card className="divide-y divide-line overflow-hidden">
              {shown.map((a) => {
                const st = STATUS[effectiveStatus(a)];
                return (
                  <div key={a.slug} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 hover:bg-white/[0.02] transition-colors">
                    <Link to={`/panel/agreements/${a.slug}`} className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-raised flex items-center justify-center text-muted uppercase shrink-0">{a.client.charAt(0)}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-ink truncate">{a.client}</p>
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </div>
                        <p className="text-xs text-dim mt-1 truncate">
                          <span className="font-mono">{prettyLink(`/${a.slug}`)}</span>
                          {' · '}
                          {a.status === 'accepted' || a.status === 'declined'
                            ? `${st.label.toLowerCase()} ${timeAgo(a.respondedAt)}`
                            : a.viewedAt
                              ? `opened ${timeAgo(a.lastViewedAt || a.viewedAt)}`
                              : `not opened · made ${timeAgo(a.createdAt)}`}
                        </p>
                      </div>
                    </Link>
                    <div className="flex items-center gap-0.5 sm:shrink-0 -ml-2 sm:ml-0">
                      <IconButton label="Copy link" onClick={() => copy(linkFor(a.slug), 'Link copied')}><Copy size={14} /></IconButton>
                      <IconButton label="Copy a message to send" onClick={() => copy(messageFor(a), 'Message copied. Paste it in Discord')}><MessageSquare size={14} /></IconButton>
                      <a href={`/${a.slug}`} target="_blank" rel="noopener noreferrer"><IconButton label="Open their page"><ExternalLink size={14} /></IconButton></a>
                      <Link to={`/panel/agreements/${a.slug}`}><IconButton label="Edit"><Pencil size={14} /></IconButton></Link>
                      <ConfirmButton small onConfirm={() => remove(a.slug)} />
                    </div>
                  </div>
                );
              })}
            </Card>
          )}
        </>
      )}
    </div>
  );
};

type Form = Pick<Agreement, 'client' | 'slug' | 'title' | 'intro' | 'sections' | 'summary' | 'expiresAt' | 'notes'>;

const blank: Form = {
  client: '',
  slug: '',
  title: 'Service Agreement',
  intro: '',
  sections: [],
  summary: { price: '', deadline: '', payment: '', scope: '' },
  expiresAt: '',
  notes: '',
};

const Generator: React.FC<{ client: string; onGenerate: (r: Pick<Agreement, 'title' | 'intro' | 'sections'>) => void }> = ({ client, onGenerate }) => {
  const { draft } = usePanel();
  const [server, setServer] = useState('');
  const [services, setServices] = useState<string[]>(['Plugin configuration', 'Performance optimisation']);
  const [upfront, setUpfront] = useState(100);
  const [revisions, setRevisions] = useState(2);
  const [supportDays, setSupportDays] = useState(7);
  const [includeStandard, setIncludeStandard] = useState(true);
  const [includePrivacy, setIncludePrivacy] = useState(false);

  const toggle = (s: string) => setServices((all) => (all.includes(s) ? all.filter((x) => x !== s) : [...all, s]));

  return (
    <div className="space-y-5">
      <Field label="Server or project name">
        <Input value={server} onChange={(e) => setServer(e.target.value)} placeholder="e.g. JollySMP" />
      </Field>
      <div>
        <span className="block text-xs text-muted mb-2">What you'll do</span>
        <div className="flex flex-wrap gap-2">
          {SERVICES.map((s) => {
            const on = services.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggle(s)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-colors ${on ? 'bg-ink text-bg border-ink' : 'border-line text-muted hover:text-ink'}`}
              >
                {on && <Check size={13} strokeWidth={3} />} {s}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Paid upfront">
          <div className="relative"><Input type="number" min={0} max={100} step={5} value={upfront} onChange={(e) => setUpfront(Math.max(0, Math.min(100, Number(e.target.value))))} /><span className="absolute right-3 top-2.5 text-sm text-dim">%</span></div>
        </Field>
        <Field label="Revisions">
          <Input type="number" min={0} max={20} value={revisions} onChange={(e) => setRevisions(Math.max(0, Number(e.target.value)))} />
        </Field>
        <Field label="Support (days)">
          <Input type="number" min={0} max={365} value={supportDays} onChange={(e) => setSupportDays(Math.max(0, Number(e.target.value)))} />
        </Field>
      </div>
      <div className="space-y-3">
        <Toggle checked={includeStandard} onChange={setIncludeStandard} label="Add my standard Terms of Service" hint="Pulls in everything from your /tos page." />
        <Toggle checked={includePrivacy} onChange={setIncludePrivacy} label="Add my privacy policy" />
      </div>
      <Button
        variant="primary"
        icon={<Wand2 size={15} />}
        onClick={() => onGenerate(generateTerms({ client, server, services, upfront, revisions, supportDays, includeStandard, includePrivacy }, draft))}
      >
        Write the terms for me
      </Button>
    </div>
  );
};

const Preview: React.FC<{ form: Form }> = ({ form }) => (
  <Card className="p-6 md:p-10">
    <p className="text-sm text-dim">Prepared for {form.client || 'your client'}</p>
    <h2 className="mt-2 font-serif text-3xl md:text-4xl tracking-tight">{form.title || 'Untitled'}</h2>
    {Object.values(form.summary).some(Boolean) && (
      <div className="mt-6 grid grid-cols-2 gap-2">
        {(['price', 'deadline', 'payment', 'scope'] as const).map((k) =>
          form.summary[k] ? (
            <div key={k} className="p-3 rounded-xl bg-bg border border-line">
              <p className="text-xs text-dim capitalize">{k}</p>
              <p className="mt-0.5 text-sm">{form.summary[k]}</p>
            </div>
          ) : null
        )}
      </div>
    )}
    <Rich text={form.intro} className="mt-6 text-muted leading-relaxed" />
    <div className="mt-8 space-y-7">
      {form.sections.map((s, i) => (
        <section key={i}>
          <h3 className="font-serif text-lg flex gap-2.5"><span className="text-dim">{i + 1}.</span>{s.title || 'Untitled section'}</h3>
          <Rich text={s.body} className="mt-2 pl-6 text-sm text-muted leading-relaxed" />
        </section>
      ))}
    </div>
    <div className="mt-10 p-5 rounded-xl border border-dashed border-white/10 text-sm text-dim">
      Your client signs here with their name, then accepts or declines.
    </div>
  </Card>
);

export const AgreementEditor: React.FC = () => {
  const { slug: editSlug } = useParams();
  const isNew = !editSlug;
  const navigate = useNavigate();
  const { agreements, setAgreements, reloadAgreements, onError, draft } = usePanel();
  const toast = useToast();
  const copy = useCopy();

  const existing = useMemo(() => agreements?.find((a) => a.slug === editSlug) || null, [agreements, editSlug]);
  const [form, setForm] = useState<Form>(blank);
  const [loadedFrom, setLoadedFrom] = useState<number | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [start, setStart] = useState<'generate' | 'standard' | 'blank' | null>(isNew ? 'generate' : null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isNew && agreements === null) reloadAgreements();
  }, [isNew, agreements, reloadAgreements]);

  useEffect(() => {
    if (existing && loadedFrom !== existing.updatedAt) {
      const { client, slug, title, intro, sections, summary, expiresAt, notes } = existing;
      setForm({ client, slug, title, intro, sections, summary: { ...blank.summary, ...summary }, expiresAt: expiresAt || '', notes: notes || '' });
      setLoadedFrom(existing.updatedAt);
    }
  }, [existing, loadedFrom]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setSection = (i: number, patch: Partial<AgreementSection>) => set('sections', form.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const setClient = (client: string) => setForm((f) => ({ ...f, client, slug: isNew && !slugTouched ? toSlug(client) : f.slug }));

  const slugProblem = useMemo(() => {
    if (!isNew) return '';
    const s = form.slug;
    if (!s) return '';
    if (s.length < 2) return 'Too short';
    if (RESERVED.includes(s)) return 'That link is used by a page on your site';
    if (agreements?.some((a) => a.slug === s)) return 'You already have an agreement at this link';
    return '';
  }, [form.slug, isNew, agreements]);

  const dirty = !isNew && existing && (() => {
    const { client, slug, title, intro, sections, summary, expiresAt, notes } = existing;
    return JSON.stringify(form) !== JSON.stringify({ client, slug, title, intro, sections, summary: { ...blank.summary, ...summary }, expiresAt: expiresAt || '', notes: notes || '' });
  })();

  const applyStart = (r: Pick<Agreement, 'title' | 'intro' | 'sections'>) => {
    setForm((f) => ({ ...f, ...r }));
    setStart(null);
    toast('Done. Read it over and tweak anything you like.', 'info');
  };

  const save = async (reset = false) => {
    if (!form.client.trim()) return toast("Add the client's name first", 'error');
    if (isNew && (!form.slug || slugProblem)) return toast(slugProblem || 'Pick a link for this agreement', 'error');
    setSaving(true);
    try {
      if (isNew) {
        const r = await api<{ agreement: Agreement }>('agreements', { method: 'POST', body: form });
        setAgreements((all) => [r.agreement, ...all]);
        await copy(linkFor(r.agreement.slug), `Created. ${prettyLink(`/${r.agreement.slug}`)} is copied and ready to send`);
        navigate(`/panel/agreements/${r.agreement.slug}`, { replace: true });
      } else {
        const r = await api<{ agreement: Agreement }>('agreements', { method: 'PUT', body: { ...form, reset } });
        setAgreements((all) => all.map((a) => (a.slug === r.agreement.slug ? r.agreement : a)));
        toast(reset ? 'Reopened. Your client can respond again.' : 'Changes saved');
      }
    } catch (e) {
      onError(e);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      await api(`agreements?slug=${encodeURIComponent(form.slug)}`, { method: 'DELETE' });
      setAgreements((all) => all.filter((a) => a.slug !== form.slug));
      toast('Agreement deleted');
      navigate('/panel/agreements');
    } catch (e) {
      onError(e);
    }
  };

  if (!isNew && agreements !== null && !existing) {
    return (
      <Empty icon={<FileSignature size={18} />} title="This agreement doesn't exist" text="It may have been deleted."
        action={<Link to="/panel/agreements"><Button>Back to agreements</Button></Link>} />
    );
  }
  if (!isNew && !existing) return <div className="h-64 rounded-2xl bg-surface animate-pulse" />;

  const status = existing ? effectiveStatus(existing) : 'pending';
  const responded = existing && (existing.status === 'accepted' || existing.status === 'declined');

  return (
    <div className="fade-up">
      <Link to="/panel/agreements" className="inline-flex items-center gap-1.5 text-sm text-dim hover:text-ink transition-colors mb-5">
        <ArrowLeft size={14} /> Agreements
      </Link>

      <PageHeader
        title={isNew ? 'New agreement' : existing!.client}
        subtitle={isNew ? 'Fill it in, then send your client the link.' : <span className="font-mono">{prettyLink(`/${existing!.slug}`)}</span>}
        actions={
          <>
            <Segmented value={mode} onChange={setMode} options={[{ value: 'edit', label: 'Edit' }, { value: 'preview', label: 'Preview' }]} />
            <Button variant="primary" loading={saving} onClick={() => save()} disabled={!isNew && !dirty}>
              {isNew ? 'Create & copy link' : dirty ? 'Save changes' : 'Saved'}
            </Button>
          </>
        }
      />

      {existing && (
        <Card className="p-5 mb-6">
          <div className="flex flex-col md:flex-row md:items-center gap-4 justify-between">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
              <span className="text-sm text-dim inline-flex items-center gap-1.5">
                {existing.viewedAt ? <><Eye size={13} /> Opened {existing.views} time{existing.views === 1 ? '' : 's'}, last {timeAgo(existing.lastViewedAt || existing.viewedAt)}</> : <><EyeOff size={13} /> Not opened yet</>}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" icon={<Copy size={13} />} onClick={() => copy(linkFor(existing.slug), 'Link copied')}>Copy link</Button>
              <Button size="sm" icon={<MessageSquare size={13} />} onClick={() => copy(messageFor(existing), 'Message copied. Paste it in Discord')}>Copy message</Button>
              <a href={`/${existing.slug}`} target="_blank" rel="noopener noreferrer"><Button size="sm" icon={<ExternalLink size={13} />}>Open</Button></a>
            </div>
          </div>

          {responded && (
            <div className="mt-5 pt-5 border-t border-line grid sm:grid-cols-2 gap-5">
              <div>
                <p className="text-xs text-dim flex items-center gap-1.5">{existing.status === 'accepted' ? <Check size={12} /> : <X size={12} />} {existing.status === 'accepted' ? 'Signed by' : 'Declined by'}</p>
                <p className="mt-1 font-serif italic text-2xl">{existing.response?.name}</p>
                <p className="mt-1 text-xs text-dim">{fullDate(existing.respondedAt)}</p>
                {existing.response?.note && <p className="mt-3 text-sm text-muted">“{existing.response.note}”</p>}
              </div>
              <div className="text-xs text-dim space-y-1.5">
                {existing.response?.ip && <p><span className="text-muted">IP</span> · <span className="font-mono">{existing.response.ip}</span></p>}
                {existing.response?.device && <p className="break-words"><span className="text-muted">Device</span> · {existing.response.device}</p>}
                <div className="pt-2">
                  <ConfirmButton icon={<RotateCcw size={14} />} label="Reopen for a new response" confirmLabel="Click again to reopen" onConfirm={() => save(true)} />
                </div>
              </div>
            </div>
          )}
          {responded && dirty && (
            <p className="mt-4 text-xs text-amber-200/80 flex items-center gap-1.5"><Lock size={12} /> They already responded to the old version. After saving, reopen it so they can accept the new terms.</p>
          )}
        </Card>
      )}

      {mode === 'preview' ? (
        <Preview form={form} />
      ) : (
        <div className="space-y-5">
          {start && (
            <Card className="p-5 md:p-6">
              <p className="text-sm text-ink">How do you want to start?</p>
              <div className="mt-4 grid sm:grid-cols-3 gap-2">
                {([
                  { k: 'generate', icon: Wand2, t: 'Write it for me', d: 'Pick the services, I write the terms' },
                  { k: 'standard', icon: FileText, t: 'My standard terms', d: 'Copy your /tos page' },
                  { k: 'blank', icon: File, t: 'Start blank', d: 'Write everything yourself' },
                ] as const).map(({ k, icon: Icon, t, d }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => (k === 'standard' ? applyStart(standardTerms(draft)) : k === 'blank' ? setStart(null) : setStart('generate'))}
                    className={`text-left p-4 rounded-xl border transition-colors ${start === k ? 'border-white/30 bg-white/[0.04]' : 'border-line hover:border-white/15'}`}
                  >
                    <Icon size={16} className="text-muted" />
                    <p className="mt-3 text-sm text-ink">{t}</p>
                    <p className="mt-0.5 text-xs text-dim">{d}</p>
                  </button>
                ))}
              </div>
              {start === 'generate' && (
                <div className="mt-6 pt-6 border-t border-line">
                  <Generator client={form.client} onGenerate={applyStart} />
                </div>
              )}
            </Card>
          )}

          <Card className="p-5 md:p-6 grid sm:grid-cols-2 gap-4">
            <Field label="Client name">
              <Input value={form.client} onChange={(e) => setClient(e.target.value)} placeholder="tjox" autoFocus={isNew} />
            </Field>
            <Field
              label="Their link"
              hint={isNew ? (slugProblem ? <span className="text-rose-300">{slugProblem}</span> : form.slug ? `They'll open ${prettyLink(`/${form.slug}`)}` : 'Fills in from the client name') : "Links can't change after creating."}
            >
              <div className={`flex items-center rounded-xl border bg-bg transition-colors focus-within:border-white/25 ${slugProblem ? 'border-rose-400/40' : 'border-line'} ${!isNew ? 'opacity-60' : ''}`}>
                <span className="pl-3.5 text-sm text-dim font-mono whitespace-nowrap">{prettyLink('/')}</span>
                <input
                  value={form.slug}
                  disabled={!isNew}
                  onChange={(e) => { setSlugTouched(true); set('slug', toSlug(e.target.value)); }}
                  className="flex-1 min-w-0 bg-transparent pr-3.5 py-2.5 text-sm font-mono text-ink outline-none"
                />
              </div>
            </Field>
            <Field label="Title" className="sm:col-span-2">
              <Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Service Agreement" />
            </Field>
            <Field label="Respond by (optional)" hint="After this date the link stops accepting answers.">
              <Input type="date" value={form.expiresAt} onChange={(e) => set('expiresAt', e.target.value)} />
            </Field>
          </Card>

          <Card className="p-5 md:p-6">
            <p className="text-sm text-ink">Deal summary</p>
            <p className="text-xs text-dim mt-0.5">Optional. Shows as neat boxes at the top of their page.</p>
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <Field label="Price"><Input value={form.summary.price} onChange={(e) => set('summary', { ...form.summary, price: e.target.value })} placeholder="$40" /></Field>
              <Field label="Deadline"><Input value={form.summary.deadline} onChange={(e) => set('summary', { ...form.summary, deadline: e.target.value })} placeholder="5 days after payment" /></Field>
              <Field label="Payment"><Input value={form.summary.payment} onChange={(e) => set('summary', { ...form.summary, payment: e.target.value })} placeholder="100% upfront, PayPal" /></Field>
              <Field label="Scope"><Input value={form.summary.scope} onChange={(e) => set('summary', { ...form.summary, scope: e.target.value })} placeholder="Config + optimisation" /></Field>
            </div>
          </Card>

          <Card className="p-5 md:p-6">
            <Field label="Intro" hint="Use **bold** for emphasis. Start lines with - to make a list.">
              <TextArea value={form.intro} onChange={(e) => set('intro', e.target.value)} placeholder="A short note at the top of the page." />
            </Field>
          </Card>

          <div className="space-y-3">
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted">Sections <span className="text-dim">{form.sections.length}</span></p>
            </div>
            {form.sections.map((s, i) => (
              <Card key={i} className="p-4 md:p-5">
                <div className="flex items-center gap-2">
                  <span className="w-7 text-sm text-dim tabular-nums">{i + 1}.</span>
                  <Input value={s.title} onChange={(e) => setSection(i, { title: e.target.value })} placeholder="Section title" className="font-medium" />
                  <MoveButtons index={i} length={form.sections.length} onMove={(a, b) => set('sections', move(form.sections, a, b))} />
                  <ConfirmButton small onConfirm={() => set('sections', form.sections.filter((_, j) => j !== i))} />
                </div>
                <div className="mt-3 pl-9">
                  <TextArea value={s.body} onChange={(e) => setSection(i, { body: e.target.value })} placeholder="What does this part say?" />
                </div>
              </Card>
            ))}
            <button
              type="button"
              onClick={() => set('sections', [...form.sections, { title: '', body: '' }])}
              className="w-full p-4 rounded-2xl border border-dashed border-white/10 text-sm text-dim hover:text-ink hover:border-white/25 transition-colors inline-flex items-center justify-center gap-2"
            >
              <Plus size={15} /> Add a section
            </button>
          </div>

          <Card className="p-5 md:p-6">
            <Field label="Private notes" hint="Only you see this. Never shown to the client.">
              <TextArea value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} placeholder="Payment received on…, Discord ID…, anything." />
            </Field>
          </Card>

          {!isNew && (
            <div className="flex justify-end pt-2">
              <ConfirmButton label="Delete agreement" confirmLabel="Click again to delete for good" onConfirm={remove} />
            </div>
          )}
          {!isNew && responded && (
            <p className="text-xs text-dim flex items-center gap-1.5"><RotateCcw size={12} /> Reopening clears their signature so they can respond again.</p>
          )}
          {!isNew && status === 'expired' && (
            <p className="text-xs text-dim flex items-center gap-1.5"><Clock size={12} /> Expired. Change or clear the “Respond by” date and save to open it again.</p>
          )}
        </div>
      )}
    </div>
  );
};
