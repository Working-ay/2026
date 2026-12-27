import { useEffect, useSyncExternalStore } from 'react';

export interface OpenFile {
  path: string;
  original: string | null;
  value: string;
  ref: string;
  bom?: boolean;
  deleted?: boolean;
  open: boolean;
}

type Scope = { files: OpenFile[]; active: string | null };

const empty: Scope = { files: [], active: null };
const scopes = new Map<string, Scope>();
const listeners = new Set<() => void>();

const set = (scope: string, next: Scope) => {
  scopes.set(scope, next);
  listeners.forEach((l) => l());
};

export const changed = (f: OpenFile) => Boolean(f.deleted) || f.original === null || f.value !== f.original;
export const getScope = (scope: string) => scopes.get(scope) || empty;

export const buffers = {
  put(scope: string, file: OpenFile, focus = true) {
    const s = getScope(scope);
    const exists = s.files.some((f) => f.path === file.path);
    set(scope, { files: exists ? s.files.map((f) => (f.path === file.path ? file : f)) : [...s.files, file], active: focus ? file.path : s.active });
  },
  patch(scope: string, path: string, p: Partial<OpenFile>) {
    const s = getScope(scope);
    set(scope, { ...s, files: s.files.map((f) => (f.path === path ? { ...f, ...p } : f)) });
  },
  focus(scope: string, path: string | null) {
    set(scope, { ...getScope(scope), active: path });
  },
  drop(scope: string, path: string) {
    const s = getScope(scope);
    const shown = s.files.filter((f) => f.open && !f.deleted);
    const at = shown.findIndex((f) => f.path === path);
    const next = shown[at + 1] || shown[at - 1];
    set(scope, { files: s.files.filter((f) => f.path !== path), active: s.active === path ? next?.path || null : s.active });
  },
  replace(scope: string, files: OpenFile[], active: string | null) {
    set(scope, { files, active });
  },
};

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

export const useBuffers = (scope: string) => useSyncExternalStore(subscribe, () => getScope(scope));

export function useLeaveGuard() {
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if ([...scopes.values()].some((s) => s.files.some(changed))) e.preventDefault();
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, []);
}
