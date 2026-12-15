import React from 'react';
import { Plus } from 'lucide-react';
import { Notice, SiteContent, uid } from '../lib/site';
import { usePanel } from './context';
import { Card, ConfirmButton, Field, Input, MoveButtons, PageHeader, TextArea, Toggle, move } from './ui';

export const SiteAdmin: React.FC = () => {
  const { draft, update } = usePanel();
  const hero = (p: Partial<SiteContent['hero']>) => update((c) => ({ ...c, hero: { ...c.hero, ...p } }));
  const socials = (p: Partial<SiteContent['socials']>) => update((c) => ({ ...c, socials: { ...c.socials, ...p } }));
  const setNotices = (fn: (n: Notice[]) => Notice[]) => update((c) => ({ ...c, notices: fn(c.notices) }));
  const patchNotice = (id: string, p: Partial<Notice>) => setNotices((all) => all.map((n) => (n.id === id ? { ...n, ...p } : n)));

  return (
    <div className="fade-up space-y-10">
      <div>
        <PageHeader title="Home & notices" subtitle="Your home page text, contact links and the /imp notice page." />

        <Card className="p-5 md:p-6 space-y-4">
          <p className="text-sm text-ink">Home page</p>
          <Field label="Small line above your name"><Input value={draft.hero.eyebrow} onChange={(e) => hero({ eyebrow: e.target.value })} /></Field>
          <Field label="Headline"><Input value={draft.hero.title} onChange={(e) => hero({ title: e.target.value })} className="font-serif text-lg" /></Field>
          <Field label="Intro"><TextArea value={draft.hero.subtitle} onChange={(e) => hero({ subtitle: e.target.value })} /></Field>
          <div className="pt-2 grid sm:grid-cols-2 gap-4 items-start">
            <Toggle checked={draft.hero.commissionsOpen} onChange={(v) => hero({ commissionsOpen: v })} label="Show commissions badge" hint="A small pill above your name." />
            <Field label="Badge text"><Input value={draft.hero.commissionsText} onChange={(e) => hero({ commissionsText: e.target.value })} /></Field>
          </div>
        </Card>
      </div>

      <Card className="p-5 md:p-6 space-y-4">
        <p className="text-sm text-ink">Contact links</p>
        <p className="text-xs text-dim -mt-2">Used in the footer and the “Contact on Discord” button. Leave one empty to hide it.</p>
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Discord"><Input value={draft.socials.discord} onChange={(e) => socials({ discord: e.target.value })} placeholder="https://discord.gg/…" /></Field>
          <Field label="GitHub"><Input value={draft.socials.github} onChange={(e) => socials({ github: e.target.value })} placeholder="https://github.com/…" /></Field>
          <Field label="Email"><Input value={draft.socials.email.replace(/^mailto:/, '')} onChange={(e) => socials({ email: e.target.value ? `mailto:${e.target.value.replace(/^mailto:/, '')}` : '' })} placeholder="you@example.com" /></Field>
        </div>
      </Card>

      <div>
        <div className="flex items-end justify-between mb-3">
          <div>
            <p className="text-sm text-ink">Important notices</p>
            <p className="text-xs text-dim mt-0.5">Shown on /imp. Use **bold** for emphasis and a blank line between paragraphs.</p>
          </div>
        </div>
        <div className="space-y-3">
          {draft.notices.map((n, i) => (
            <Card key={n.id} className="p-4 md:p-5 border-l-2 border-l-accent">
              <div className="flex items-center gap-2">
                <Input value={n.title} onChange={(e) => patchNotice(n.id, { title: e.target.value })} placeholder="Title" className="font-serif text-base" />
                <MoveButtons index={i} length={draft.notices.length} onMove={(a, b) => setNotices((all) => move(all, a, b))} />
                <ConfirmButton small onConfirm={() => setNotices((all) => all.filter((x) => x.id !== n.id))} />
              </div>
              <TextArea value={n.body} onChange={(e) => patchNotice(n.id, { body: e.target.value })} className="mt-3" placeholder="What should people know?" />
            </Card>
          ))}
          <button
            type="button"
            onClick={() => setNotices((all) => [...all, { id: uid(), title: '', body: '' }])}
            className="w-full p-4 rounded-2xl border border-dashed border-white/10 text-sm text-dim hover:text-ink hover:border-white/25 transition-colors inline-flex items-center justify-center gap-2"
          >
            <Plus size={15} /> Add a notice
          </button>
        </div>
      </div>
    </div>
  );
};
