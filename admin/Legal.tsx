import React, { useState } from 'react';
import { Plus, CalendarCheck, X } from 'lucide-react';
import { LegalDoc } from '../lib/site';
import { TOSCategory } from '../types';
import { usePanel } from './context';
import { Button, Card, ConfirmButton, Field, IconButton, Input, MoveButtons, PageHeader, Segmented, TextArea, move } from './ui';

export const LegalAdmin: React.FC = () => {
  const { draft, update } = usePanel();
  const [which, setWhich] = useState<'tos' | 'privacy'>('tos');
  const doc = draft[which];

  const setDoc = (fn: (d: LegalDoc) => LegalDoc) => update((c) => ({ ...c, [which]: fn(c[which]) }));
  const setCats = (fn: (c: TOSCategory[]) => TOSCategory[]) => setDoc((d) => ({ ...d, categories: fn(d.categories) }));
  const patchCat = (i: number, p: Partial<TOSCategory>) => setCats((all) => all.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const today = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="fade-up">
      <PageHeader
        title="Terms & privacy"
        subtitle="Your public /tos and /privacy pages. Agreements can copy these in with one click."
        actions={<Segmented value={which} onChange={setWhich} options={[{ value: 'tos', label: 'Terms of Service' }, { value: 'privacy', label: 'Privacy Policy' }]} />}
      />

      <Card className="p-5 flex flex-col sm:flex-row sm:items-end gap-3">
        <Field label="Last updated" className="flex-1">
          <Input value={doc.lastUpdated} onChange={(e) => setDoc((d) => ({ ...d, lastUpdated: e.target.value }))} />
        </Field>
        <Button icon={<CalendarCheck size={15} />} onClick={() => setDoc((d) => ({ ...d, lastUpdated: today() }))}>Set to today</Button>
      </Card>

      <div className="mt-4 space-y-3">
        {doc.categories.map((cat, i) => (
          <Card key={i} className="p-4 md:p-5">
            <div className="flex items-center gap-2">
              <Input value={cat.title} onChange={(e) => patchCat(i, { title: e.target.value })} placeholder="Section title" className="font-serif text-base" />
              <MoveButtons index={i} length={doc.categories.length} onMove={(a, b) => setCats((all) => move(all, a, b))} />
              <ConfirmButton small onConfirm={() => setCats((all) => all.filter((_, j) => j !== i))} />
            </div>
            <div className="mt-3 space-y-2 sm:pl-4">
              {cat.points.map((pt, k) => (
                <div key={k} className="flex flex-col sm:flex-row gap-2 items-start">
                  <Input
                    value={pt.label}
                    onChange={(e) => patchCat(i, { points: cat.points.map((x, m) => (m === k ? { ...x, label: e.target.value } : x)) })}
                    placeholder="Label"
                    className="sm:w-44 shrink-0 font-medium"
                  />
                  <TextArea
                    value={pt.text}
                    onChange={(e) => patchCat(i, { points: cat.points.map((x, m) => (m === k ? { ...x, text: e.target.value } : x)) })}
                    placeholder="What this point says"
                    rows={1}
                  />
                  <IconButton label="Remove point" onClick={() => patchCat(i, { points: cat.points.filter((_, m) => m !== k) })}><X size={14} /></IconButton>
                </div>
              ))}
              <button
                type="button"
                onClick={() => patchCat(i, { points: [...cat.points, { label: '', text: '' }] })}
                className="text-xs text-dim hover:text-ink transition-colors inline-flex items-center gap-1.5 py-1"
              >
                <Plus size={13} /> Add a point
              </button>
            </div>
          </Card>
        ))}
        <button
          type="button"
          onClick={() => setCats((all) => [...all, { title: `${all.length + 1}. `, points: [{ label: '', text: '' }] }])}
          className="w-full p-4 rounded-2xl border border-dashed border-white/10 text-sm text-dim hover:text-ink hover:border-white/25 transition-colors inline-flex items-center justify-center gap-2"
        >
          <Plus size={15} /> Add a section
        </button>
      </div>

      {which === 'tos' && (
        <Card className="mt-4 p-5">
          <Field label="Closing note" hint="Shown in a box at the bottom of /tos.">
            <TextArea value={doc.footer || ''} onChange={(e) => setDoc((d) => ({ ...d, footer: e.target.value }))} />
          </Field>
        </Card>
      )}
    </div>
  );
};
