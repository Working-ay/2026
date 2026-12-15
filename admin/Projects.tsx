import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, FolderKanban, ChevronDown } from 'lucide-react';
import { SiteProject, uid } from '../lib/site';
import { usePanel } from './context';
import { Badge, Button, Card, ConfirmButton, Empty, Field, ImageField, Input, MoveButtons, PageHeader, SearchBox, Segmented, TextArea, move } from './ui';

export const ProjectsAdmin: React.FC = () => {
  const { draft, update } = usePanel();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'current' | 'past'>('all');
  const projects = draft.projects;

  const setProjects = (fn: (p: SiteProject[]) => SiteProject[]) => update((c) => ({ ...c, projects: fn(c.projects) }));
  const patch = (id: string, p: Partial<SiteProject>) => setProjects((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const add = () => {
    const p: SiteProject = { id: uid(), name: '', role: 'Developer', description: '', status: 'current' };
    setProjects((all) => [p, ...all]);
    setOpen(p.id);
    setFilter('all');
    setQ('');
  };

  useEffect(() => {
    if (params.get('new')) {
      add();
      setParams({}, { replace: true });
    }
  }, []);

  const shown = projects.filter((p) => (filter === 'all' || p.status === filter) && (!q || `${p.name} ${p.role}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="fade-up">
      <PageHeader
        title="Projects"
        subtitle={`${projects.filter((p) => p.status === 'current').length} current, ${projects.filter((p) => p.status === 'past').length} past. The order here is the order on your site.`}
        actions={<Button variant="primary" icon={<Plus size={15} />} onClick={add}>Add project</Button>}
      />

      {projects.length === 0 ? (
        <Empty icon={<FolderKanban size={18} />} title="No projects yet" action={<Button variant="primary" onClick={add}>Add your first project</Button>} />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-3 justify-between mb-4">
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'current', label: 'Current' }, { value: 'past', label: 'Past' }]} />
            <SearchBox value={q} onChange={setQ} placeholder="Search projects" />
          </div>
          <div className="space-y-2">
            {shown.map((p) => {
              const index = projects.indexOf(p);
              const isOpen = open === p.id;
              return (
                <Card key={p.id} className={`overflow-hidden transition-colors ${isOpen ? 'border-white/15' : ''}`}>
                  <div className="flex items-center gap-3 p-3 pr-2">
                    <button onClick={() => setOpen(isOpen ? null : p.id)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                      {p.logo ? (
                        <img src={p.logo} alt="" className="w-10 h-10 rounded-xl object-cover border border-line shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-raised flex items-center justify-center font-serif text-muted shrink-0">{p.name.charAt(0) || '?'}</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`truncate ${p.name ? 'text-ink' : 'text-dim'}`}>{p.name || 'New project'}</p>
                        <p className="text-xs text-dim truncate">{p.role}</p>
                      </div>
                      <Badge tone={p.status === 'current' ? 'good' : 'default'}>{p.status === 'current' ? 'Current' : 'Past'}</Badge>
                      <ChevronDown size={15} className={`text-dim transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    <div className="hidden sm:flex items-center">
                      <MoveButtons index={index} length={projects.length} onMove={(a, b) => setProjects((all) => move(all, a, b))} />
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-4 pb-5 pt-2 border-t border-line grid sm:grid-cols-2 gap-4 pop">
                      <Field label="Name"><Input value={p.name} onChange={(e) => patch(p.id, { name: e.target.value })} placeholder="JollySMP" autoFocus={!p.name} /></Field>
                      <Field label="Your role"><Input value={p.role} onChange={(e) => patch(p.id, { role: e.target.value })} placeholder="Developer" /></Field>
                      <Field label="Status">
                        <Segmented value={p.status} onChange={(v) => patch(p.id, { status: v })} options={[{ value: 'current', label: 'Current' }, { value: 'past', label: 'Past' }]} />
                      </Field>
                      <Field label="Dates (optional)"><Input value={p.date || ''} onChange={(e) => patch(p.id, { date: e.target.value })} placeholder="Jan 2026 – now" /></Field>
                      <Field label="Description" className="sm:col-span-2"><TextArea value={p.description} onChange={(e) => patch(p.id, { description: e.target.value })} placeholder="What you did there" /></Field>
                      <Field label="Logo" className="sm:col-span-2"><ImageField square value={p.logo} onChange={(v) => patch(p.id, { logo: v || undefined })} maxSize={400} /></Field>
                      <Field label="Discord invite"><Input value={p.discord || ''} onChange={(e) => patch(p.id, { discord: e.target.value || undefined })} placeholder="https://discord.gg/…" /></Field>
                      <Field label="Website"><Input value={p.website || ''} onChange={(e) => patch(p.id, { website: e.target.value || undefined })} placeholder="https://…" /></Field>
                      <Field label="Server IP"><Input value={p.ip || ''} onChange={(e) => patch(p.id, { ip: e.target.value || undefined })} placeholder="play.example.net" /></Field>
                      <div className="flex items-end justify-between gap-2">
                        <div className="sm:hidden flex"><MoveButtons index={index} length={projects.length} onMove={(a, b) => setProjects((all) => move(all, a, b))} /></div>
                        <div className="ml-auto"><ConfirmButton label="Delete project" onConfirm={() => setProjects((all) => all.filter((x) => x.id !== p.id))} /></div>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
            {shown.length === 0 && <p className="py-10 text-center text-sm text-dim">Nothing matches that.</p>}
          </div>
        </>
      )}
    </div>
  );
};
