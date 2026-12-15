import React, { useRef, useState } from 'react';
import { ImagePlus, Images, Loader2 } from 'lucide-react';
import { GalleryItem, uid } from '../lib/site';
import { usePanel } from './context';
import { Button, Card, ConfirmButton, Empty, Input, MoveButtons, PageHeader, TextArea, move, uploadImage, useToast } from './ui';

export const GalleryAdmin: React.FC = () => {
  const { draft, update } = usePanel();
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const gallery = draft.gallery;

  const setGallery = (fn: (g: GalleryItem[]) => GalleryItem[]) => update((c) => ({ ...c, gallery: fn(c.gallery) }));
  const patch = (id: string, p: Partial<GalleryItem>) => setGallery((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const addFiles = async (files: FileList | null) => {
    const list = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const src = await uploadImage(file);
        setGallery((all) => [{ id: uid(), src, title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '), description: '' }, ...all]);
      } catch (e: any) {
        toast(e.message, 'error');
      } finally {
        setUploading((n) => n - 1);
      }
    }
    toast('Added. Give them a title, then save.', 'info');
  };

  return (
    <div className="fade-up">
      <PageHeader
        title="Gallery"
        subtitle="Screenshots of your work. Drop images anywhere on this page to add them."
        actions={
          <Button variant="primary" icon={uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} onClick={() => ref.current?.click()} disabled={uploading > 0}>
            {uploading ? `Uploading ${uploading}…` : 'Add screenshots'}
          </Button>
        }
      />
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />

      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
        {gallery.length === 0 ? (
          <Empty icon={<Images size={18} />} title="Your gallery is empty" text="Add screenshots of GUIs, holograms or setups you've made." action={<Button variant="primary" onClick={() => ref.current?.click()}>Add screenshots</Button>} />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gallery.map((g, i) => (
              <Card key={g.id} className="overflow-hidden flex flex-col">
                <a href={g.src} target="_blank" rel="noopener noreferrer" className="block aspect-video bg-raised overflow-hidden">
                  <img src={g.src} alt="" className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500" />
                </a>
                <div className="p-3 space-y-2 flex-1 flex flex-col">
                  <Input value={g.title} onChange={(e) => patch(g.id, { title: e.target.value })} placeholder="Title" />
                  <TextArea value={g.description || ''} onChange={(e) => patch(g.id, { description: e.target.value })} placeholder="Short description" rows={2} className="text-xs" />
                  <div className="flex items-center justify-between pt-1 mt-auto">
                    <div className="flex"><MoveButtons index={i} length={gallery.length} onMove={(a, b) => setGallery((all) => move(all, a, b))} /></div>
                    <ConfirmButton small onConfirm={() => setGallery((all) => all.filter((x) => x.id !== g.id))} />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
