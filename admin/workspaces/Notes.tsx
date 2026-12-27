import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pin, Plus, StickyNote, X } from 'lucide-react';
import { timeAgo } from '../../lib/api';
import { Note, WorkspaceTask, call } from '../../lib/workspaces';
import { Rich } from '../../lib/text';
import { usePanel } from '../context';
import { Button, Card, ConfirmButton, IconButton, Input, Segmented } from '../ui';
import { useWorkspace } from './shared';

export const Tasks: React.FC<{ limit?: number }> = ({ limit }) => {
  const { ws, save, setWs } = useWorkspace();
  const [text, setText] = useState('');
  const write = async (tasks: WorkspaceTask[]) => {
    const before = ws;
    setWs({ ...ws, tasks });
    if (!(await save({ tasks }))) setWs(before);
  };
  const open = ws.tasks.filter((t) => !t.done);
  const list = limit ? open.slice(0, limit) : [...open, ...ws.tasks.filter((t) => t.done)];
  return (
    <Card className="p-4">
      <p className="text-sm text-ink">To do {open.length > 0 && <span className="text-dim ml-1">{open.length}</span>}</p>
      <ul className="mt-2">
        {list.map((t) => (
          <li key={t.id} className="group flex items-start gap-2.5 py-1.5">
            <input id={`task-${limit || 'all'}-${t.id}`} type="checkbox" checked={t.done} onChange={() => write(ws.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} className="mt-1 accent-white w-3.5 h-3.5 shrink-0" />
            <label htmlFor={`task-${limit || 'all'}-${t.id}`} className={`flex-1 text-sm break-words min-w-0 ${t.done ? 'line-through text-dim' : 'text-muted'}`}>{t.text}</label>
            <button onClick={() => write(ws.tasks.filter((x) => x.id !== t.id))} aria-label={`Remove ${t.text}`} className="p-1 text-dim hover:text-ink lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"><X size={12} /></button>
          </li>
        ))}
        {limit && open.length > limit && <li className="py-1 text-xs text-dim">and {open.length - limit} more</li>}
      </ul>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; write([...ws.tasks, { id: Math.random().toString(36).slice(2, 12), text: text.trim(), done: false }]); setText(''); }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task" aria-label="Add a task" className="!py-2" />
        <Button size="sm" disabled={!text.trim()} aria-label="Add task" icon={<Plus size={14} />} />
      </form>
    </Card>
  );
};

export const NotesTab: React.FC = () => {
  const { ws, tab } = useWorkspace();
  const { onError } = usePanel();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'write' | 'read'>('write');
  const [status, setStatus] = useState<'saved' | 'saving' | 'failed'>('saved');
  const pending = useRef(new Map<string, Note>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const batch = [...pending.current.values()];
    if (!batch.length) return chain.current;
    pending.current.clear();
    setStatus('saving');
    chain.current = chain.current.then(async () => {
      for (const note of batch) {
        try {
          await call('saveNote', { id: ws.id, note });
        } catch (e) {
          if (!pending.current.has(note.id)) pending.current.set(note.id, note);
          setStatus('failed');
          onError(e);
          return;
        }
      }
      if (!pending.current.size) setStatus('saved');
    });
    return chain.current;
  }, [ws.id, onError]);

  useEffect(() => {
    call<{ notes: Note[] }>('notes', { id: ws.id }).then((r) => setNotes(r.notes)).catch((e) => { setNotes([]); onError(e); });
    const onLeave = (e: BeforeUnloadEvent) => { if (pending.current.size) { flush(); e.preventDefault(); } };
    window.addEventListener('beforeunload', onLeave);
    return () => { window.removeEventListener('beforeunload', onLeave); flush(); };
  }, [ws.id, flush, onError]);

  useEffect(() => { if (tab !== 'notes') flush(); }, [tab, flush]);

  const edit = (note: Note, p: Partial<Note>) => {
    const next = { ...note, ...p, updatedAt: Date.now() };
    setNotes((all) => (all || []).map((n) => (n.id === note.id ? next : n)));
    pending.current.set(note.id, next);
    setStatus('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };

  const add = async () => {
    try {
      const { note } = await call<{ note: Note }>('saveNote', { id: ws.id, note: { title: '', body: '' } });
      setNotes((all) => [note, ...(all || [])]);
      setActive(note.id);
      setMode('write');
      setQ('');
    } catch (e) {
      onError(e);
    }
  };

  const remove = async (id: string) => {
    pending.current.delete(id);
    await chain.current;
    try {
      await call('deleteNote', { id: ws.id, noteId: id });
      setNotes((all) => (all || []).filter((n) => n.id !== id));
      setActive(null);
    } catch (e) {
      onError(e);
    }
  };

  const s = q.toLowerCase();
  const list = (notes || []).filter((n) => !s || `${n.title} ${n.body}`.toLowerCase().includes(s)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const note = notes?.find((n) => n.id === active) || null;

  return (
    <div className="grid lg:grid-cols-[300px_1fr] gap-3 items-start">
      <div className={`space-y-3 ${note ? 'hidden lg:block' : ''}`}>
        <Card className="overflow-hidden">
          <div className="p-2.5 flex gap-2 border-b border-line">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="!py-1.5 text-xs" />
            <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={add}>New</Button>
          </div>
          <ul className="max-h-[46vh] overflow-y-auto divide-y divide-line">
            {notes === null && <li className="h-16 animate-pulse bg-raised/40" />}
            {list.map((n) => (
              <li key={n.id}>
                <button onClick={() => { flush(); setActive(n.id); }} className={`w-full text-left px-4 py-3 ${n.id === active ? 'bg-white/[0.05]' : 'hover:bg-white/[0.02]'}`}>
                  <span className="flex items-center gap-2 text-sm text-ink"><span className="truncate flex-1">{n.title || n.body.split('\n')[0] || 'Untitled'}</span>{n.pinned && <Pin size={12} className="text-muted shrink-0" />}</span>
                  <span className="block text-xs text-dim mt-0.5">{timeAgo(n.updatedAt)}</span>
                </button>
              </li>
            ))}
            {notes && !list.length && <li className="p-6 text-center text-sm text-dim">{q ? 'Nothing matches that.' : 'No notes yet.'}</li>}
          </ul>
        </Card>
        <Tasks />
      </div>
      <Card className={`min-h-[60vh] flex-col ${note ? 'flex' : 'hidden lg:flex'}`}>
        {note ? (
          <>
            <div className="flex items-center gap-1 p-2.5 border-b border-line">
              <button onClick={() => { flush(); setActive(null); }} className="lg:hidden p-2 text-muted" aria-label="Back to notes"><ArrowLeft size={16} /></button>
              <Segmented value={mode} onChange={setMode} options={[{ value: 'write', label: 'Write' }, { value: 'read', label: 'Read' }]} />
              <span className="ml-auto text-xs text-dim" role="status">{status === 'saved' ? 'Saved' : status === 'saving' ? 'Saving…' : <button onClick={flush} className="text-rose-300">Not saved. Try again</button>}</span>
              <IconButton label={note.pinned ? 'Unpin' : 'Pin to overview'} aria-pressed={note.pinned} onClick={() => edit(note, { pinned: !note.pinned })}><Pin size={14} className={note.pinned ? 'text-ink' : ''} fill={note.pinned ? 'currentColor' : 'none'} /></IconButton>
              <ConfirmButton small onConfirm={() => remove(note.id)} />
            </div>
            {mode === 'write' ? (
              <div className="flex-1 flex flex-col p-5 md:p-7">
                <input value={note.title} onChange={(e) => edit(note, { title: e.target.value })} maxLength={200} placeholder="Title" aria-label="Title" className="bg-transparent font-serif text-2xl text-ink outline-none placeholder:text-dim" />
                <textarea value={note.body} onChange={(e) => edit(note, { body: e.target.value })} maxLength={50000} placeholder="Server details, what the owner asked for, things to remember…" aria-label="Note" className="mt-4 flex-1 min-h-[40vh] bg-transparent text-[15px] leading-relaxed text-muted outline-none resize-none placeholder:text-dim" />
              </div>
            ) : (
              <div className="p-5 md:p-7"><h2 className="font-serif text-2xl">{note.title || 'Untitled'}</h2><Rich text={note.body} className="mt-4 text-[15px] leading-relaxed text-muted break-words" /></div>
            )}
          </>
        ) : <div className="m-auto text-center px-6"><StickyNote size={20} className="mx-auto text-dim" /><p className="mt-3 text-sm text-muted">Pick a note, or write a new one</p></div>}
      </Card>
    </div>
  );
};
