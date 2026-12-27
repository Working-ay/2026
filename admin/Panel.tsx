import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard, FileSignature, FolderKanban, Star, Images, Sparkles, Home, Scale, ImageUp, ExternalLink, LogOut, Loader2, Boxes,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { SiteContent, useSite, withDefaults } from '../lib/site';
import { Agreement, effectiveStatus } from '../lib/agreements';
import { PanelContext } from './context';
import { Button, ToastProvider, useToast } from './ui';
import { Overview } from './Overview';
import { AgreementsList, AgreementEditor } from './Agreements';
import { ProjectsAdmin } from './Projects';
import { ReviewsAdmin } from './Reviews';
import { GalleryAdmin } from './Gallery';
import { SkillsAdmin } from './Skills';
import { SiteAdmin } from './SiteSettings';
import { LegalAdmin } from './Legal';
import { ImagesAdmin } from './ImagesLibrary';

const Workspaces = lazy(() => import('./workspaces'));

const NAV = [
  { to: '/panel', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/panel/workspaces', label: 'Workspaces', icon: Boxes },
  { to: '/panel/agreements', label: 'Agreements', icon: FileSignature },
  { to: '/panel/projects', label: 'Projects', icon: FolderKanban },
  { to: '/panel/reviews', label: 'Reviews', icon: Star },
  { to: '/panel/gallery', label: 'Gallery', icon: Images },
  { to: '/panel/skills', label: 'Skills', icon: Sparkles },
  { to: '/panel/site', label: 'Home & notices', icon: Home },
  { to: '/panel/legal', label: 'Terms & privacy', icon: Scale },
  { to: '/panel/images', label: 'Image links', icon: ImageUp },
];

const PanelInner: React.FC = () => {
  const navigateNow = useNavigate();
  const navigateRef = useRef(navigateNow);
  navigateRef.current = navigateNow;
  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => navigateRef.current(to, opts), []);
  const inWorkspace = /^\/panel\/workspaces\/./.test(useLocation().pathname);
  const toast = useToast();
  const site = useSite();
  const [phase, setPhase] = useState<'checking' | 'ready'>('checking');
  const [saved, setSaved] = useState<SiteContent | null>(null);
  const [draft, setDraft] = useState<SiteContent | null>(null);
  const [saving, setSaving] = useState(false);
  const [agreements, setAgreementsState] = useState<Agreement[] | null>(null);

  const onError = useCallback((e: any) => {
    if (e instanceof ApiError && e.status === 401) {
      navigate('/login', { replace: true });
      return;
    }
    toast(e?.message || 'Something went wrong', 'error');
  }, [navigate, toast]);

  const reloadAgreements = useCallback(async () => {
    try {
      const r = await api<{ agreements: Agreement[] }>('agreements');
      setAgreementsState(r.agreements);
    } catch (e) {
      onError(e);
    }
  }, [onError]);

  useEffect(() => {
    (async () => {
      try {
        const auth = await api<{ authed: boolean }>('auth');
        if (!auth.authed) return navigate('/login', { replace: true });
        const r = await api<{ content: SiteContent | null }>(`content?fresh=${Date.now()}`);
        const c = withDefaults(r.content);
        setSaved(c);
        setDraft(c);
        setPhase('ready');
        reloadAgreements();
      } catch (e) {
        onError(e);
      }
    })();
  }, [navigate, onError, reloadAgreements]);

  const dirty = useMemo(() => !!draft && !!saved && JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const save = useCallback(async (note?: string) => {
    if (!draft) return false;
    setSaving(true);
    try {
      const r = await api<{ updatedAt: number }>('content', { method: 'PUT', body: { content: draft, note } });
      const next = { ...draft, updatedAt: r.updatedAt };
      setSaved(next);
      setDraft(next);
      site.setContent(next);
      toast('Saved. Your site is up to date.');
      return true;
    } catch (e) {
      onError(e);
      return false;
    } finally {
      setSaving(false);
    }
  }, [draft, site, toast, onError]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (dirty && !saving) save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [dirty, saving, save]);

  const signOut = async () => {
    await api('auth', { method: 'DELETE' }).catch(() => {});
    navigate('/login', { replace: true });
  };

  if (phase === 'checking' || !draft) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center text-dim">
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  const pending = agreements?.filter((a) => effectiveStatus(a) === 'pending').length || 0;

  const value = {
    draft,
    update: (fn: (c: SiteContent) => SiteContent) => setDraft((d) => (d ? fn(d) : d)),
    dirty,
    saving,
    save,
    discard: () => setDraft(saved),
    agreements,
    setAgreements: (fn: (a: Agreement[]) => Agreement[]) => setAgreementsState((a) => fn(a || [])),
    reloadAgreements,
    onError,
  };

  const navLink = (mobile: boolean) => ({ isActive }: { isActive: boolean }) =>
    mobile
      ? `shrink-0 px-3 py-1.5 rounded-lg text-sm transition-colors ${isActive ? 'bg-raised text-ink' : 'text-muted hover:text-ink'}`
      : `flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${isActive ? 'bg-raised text-ink' : 'text-muted hover:text-ink hover:bg-white/[0.04]'}`;

  return (
    <PanelContext.Provider value={value}>
      <div className="min-h-screen bg-bg text-ink font-sans">
        <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-line px-3 py-5">
          <Link to="/panel" className="flex items-center gap-2.5 px-3 mb-8">
            <span className="w-8 h-8 rounded-xl bg-ink text-bg flex items-center justify-center font-serif text-lg">A</span>
            <span>
              <span className="block font-serif text-lg leading-none">AyrixMC</span>
              <span className="block text-[11px] text-dim mt-1">Panel</span>
            </span>
          </Link>
          <nav className="space-y-0.5">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={navLink(false)}>
                <Icon size={16} className="shrink-0" />
                <span className="flex-1">{label}</span>
                {to === '/panel/agreements' && pending > 0 && (
                  <span className="min-w-5 h-5 px-1.5 rounded-full bg-ink text-bg text-[11px] font-medium flex items-center justify-center">{pending}</span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto space-y-0.5">
            <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-muted hover:text-ink hover:bg-white/[0.04] transition-colors">
              <ExternalLink size={16} /> View site
            </a>
            <button onClick={signOut} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-muted hover:text-ink hover:bg-white/[0.04] transition-colors">
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </aside>

        <div className="md:hidden sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-line">
          <div className="flex items-center justify-between px-4 h-14">
            <Link to="/panel" className="font-serif text-lg">AyrixMC <span className="text-dim text-sm font-sans">Panel</span></Link>
            <div className="flex items-center gap-1">
              <a href="/" target="_blank" rel="noopener noreferrer" className="p-2 text-muted hover:text-ink" aria-label="View site"><ExternalLink size={17} /></a>
              <button onClick={signOut} className="p-2 text-muted hover:text-ink" aria-label="Sign out"><LogOut size={17} /></button>
            </div>
          </div>
          <nav className="flex gap-1 px-3 pb-2 overflow-x-auto no-scrollbar">
            {NAV.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={navLink(true)}>{label}</NavLink>
            ))}
          </nav>
        </div>

        <main className="md:pl-60">
          <div className={`${inWorkspace ? 'max-w-[1500px]' : 'max-w-5xl'} mx-auto px-4 md:px-8 py-8 md:py-12 pb-32`}>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="workspaces/*" element={<Suspense fallback={<div className="h-64 rounded-2xl bg-surface animate-pulse" />}><Workspaces /></Suspense>} />
              <Route path="agreements" element={<AgreementsList />} />
              <Route path="agreements/new" element={<AgreementEditor />} />
              <Route path="agreements/:slug" element={<AgreementEditor />} />
              <Route path="projects" element={<ProjectsAdmin />} />
              <Route path="reviews" element={<ReviewsAdmin />} />
              <Route path="gallery" element={<GalleryAdmin />} />
              <Route path="skills" element={<SkillsAdmin />} />
              <Route path="site" element={<SiteAdmin />} />
              <Route path="legal" element={<LegalAdmin />} />
              <Route path="images" element={<ImagesAdmin />} />
              <Route path="*" element={<Overview />} />
            </Routes>
          </div>
        </main>

        {dirty && (
          <div className="fixed z-50 bottom-4 left-1/2 -translate-x-1/2 md:left-[calc(50%+7.5rem)] w-[calc(100%-2rem)] max-w-lg pop">
            <div className="flex items-center gap-3 pl-4 pr-2 py-2 rounded-2xl bg-raised border border-white/10 shadow-2xl shadow-black">
              <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
              <p className="flex-1 text-sm text-ink">You have unsaved changes</p>
              <Button variant="ghost" size="sm" onClick={value.discard} disabled={saving}>Discard</Button>
              <Button variant="primary" size="sm" onClick={() => save()} loading={saving}>Save</Button>
            </div>
          </div>
        )}
      </div>
    </PanelContext.Provider>
  );
};

const Panel: React.FC = () => (
  <ToastProvider>
    <PanelInner />
  </ToastProvider>
);

export default Panel;
