import React, { useState } from 'react';
import { Plus, Star, Eye, EyeOff } from 'lucide-react';
import { SiteReview, uid } from '../lib/site';
import { usePanel } from './context';
import { Button, Card, ConfirmButton, Empty, Field, IconButton, Input, MoveButtons, PageHeader, Stars, TextArea, move } from './ui';

export const ReviewsAdmin: React.FC = () => {
  const { draft, update } = usePanel();
  const [open, setOpen] = useState<string | null>(null);
  const reviews = draft.reviews;

  const setReviews = (fn: (r: SiteReview[]) => SiteReview[]) => update((c) => ({ ...c, reviews: fn(c.reviews) }));
  const patch = (id: string, p: Partial<SiteReview>) => setReviews((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const add = () => {
    const r: SiteReview = { id: uid(), username: '', rating: 5, content: '', date: new Date().toLocaleDateString('en-US') };
    setReviews((all) => [r, ...all]);
    setOpen(r.id);
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Reviews"
        subtitle="Hidden reviews stay saved here but don't show on your site."
        actions={<Button variant="primary" icon={<Plus size={15} />} onClick={add}>Add review</Button>}
      />

      {reviews.length === 0 ? (
        <Empty icon={<Star size={18} />} title="No reviews yet" action={<Button variant="primary" onClick={add}>Add one</Button>} />
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {reviews.map((r, i) => (
            <Card key={r.id} className={`p-4 flex flex-col ${r.hidden ? 'opacity-50' : ''} ${open === r.id ? 'md:col-span-2 border-white/15' : ''}`}>
              {open === r.id ? (
                <div className="grid sm:grid-cols-2 gap-4 pop">
                  <Field label="Username"><Input value={r.username} onChange={(e) => patch(r.id, { username: e.target.value.replace(/^@/, '') })} placeholder="tjox" autoFocus={!r.username} /></Field>
                  <Field label="Date"><Input value={r.date || ''} onChange={(e) => patch(r.id, { date: e.target.value })} placeholder="12/15/2026" /></Field>
                  <Field label="Rating"><Stars value={r.rating} onChange={(v) => patch(r.id, { rating: v })} /></Field>
                  <div />
                  <Field label="What they said" className="sm:col-span-2"><TextArea value={r.content} onChange={(e) => patch(r.id, { content: e.target.value })} /></Field>
                  <div className="sm:col-span-2 flex justify-between">
                    <ConfirmButton label="Delete" onConfirm={() => setReviews((all) => all.filter((x) => x.id !== r.id))} />
                    <Button size="sm" onClick={() => setOpen(null)}>Done</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-raised flex items-center justify-center text-xs text-muted uppercase shrink-0">{r.username.charAt(0) || '?'}</span>
                      <span className="text-sm text-ink truncate">@{r.username || 'someone'}</span>
                      <span className="text-xs text-ink tracking-tight">{'★'.repeat(r.rating)}</span>
                    </div>
                    <div className="flex items-center -mr-1">
                      <MoveButtons index={i} length={reviews.length} onMove={(a, b) => setReviews((all) => move(all, a, b))} />
                      <IconButton label={r.hidden ? 'Show on site' : 'Hide from site'} onClick={() => patch(r.id, { hidden: !r.hidden })}>
                        {r.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                      </IconButton>
                    </div>
                  </div>
                  <button onClick={() => setOpen(r.id)} className="mt-3 text-left text-sm text-muted leading-relaxed line-clamp-3 hover:text-ink transition-colors flex-1">
                    {r.content || 'Click to write the review'}
                  </button>
                  <p className="mt-3 text-xs text-dim">{r.date}</p>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
