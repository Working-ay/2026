import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, X } from 'lucide-react';
import { call } from '../../lib/workspaces';
import { usePanel } from '../context';
import { Button, Card, ConfirmButton, Field, IconButton, ImageField, Input, TextArea, useToast } from '../ui';
import { useWorkspace } from './shared';

export const SettingsTab: React.FC = () => {
  const { ws, save } = useWorkspace();
  const { onError } = usePanel();
  const toast = useToast();
  const navigate = useNavigate();
  const [info, setInfo] = useState({ name: ws.name, address: ws.address, description: ws.description, logo: ws.logo, panelUrl: ws.panelUrl });
  const [links, setLinks] = useState(ws.links);
  const [busy, setBusy] = useState('');

  const submit = (key: string, data: Record<string, unknown>, done: string) => async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(key);
    const ok = await save(data);
    setBusy('');
    if (ok) toast(done);
    return ok;
  };

  const remove = async () => {
    try {
      await call('remove', { id: ws.id });
      toast(`${ws.name} deleted`);
      navigate('/panel/workspaces', { replace: true });
    } catch (e) {
      onError(e);
    }
  };

  const infoChanged = info.name !== ws.name || info.address !== ws.address || info.description !== ws.description || info.logo !== ws.logo || info.panelUrl !== ws.panelUrl;
  const linksChanged = JSON.stringify(links) !== JSON.stringify(ws.links);

  return (
    <div className="max-w-3xl space-y-4">
      <Card className="p-5 md:p-6">
        <form onSubmit={submit('info', info, 'Saved')}>
          <h2 className="font-serif text-xl">Details</h2>
          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            <Field label="Name"><Input value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></Field>
            <Field label="Domain or IP" hint="Add :port if it isn't 25565"><Input value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} placeholder="play.example.net" spellCheck={false} /></Field>
            <Field label="Panel link" hint="Just a shortcut. It isn't signed into anything." className="sm:col-span-2"><Input value={info.panelUrl} onChange={(e) => setInfo({ ...info, panelUrl: e.target.value })} placeholder="https://panel.example.net" spellCheck={false} /></Field>
            <Field label="Description" className="sm:col-span-2"><TextArea rows={2} value={info.description} onChange={(e) => setInfo({ ...info, description: e.target.value })} /></Field>
            <div className="sm:col-span-2"><span className="block text-xs text-muted mb-1.5">Logo (the server's own icon is used if empty)</span><ImageField square maxSize={400} value={info.logo} onChange={(logo) => setInfo((i) => ({ ...i, logo }))} /></div>
          </div>
          <Button variant="primary" className="mt-5" loading={busy === 'info'} disabled={!infoChanged || !info.name.trim()}>Save</Button>
        </form>
      </Card>

      <Card className="p-5 md:p-6">
        <h2 className="font-serif text-xl">Links</h2>
        <p className="mt-1 text-sm text-muted">Discord, docs, phpMyAdmin, a spark report, anything you open a lot.</p>
        <div className="mt-4 space-y-2">
          {links.map((l, i) => (
            <div key={l.id} className="flex gap-2"><Input value={l.label} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Label" aria-label="Label" className="!w-1/3" /><Input value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://…" aria-label="Link" spellCheck={false} /><IconButton label="Remove link" className="mt-1" onClick={() => setLinks(links.filter((_, j) => j !== i))}><X size={14} /></IconButton></div>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <Button icon={<Plus size={14} />} onClick={() => setLinks([...links, { id: Math.random().toString(36).slice(2, 12), label: '', url: '' }])}>Add link</Button>
          {linksChanged && <Button variant="primary" icon={<Check size={14} />} loading={busy === 'links'} onClick={async () => { const clean = links.filter((l) => l.url.trim()); if (await submit('links', { links: clean }, 'Links saved')()) setLinks(clean); }}>Save links</Button>}
        </div>
      </Card>

      <div className="flex justify-end"><ConfirmButton label="Delete workspace" confirmLabel="Click again. Its notes and log go too" onConfirm={remove} /></div>
    </div>
  );
};
