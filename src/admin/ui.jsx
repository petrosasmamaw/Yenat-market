import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Loader2, UploadCloud, X } from 'lucide-react';
import { uploadToCloudinary } from '../lib/api.js';

/* ───────── Form controls ───────── */

export const inputCls =
  'w-full rounded-xl border bg-forest-950/50 px-3.5 py-2.5 text-[14.5px] text-ink placeholder:text-muted/60 transition-colors focus:outline-none focus:ring-2';
const stateCls = (error) =>
  error ? 'border-berbere-400/70 focus:border-berbere-400 focus:ring-berbere-400/20' : 'border-line focus:border-gold-400 focus:ring-gold-400/15';

export const Field = ({ label, hint, error, count, max, htmlFor, children, optional }) => (
  <div>
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted">optional</span>}
      </label>
      {max != null && (
        <span className={`text-[11.5px] tabular-nums ${count > max ? 'text-berbere-300' : 'text-muted'}`}>
          {count}/{max}
        </span>
      )}
    </div>
    {children}
    {error ? (
      <p className="mt-1.5 text-[12.5px] text-berbere-300">{error}</p>
    ) : (
      hint && <p className="mt-1.5 text-[12.5px] leading-snug text-muted">{hint}</p>
    )}
  </div>
);

export const TextInput = ({ error, className = '', ...props }) => (
  <input className={`${inputCls} ${stateCls(error)} ${className}`} aria-invalid={!!error} {...props} />
);

export const TextArea = ({ error, className = '', ...props }) => (
  <textarea className={`${inputCls} ${stateCls(error)} min-h-[96px] resize-y leading-relaxed ${className}`} aria-invalid={!!error} {...props} />
);

export const Select = ({ error, className = '', children, ...props }) => (
  <select className={`${inputCls} ${stateCls(error)} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23EDB12F%22 stroke-width=%222.5%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:12px] bg-[right_14px_center] bg-no-repeat pr-10 ${className}`} aria-invalid={!!error} {...props}>
    {children}
  </select>
);

/** iOS-style switch with label + description */
export const Toggle = ({ checked, onChange, label, description, disabled }) => (
  <label className={`flex cursor-pointer items-start justify-between gap-4 ${disabled ? 'opacity-50' : ''}`}>
    <span>
      <span className="block text-[14px] font-semibold text-ink">{label}</span>
      {description && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{description}</span>}
    </span>
    <Switch checked={checked} onChange={onChange} disabled={disabled} label={label} />
  </label>
);

export const Switch = ({ checked, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={(e) => {
      e.preventDefault();
      onChange(!checked);
    }}
    className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 ${
      checked ? 'border-gold-400 bg-gold-400' : 'border-line-strong bg-forest-950/60'
    }`}
  >
    <span
      className={`absolute top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full shadow transition-all duration-200 ${
        checked ? 'left-[22px] bg-forest-950' : 'left-[3px] bg-teff-100/80'
      }`}
    />
  </button>
);

export const Spinner = ({ className = 'h-4 w-4' }) => <Loader2 className={`animate-spin ${className}`} aria-hidden />;

/* ───────── Upload drop zone ───────── */

export const useUpload = ({ target, allowVideo }) => {
  const [progress, setProgress] = useState(null); // null = idle, 0..1 = uploading
  const [error, setError] = useState('');
  const upload = useCallback(
    async (file) => {
      setError('');
      setProgress(0);
      try {
        return await uploadToCloudinary(file, { target, allowVideo, onProgress: setProgress });
      } catch (e) {
        setError(e.message);
        return null;
      } finally {
        setProgress(null);
      }
    },
    [target, allowVideo]
  );
  return { upload, progress, error, setError, busy: progress !== null };
};

export const DropZone = ({ onFile, busy, progress, error, allowVideo, title, hint, className = '', compact }) => {
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);
  const accept = allowVideo ? 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp';
  const pick = (files) => files?.[0] && !busy && onFile(files[0]);

  return (
    <div className={className}>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          pick(e.dataTransfer.files);
        }}
        className={`group flex h-full w-full flex-col items-center justify-center rounded-2xl border border-dashed text-center transition-colors ${
          compact ? 'gap-1.5 p-4' : 'gap-2.5 p-6'
        } ${
          over ? 'border-gold-400 bg-gold-400/10' : error ? 'border-berbere-400/60 bg-berbere-900/10' : 'border-line-strong bg-forest-950/30 hover:border-gold-400/70 hover:bg-gold-400/[0.04]'
        }`}
      >
        {busy ? (
          <>
            <Spinner className="h-6 w-6 text-accent" />
            <span className="text-[13px] font-semibold text-ink">Uploading… {Math.round((progress || 0) * 100)}%</span>
            <span className="h-1 w-32 overflow-hidden rounded-full bg-line">
              <span className="block h-full bg-gold-400 transition-[width]" style={{ width: `${(progress || 0) * 100}%` }} />
            </span>
          </>
        ) : (
          <>
            <span className="grid h-10 w-10 place-items-center rounded-full border border-line-strong text-accent transition-colors group-hover:border-gold-400">
              <UploadCloud className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[13.5px] font-semibold text-ink">{title}</span>
            <span className="text-[12px] leading-snug text-muted">{hint}</span>
          </>
        )}
      </button>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={(e) => (pick(e.target.files), (e.target.value = ''))} />
      {error && <p className="mt-2 text-[12.5px] text-berbere-300">{error}</p>}
    </div>
  );
};

/* ───────── Confirm dialog ───────── */

const ConfirmCtx = createContext(() => Promise.resolve(false));
const ToastCtx = createContext(() => {});
export const useConfirm = () => useContext(ConfirmCtx);
export const useToast = () => useContext(ToastCtx);

export const AdminUiProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null);
  const [toasts, setToasts] = useState([]);

  const confirm = useCallback(
    (opts) => new Promise((resolve) => setDialog({ ...opts, resolve })),
    []
  );
  const toast = useCallback((message, tone = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const close = (v) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <ConfirmCtx.Provider value={confirm}>
      <ToastCtx.Provider value={toast}>
        {children}
        {dialog &&
          createPortal(
            <div className="fixed inset-0 z-[90] grid place-items-center bg-forest-950/80 p-4 backdrop-blur-sm" onClick={() => close(false)}>
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                className="w-full max-w-[400px] rounded-2xl border border-line-strong bg-panel p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <span className={`grid h-10 w-10 place-items-center rounded-full ${dialog.danger ? 'bg-berbere-600/15 text-berbere-300' : 'bg-gold-400/15 text-accent'}`}>
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <h2 id="confirm-title" className="mt-4 font-display text-[18px] font-semibold text-ink">{dialog.title}</h2>
                {dialog.body && <p className="mt-2 text-[14px] leading-relaxed text-body">{dialog.body}</p>}
                <div className="mt-6 flex justify-end gap-2.5">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => close(false)} autoFocus>
                    {dialog.cancelLabel || 'Cancel'}
                  </button>
                  <button type="button" className={`btn btn-sm ${dialog.danger ? 'btn-red' : 'btn-gold'}`} onClick={() => close(true)}>
                    {dialog.confirmLabel || 'Confirm'}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
        {createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[95] flex flex-col items-center gap-2 px-4" aria-live="polite">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-[13.5px] font-semibold shadow-xl ${
                  t.tone === 'error' ? 'border-berbere-400/50 bg-berbere-800 text-teff-50' : 'border-line-strong bg-forest-800 text-ink'
                }`}
              >
                {t.tone === 'error' ? <X className="h-4 w-4 text-berbere-300" /> : <Check className="h-4 w-4 text-forest-300" />}
                {t.message}
              </div>
            ))}
          </div>,
          document.body
        )}
      </ToastCtx.Provider>
    </ConfirmCtx.Provider>
  );
};

/** Shared drag-and-drop reorder for lists (mouse) — keyboard users get the arrow buttons. */
export const useDragSort = (items, onReorder) => {
  const dragIndex = useRef(null);
  const [overIndex, setOverIndex] = useState(null);
  const handlers = (i) => ({
    draggable: true,
    onDragStart: (e) => {
      dragIndex.current = i;
      e.dataTransfer.effectAllowed = 'move';
    },
    onDragOver: (e) => {
      e.preventDefault();
      if (overIndex !== i) setOverIndex(i);
    },
    onDragEnd: () => {
      dragIndex.current = null;
      setOverIndex(null);
    },
    onDrop: (e) => {
      e.preventDefault();
      const from = dragIndex.current;
      setOverIndex(null);
      if (from === null || from === i) return;
      onReorder(move(items, from, i));
    },
  });
  return { handlers, overIndex };
};

export const move = (arr, from, to) => {
  const next = [...arr];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};
