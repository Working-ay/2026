import React, { createContext, useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { MotdPart, Workspace } from '../../lib/workspaces';
import { IconButton } from '../ui';

export interface WorkspaceState {
  ws: Workspace;
  setWs: (ws: Workspace) => void;
  save: (data: Record<string, unknown>) => Promise<boolean>;
  tab: string;
  go: (tab: string) => void;
}

export const WorkspaceContext = createContext<WorkspaceState>(null as unknown as WorkspaceState);
export const useWorkspace = () => useContext(WorkspaceContext);

export function usePoll(fn: () => Promise<unknown>, ms: number, enabled: boolean, key: string) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      clearTimeout(timer);
      if (stopped || running || document.hidden) return;
      running = true;
      try { await latest.current(); } catch {}
      running = false;
      if (!stopped) timer = setTimeout(tick, ms);
    };
    const onVisible = () => { if (!document.hidden) tick(); };
    tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms, enabled, key]);
}

export const Dialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[55] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 font-sans text-ink" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`pop w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-white/10 shadow-2xl shadow-black outline-none`}>
        <div className="flex items-center justify-between pl-5 pr-3 pt-4">
          <h2 className="font-serif text-xl">{title}</h2>
          <IconButton label="Close" onClick={onClose}><X size={16} /></IconButton>
        </div>
        <div className="p-5 pt-4">{children}</div>
      </div>
    </div>,
    document.body
  );
};

export const Logo: React.FC<{ name: string; src?: string | null; size?: string }> = ({ name, src, size = 'w-11 h-11' }) =>
  src ? (
    <img src={src} alt="" className={`${size} rounded-xl object-cover border border-line shrink-0 bg-raised`} />
  ) : (
    <div className={`${size} rounded-xl bg-raised border border-line flex items-center justify-center font-serif text-lg text-muted uppercase shrink-0`}>{name.charAt(0)}</div>
  );

export const Motd: React.FC<{ parts: MotdPart[] }> = ({ parts }) => (
  <p className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
    {parts.map((p, i) => <span key={i} style={{ color: p.color, fontWeight: p.bold ? 600 : undefined }}>{p.text}</span>)}
  </p>
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className = '', ...rest }) => (
  <select {...rest} className={`bg-bg border border-line rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-white/25 transition-colors max-w-full ${className}`} />
);
