import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, ImageUp, Loader2, Upload } from 'lucide-react';
import { api, siteOrigin, prettyLink, timeAgo } from '../lib/api';
import { usePanel } from './context';
import { Card, ConfirmButton, Empty, IconButton, PageHeader, copyText, uploadImage, useToast } from './ui';

type Img = { id: string; url: string; name: string; size: number; createdAt: number };

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export const ImagesAdmin: React.FC = () => {
  const { onError } = usePanel();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<Img[] | null>(null);
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);

  const load = useCallback(() => api<{ images: Img[] }>('images').then((r) => setImages(r.images)).catch(onError), [onError]);
  useEffect(() => { load(); }, [load]);

  const upload = useCallback(async (files: File[]) => {
    const list = files.filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    setBusy((n) => n + list.length);
    let last = '';
    for (const f of list) {
      try {
        last = await uploadImage(f, 2400);
      } catch (e: any) {
        toast(e.message, 'error');
      } finally {
        setBusy((n) => n - 1);
      }
    }
    await load();
    if (last && (await copyText(`${siteOrigin()}${last}`))) toast(`Uploaded. ${prettyLink(last)} is copied`);
  }, [load, toast]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []);
      if (files.length) upload(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [upload]);

  const remove = async (id: string) => {
    try {
      await api(`images?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setImages((all) => (all || []).filter((x) => x.id !== id));
      toast('Image deleted');
    } catch (e) {
      onError(e);
    }
  };

  return (
    <div className="fade-up">
      <PageHeader title="Image links" subtitle="Upload a screenshot and get a short link on your own domain to share anywhere." />

      <div
        onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(Array.from(e.dataTransfer.files)); }}
        className={`cursor-pointer rounded-2xl border border-dashed p-10 text-center transition-colors ${drag ? 'border-white/40 bg-white/[0.04]' : 'border-white/15 bg-surface hover:bg-white/[0.02]'}`}
      >
        {busy ? <Loader2 size={22} className="mx-auto text-muted animate-spin" /> : <Upload size={22} className="mx-auto text-muted" />}
        <p className="mt-3 text-sm text-ink">{busy ? `Uploading ${busy}…` : 'Drop images, click to choose, or paste with Ctrl + V'}</p>
        <p className="mt-1 text-xs text-dim">Big images are shrunk automatically. The link is copied for you.</p>
        <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { upload(Array.from(e.target.files || [])); e.target.value = ''; }} />
      </div>

      <div className="mt-6">
        {images === null ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="aspect-video rounded-2xl bg-surface animate-pulse" />)}</div>
        ) : images.length === 0 ? (
          <Empty icon={<ImageUp size={18} />} title="No images yet" text="Anything you upload here, in the gallery or as a project logo shows up in this list." />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {images.map((img) => (
              <Card key={img.id} className="overflow-hidden">
                <a href={img.url} target="_blank" rel="noopener noreferrer" className="block aspect-video bg-raised">
                  <img src={img.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                </a>
                <div className="p-3 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-mono text-ink truncate">{prettyLink(img.url)}</p>
                    <p className="text-[11px] text-dim mt-0.5 truncate">{img.name} · {kb(img.size)} · {timeAgo(img.createdAt)}</p>
                  </div>
                  <IconButton label="Copy link" onClick={async () => { if (await copyText(`${siteOrigin()}${img.url}`)) toast('Link copied'); }}><Copy size={14} /></IconButton>
                  <ConfirmButton small onConfirm={() => remove(img.id)} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
