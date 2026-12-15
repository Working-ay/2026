import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Clock, Loader2, X, Printer } from 'lucide-react';
import { api, ApiError, fullDate } from '../lib/api';
import { Agreement } from '../lib/agreements';
import { Rich } from '../lib/text';
import { NotFound } from './NotFound';

const SummaryItem: React.FC<{ label: string; value?: string }> = ({ label, value }) =>
  value ? (
    <div className="p-4 rounded-xl bg-surface border border-line">
      <p className="text-xs text-dim">{label}</p>
      <p className="mt-1 text-sm text-ink">{value}</p>
    </div>
  ) : null;

export const AgreementPage: React.FC = () => {
  const { slug = '' } = useParams();
  const [doc, setDoc] = useState<Agreement | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);

  useEffect(() => {
    setDoc(null);
    setMissing(false);
    api<{ agreement: Agreement }>(`agreement?slug=${encodeURIComponent(slug)}`)
      .then((r) => {
        setDoc(r.agreement);
        document.title = `${r.agreement.title} | AyrixMC`;
      })
      .catch((e: ApiError) => (e.status === 404 ? setMissing(true) : setError(e.message)));
    return () => { document.title = 'AyrixMC | Portfolio'; };
  }, [slug]);

  const respond = async (action: 'accept' | 'decline') => {
    setBusy(action);
    setError('');
    try {
      const r = await api<{ agreement: Agreement }>('agreement', { method: 'POST', body: { slug, action, name, note } });
      setDoc(r.agreement);
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (missing) return <NotFound text="This agreement link doesn't exist. Double-check the link you were sent." />;

  if (!doc) {
    return (
      <section className="py-20 px-5 max-w-3xl mx-auto">
        {error ? (
          <p className="text-muted">{error}</p>
        ) : (
          <div className="animate-pulse space-y-4">
            <div className="h-4 w-40 rounded bg-surface" />
            <div className="h-10 w-3/4 rounded bg-surface" />
            <div className="h-4 w-full rounded bg-surface mt-10" />
            <div className="h-4 w-5/6 rounded bg-surface" />
          </div>
        )}
      </section>
    );
  }

  const hasSummary = Object.values(doc.summary || {}).some(Boolean);

  return (
    <article className="py-16 md:py-20 px-5 max-w-3xl mx-auto fade-up">
      <header>
        <p className="text-sm text-dim">Prepared for {doc.client}</p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl tracking-tight text-ink leading-tight">{doc.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-dim">
          <span>From AyrixMC · {new Date(doc.updatedAt || doc.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          {doc.expiresAt && doc.status === 'pending' && (
            <span className="inline-flex items-center gap-1.5"><Clock size={13} /> Respond by {new Date(`${doc.expiresAt}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</span>
          )}
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 hover:text-ink transition-colors print:hidden">
            <Printer size={13} /> Save as PDF
          </button>
        </div>
      </header>

      {hasSummary && (
        <div className="mt-10 grid grid-cols-2 gap-3">
          <SummaryItem label="Price" value={doc.summary.price} />
          <SummaryItem label="Deadline" value={doc.summary.deadline} />
          <SummaryItem label="Payment" value={doc.summary.payment} />
          <SummaryItem label="Scope" value={doc.summary.scope} />
        </div>
      )}

      {doc.intro && <Rich text={doc.intro} className="mt-10 text-[17px] text-muted leading-relaxed" />}

      <div className="mt-12 space-y-10">
        {doc.sections.map((s, i) => (
          <section key={i}>
            <h2 className="font-serif text-xl text-ink flex gap-3">
              <span className="text-dim tabular-nums">{i + 1}.</span>
              <span>{s.title}</span>
            </h2>
            <Rich text={s.body} className="mt-3 pl-7 text-[15px] text-muted leading-relaxed" />
          </section>
        ))}
      </div>

      <div className="mt-16 rounded-2xl border border-line bg-surface p-6 md:p-8">
        {doc.status === 'accepted' && (
          <div className="pop">
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="w-6 h-6 rounded-full bg-ink text-bg flex items-center justify-center"><Check size={14} strokeWidth={3} /></span>
              Accepted
            </div>
            <p className="mt-5 font-serif italic text-3xl text-ink">{doc.response?.name}</p>
            <div className="mt-2 h-px bg-line" />
            <p className="mt-3 text-sm text-dim">Signed on {fullDate(doc.respondedAt)}. Thanks, you're all set. Ayrix has been notified.</p>
          </div>
        )}

        {doc.status === 'declined' && (
          <div className="pop">
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="w-6 h-6 rounded-full bg-raised border border-line flex items-center justify-center"><X size={14} /></span>
              Declined on {fullDate(doc.respondedAt)}
            </div>
            {doc.response?.note && <p className="mt-4 text-muted leading-relaxed">“{doc.response.note}”</p>}
            <p className="mt-4 text-sm text-dim">Ayrix has been notified. Reach out on Discord if you want to talk it through.</p>
          </div>
        )}

        {doc.status === 'expired' && (
          <div>
            <div className="flex items-center gap-2 text-sm text-muted"><Clock size={16} /> This agreement has expired</div>
            <p className="mt-3 text-sm text-dim">The response window closed. Ask Ayrix for a new link if you still want to go ahead.</p>
          </div>
        )}

        {doc.status === 'pending' && (
          <div>
            <h2 className="font-serif text-2xl text-ink">Your response</h2>
            <p className="mt-1.5 text-sm text-muted">Type your name to sign, then accept. You can also decline.</p>

            <label className="block mt-6">
              <span className="text-xs text-dim">Your name or Discord username</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={doc.client}
                className="mt-1.5 w-full bg-bg border border-line rounded-xl px-4 py-3 font-serif italic text-2xl text-ink outline-none focus:border-white/25 placeholder:text-dim/50 placeholder:not-italic placeholder:font-sans placeholder:text-base transition-colors"
              />
            </label>

            <button
              type="button"
              onClick={() => setAgree((v) => !v)}
              aria-pressed={agree}
              className="mt-5 flex items-start gap-3 text-left select-none"
            >
              <span className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${agree ? 'bg-ink border-ink text-bg' : 'border-white/25'}`}>
                {agree && <Check size={13} strokeWidth={3} />}
              </span>
              <span className="text-sm text-muted">I've read this agreement and I agree to everything in it.</span>
            </button>

            {error && <p className="mt-4 text-sm text-muted">{error}</p>}

            {!declining ? (
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => respond('accept')}
                  disabled={!agree || name.trim().length < 2 || !!busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-ink text-bg text-sm font-medium hover:bg-white disabled:opacity-35 disabled:hover:bg-ink transition"
                >
                  {busy === 'accept' ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Accept & sign
                </button>
                <button
                  onClick={() => setDeclining(true)}
                  disabled={!!busy}
                  className="px-5 py-2.5 rounded-xl border border-line text-sm text-muted hover:text-ink hover:bg-white/5 transition-colors"
                >
                  Decline
                </button>
              </div>
            ) : (
              <div className="mt-6 pop">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  placeholder="Want to say why? (optional)"
                  className="w-full bg-bg border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-white/25 placeholder:text-dim resize-none"
                />
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    onClick={() => respond('decline')}
                    disabled={!!busy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-raised border border-line text-sm text-ink hover:bg-white/10 transition-colors"
                  >
                    {busy === 'decline' && <Loader2 size={16} className="animate-spin" />} Confirm decline
                  </button>
                  <button onClick={() => setDeclining(false)} className="px-4 py-2.5 text-sm text-dim hover:text-ink transition-colors">
                    Never mind
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
