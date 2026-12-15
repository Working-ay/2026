import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Trash2, Upload, X, ArrowUp, ArrowDown, Info, AlertCircle } from 'lucide-react';
import { api, shrinkImage } from '../lib/api';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-bg hover:bg-white disabled:hover:bg-ink',
  secondary: 'border border-line bg-surface text-ink hover:bg-white/[0.06]',
  ghost: 'text-muted hover:text-ink hover:bg-white/5',
  danger: 'border border-line text-muted hover:text-ink hover:bg-white/[0.06]',
};

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  loading?: boolean;
}> = ({ variant = 'secondary', size = 'md', icon, loading, children, className = '', disabled, ...rest }) => (
  <button
    {...rest}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
      size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
    } ${variants[variant]} ${className}`}
  >
    {loading ? <Loader2 size={size === 'sm' ? 13 : 15} className="animate-spin" /> : icon}
    {children}
  </button>
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }> = ({ label, children, className = '', ...rest }) => (
  <button
    {...rest}
    title={label}
    aria-label={label}
    className={`w-8 h-8 inline-flex items-center justify-center rounded-lg text-dim hover:text-ink hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-dim transition ${className}`}
  >
    {children}
  </button>
);

const fieldClass = 'w-full bg-bg border border-line rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-dim focus:border-white/25 transition-colors';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className = '', ...rest }, ref) => (
  <input ref={ref} {...rest} className={`${fieldClass} ${className}`} />
));

export const TextArea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className = '', value, ...rest }) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} value={value} rows={3} {...rest} className={`${fieldClass} resize-none leading-relaxed ${className}`} />;
};

export const Field: React.FC<{ label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ label, hint, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="block text-xs text-muted mb-1.5">{label}</span>
    {children}
    {hint && <span className="block text-xs text-dim mt-1.5">{hint}</span>}
  </label>
);

export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label?: string; hint?: string }> = ({ checked, onChange, label, hint }) => (
  <button type="button" onClick={() => onChange(!checked)} className="flex items-start gap-3 text-left group">
    <span className={`mt-0.5 w-9 h-5 rounded-full p-[3px] border transition-colors shrink-0 ${checked ? 'bg-ink border-ink' : 'bg-raised border-line'}`}>
      <span className={`block w-3 h-3 rounded-full transition-transform ${checked ? 'translate-x-4 bg-bg' : 'bg-dim'}`} />
    </span>
    {(label || hint) && (
      <span>
        {label && <span className="block text-sm text-ink">{label}</span>}
        {hint && <span className="block text-xs text-dim mt-0.5">{hint}</span>}
      </span>
    )}
  </button>
);

export const Segmented = <T extends string>({ value, options, onChange }: { value: T; options: { value: NoInfer<T>; label: string }[]; onChange: (v: NoInfer<T>) => void }) => (
  <div className="inline-flex p-0.5 rounded-xl bg-bg border border-line">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        onClick={() => onChange(o.value)}
        className={`px-3 py-1.5 rounded-[10px] text-xs font-medium transition-colors ${value === o.value ? 'bg-raised text-ink' : 'text-dim hover:text-ink'}`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</div>
);

export const PageHeader: React.FC<{ title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
    <div>
      <h1 className="font-serif text-3xl tracking-tight text-ink">{title}</h1>
      {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

export const Empty: React.FC<{ icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }> = ({ icon, title, text, action }) => (
  <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-white/10">
    <div className="w-11 h-11 mx-auto rounded-2xl bg-surface border border-line flex items-center justify-center text-muted">{icon}</div>
    <p className="mt-4 text-ink">{title}</p>
    {text && <p className="mt-1 text-sm text-dim max-w-sm mx-auto">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Badge: React.FC<{ tone?: 'default' | 'good' | 'bad' | 'wait'; children: React.ReactNode }> = ({ tone = 'default', children }) => {
  const dot = { default: 'bg-dim', good: 'bg-emerald-400', bad: 'bg-rose-400', wait: 'bg-amber-300' }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-line text-[11px] text-muted whitespace-nowrap">
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {children}
    </span>
  );
};

export const ConfirmButton: React.FC<{ onConfirm: () => void; label?: string; confirmLabel?: string; small?: boolean; icon?: React.ReactNode }> = ({ onConfirm, label = 'Delete', confirmLabel = 'Click again', small, icon }) => {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 2500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
      className={`inline-flex items-center gap-1.5 rounded-lg transition-colors ${small ? 'h-8 px-2 text-xs' : 'px-3 py-2 text-sm'} ${
        armed ? 'bg-rose-500/15 text-rose-300' : 'text-dim hover:text-ink hover:bg-white/5'
      }`}
      title={label}
    >
      {icon || <Trash2 size={14} />}
      {(armed || !small) && <span>{armed ? confirmLabel : label}</span>}
    </button>
  );
};

export const MoveButtons: React.FC<{ index: number; length: number; onMove: (from: number, to: number) => void }> = ({ index, length, onMove }) => (
  <>
    <IconButton label="Move up" disabled={index === 0} onClick={() => onMove(index, index - 1)}><ArrowUp size={14} /></IconButton>
    <IconButton label="Move down" disabled={index === length - 1} onClick={() => onMove(index, index + 1)}><ArrowDown size={14} /></IconButton>
  </>
);

export function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

type Toast = { id: number; text: string; tone: 'ok' | 'error' | 'info' };
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed z-[60] bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none w-[calc(100%-2rem)] max-w-sm">
        {toasts.map((t) => (
          <div key={t.id} className="pop pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-raised border border-white/10 shadow-2xl shadow-black text-sm text-ink">
            {t.tone === 'ok' && <Check size={15} className="text-emerald-400 shrink-0" />}
            {t.tone === 'error' && <AlertCircle size={15} className="text-rose-400 shrink-0" />}
            {t.tone === 'info' && <Info size={15} className="text-muted shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

export async function uploadImage(file: File, maxSize = 1800): Promise<string> {
  const { data, type } = await shrinkImage(file, maxSize);
  const r = await api<{ image: { url: string } }>('images', { method: 'POST', body: { name: file.name, type, data } });
  return r.image.url;
}

export const ImageField: React.FC<{ value?: string; onChange: (v: string) => void; maxSize?: number; square?: boolean }> = ({ value, onChange, maxSize = 1800, square }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file, maxSize));
      toast('Image uploaded');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className={`${square ? 'w-14 h-14' : 'w-20 h-14'} shrink-0 rounded-xl border border-dashed border-white/15 bg-bg overflow-hidden flex items-center justify-center text-dim hover:text-ink hover:border-white/30 transition-colors`}
        title="Upload image"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : value ? <img src={value} alt="" className="w-full h-full object-cover" /> : <Upload size={16} />}
      </button>
      <div className="flex-1 min-w-0 flex items-center gap-1">
        <Input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Upload, or paste an image link" />
        {value && <IconButton label="Remove image" onClick={() => onChange('')}><X size={14} /></IconButton>}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
};

export const Stars: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => (
  <div className="flex gap-1">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} type="button" onClick={() => onChange(n)} className={`text-lg leading-none transition-colors ${n <= value ? 'text-ink' : 'text-raised hover:text-dim'}`}>
        ★
      </button>
    ))}
  </div>
);

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string }> = ({ value, onChange, placeholder = 'Search' }) => (
  <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="sm:max-w-xs" />
);

export const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
