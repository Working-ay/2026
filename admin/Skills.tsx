import React, { useState } from 'react';
import { X, Plus, ArrowLeft, ArrowRight } from 'lucide-react';
import { usePanel } from './context';
import { Button, Card, Input, PageHeader, move } from './ui';

export const SkillsAdmin: React.FC = () => {
  const { draft, update } = usePanel();
  const [text, setText] = useState('');
  const skills = draft.skills;
  const setSkills = (fn: (s: string[]) => string[]) => update((c) => ({ ...c, skills: fn(c.skills) }));

  const add = () => {
    const names = text.split(',').map((s) => s.trim()).filter((s) => s && !skills.includes(s));
    if (names.length) setSkills((all) => [...all, ...names]);
    setText('');
  };

  return (
    <div className="fade-up">
      <PageHeader title="Skills" subtitle="Shown as tags on your Skills page. Add several at once with commas." />
      <Card className="p-5">
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Velocity, LuckPerms, Geyser" />
          <Button variant="primary" icon={<Plus size={15} />} disabled={!text.trim()}>Add</Button>
        </form>
        <div className="mt-5 flex flex-wrap gap-2">
          {skills.map((s, i) => (
            <span key={s} className="group inline-flex items-center gap-0.5 pl-3 pr-1 py-1 rounded-lg bg-bg border border-line text-sm text-muted">
              <button type="button" title="Move left" onClick={() => setSkills((all) => move(all, i, i - 1))} className="hidden group-hover:inline-flex p-0.5 text-dim hover:text-ink disabled:opacity-30" disabled={i === 0}><ArrowLeft size={12} /></button>
              <span className="text-ink px-1">{s}</span>
              <button type="button" title="Move right" onClick={() => setSkills((all) => move(all, i, i + 1))} className="hidden group-hover:inline-flex p-0.5 text-dim hover:text-ink disabled:opacity-30" disabled={i === skills.length - 1}><ArrowRight size={12} /></button>
              <button type="button" title="Remove" onClick={() => setSkills((all) => all.filter((x) => x !== s))} className="p-1 rounded-md text-dim hover:text-ink hover:bg-white/5"><X size={13} /></button>
            </span>
          ))}
          {skills.length === 0 && <p className="text-sm text-dim">No skills yet.</p>}
        </div>
      </Card>
    </div>
  );
};
