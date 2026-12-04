import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch } from 'react-redux';
import { motion } from 'motion/react';
import { Eye, EyeOff, ImagePlus, RefreshCw, Trash2, X } from 'lucide-react';
import { DEPARTMENTS, departmentLabel } from '../../shared/departments.js';
import { discardUpload } from '../lib/api.js';
import { ProductCard } from '../components/MarketPage.jsx';
import { saveProduct } from './store.js';
import { DropZone, Field, Select, Spinner, TextArea, TextInput, Toggle, useConfirm, useUpload } from './ui.jsx';

const EMPTY = {
  name: '',
  amharicName: '',
  department: '',
  shortDesc: '',
  fullDesc: '',
  culinaryUse: '',
  origin: '',
  freshStatus: '',
  unitExample: '',
  tags: [],
  image: '',
  imagePublicId: null,
  inStock: true,
  bulkAvailable: false,
  isSignature: false,
  isActive: true,
};

const pick = (p) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p?.[k] ?? EMPTY[k]]));

/** Numbered form section, like the step labels on the home page */
const Section = ({ n, title, desc, children }) => (
  <section className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
    <header className="flex items-start gap-3">
      <span className="font-display text-[15px] font-bold leading-6 text-accent/60 tabular-nums">0{n}</span>
      <div>
        <h3 className="font-display text-[16px] font-semibold leading-6 text-ink">{title}</h3>
        {desc && <p className="mt-0.5 text-[12.5px] text-muted">{desc}</p>}
      </div>
    </header>
    <div className="mt-5 space-y-5">{children}</div>
  </section>
);

/** Tag chips: Enter or comma adds, Backspace on empty removes last */
const TagInput = ({ value, onChange, error }) => {
  const [draft, setDraft] = useState('');
  const add = () => {
    const t = draft.trim().replace(/,$/, '');
    if (t && !value.includes(t) && value.length < 8) onChange([...value, t]);
    setDraft('');
  };
  return (
    <div
      className={`flex min-h-[46px] flex-wrap items-center gap-1.5 rounded-xl border bg-forest-950/50 px-2.5 py-2 focus-within:ring-2 ${
        error ? 'border-berbere-400/70 focus-within:ring-berbere-400/20' : 'border-line focus-within:border-gold-400 focus-within:ring-gold-400/15'
      }`}
    >
      {value.map((t) => (
        <span key={t} className="flex items-center gap-1 rounded-full border border-line-strong bg-panel-2 py-1 pl-2.5 pr-1 text-[12.5px] text-ink">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} className="grid h-5 w-5 place-items-center rounded-full text-muted hover:bg-berbere-600/30 hover:text-ink" aria-label={`Remove ${t}`}>
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        id="tags"
        value={draft}
        onChange={(e) => (e.target.value.endsWith(',') ? (setDraft(e.target.value), setTimeout(add)) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.preventDefault(), add());
          if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
        placeholder={value.length ? '' : 'e.g. Best Seller, Gluten-Free'}
        className="min-w-[120px] flex-1 bg-transparent px-1 py-1 text-[14px] text-ink placeholder:text-muted/60 focus:outline-none"
      />
    </div>
  );
};

/**
 * Add / edit product — centered modal (full screen on phones).
 * Left: the live product card customers will see (the photo is uploaded right on it) + visibility.
 * Right: the details, in numbered sections.
 */
export const ProductEditor = ({ product, onClose, onSaved }) => {
  const isNew = !product;
  const dispatch = useDispatch();
  const initial = useMemo(() => pick(product), [product]);
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const confirm = useConfirm();
  const uploads = useRef([]); // files uploaded in this session (cleaned up if not saved)
  const { upload, progress, error: uploadError, busy } = useUpload({ target: 'products' });
  const fileInput = useRef(null);

  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const requestClose = async () => {
    if (saving) return;
    if (dirty && !(await confirm({ title: 'Discard changes?', body: 'Your edits to this product will be lost.', confirmLabel: 'Discard', danger: true }))) return;
    uploads.current.forEach((u) => discardUpload(u));
    onClose();
  };

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !document.querySelector('[role=alertdialog]') && requestClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const onFile = async (file) => {
    const r = await upload(file);
    if (!r) return;
    uploads.current.push(r.publicId);
    setForm((f) => ({ ...f, image: r.url, imagePublicId: r.publicId }));
    setErrors((e) => ({ ...e, image: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    // client-side checks mirror the server so errors show instantly
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter the product name';
    if (!form.department) errs.department = 'Choose a department';
    if (!form.shortDesc.trim()) errs.shortDesc = 'Required — shown on the product card';
    if (!form.image) errs.image = 'Upload a product photo';
    if (Object.keys(errs).length) {
      setErrors(errs);
      setFormError('Please fix the highlighted fields.');
      document.getElementById(Object.keys(errs)[0])?.focus();
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const { product: saved } = await dispatch(saveProduct({ id: product?.id, data: form })).unwrap();
      // extra uploads that weren't kept (photo replaced twice etc.) → clean up
      uploads.current.filter((u) => u !== saved.imagePublicId).forEach((u) => discardUpload(u));
      onSaved(saved, isNew);
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err.message || 'Could not save. Please try again.');
      setSaving(false);
    }
  };

  const preview = {
    ...form,
    id: product?.id || 'preview',
    departmentLabel: form.department ? departmentLabel(form.department) : 'Department',
    name: form.name || 'Product name',
    shortDesc: form.shortDesc || 'Short description',
  };

  return createPortal(
    <div className="theme-dark fixed inset-0 z-[80] flex items-stretch justify-center sm:items-center sm:p-4 lg:p-6">
      <motion.div
        className="absolute inset-0 bg-forest-950/80 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        onMouseDown={requestClose}
      />
      <motion.form
        onSubmit={submit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex h-full w-full max-w-[1100px] flex-col overflow-hidden bg-canvas shadow-[0_50px_100px_-40px_rgb(0_0_0/0.95)] sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-[26px] sm:border sm:border-line-strong lg:max-h-[calc(100dvh-3rem)]"
      >
        <div className="tibeb shrink-0" aria-hidden />

        {/* Header */}
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="h-[2px] w-4 rounded-full bg-berbere-500" aria-hidden />
              {isNew ? 'New product' : 'Edit product'}
            </p>
            <h2 id="editor-title" className="mt-1 truncate font-display text-[21px] font-semibold tracking-[-0.01em] text-ink">
              {form.name || (isNew ? 'Untitled product' : product.name)}
            </h2>
          </div>
          <button type="button" onClick={requestClose} className="icon-btn h-10 w-10 shrink-0" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[300px_1fr] lg:gap-8">
            {/* Left: live card + photo + visibility */}
            <aside className="space-y-4 lg:sticky lg:top-0 lg:self-start">
              <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-muted">What customers see</p>

              <div id="image" tabIndex={-1} className="mx-auto w-full max-w-[300px] outline-none">
                {form.image ? (
                  <div className="relative">
                    <div className="pointer-events-none">
                      <ProductCard item={preview} onSelect={() => {}} />
                    </div>
                    {busy && (
                      <span className="absolute inset-x-0 top-0 grid aspect-square place-items-center rounded-t-[18px] bg-forest-950/75 text-[13px] font-semibold text-ink">
                        <span className="flex items-center gap-2"><Spinner /> {Math.round((progress || 0) * 100)}%</span>
                      </span>
                    )}
                  </div>
                ) : (
                  <DropZone
                    onFile={onFile}
                    busy={busy}
                    progress={progress}
                    error={uploadError || errors.image}
                    title="Upload product photo"
                    hint="Square photo · JPG, PNG or WebP · up to 10 MB"
                    className="aspect-square"
                  />
                )}
              </div>

              {form.image && (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="btn btn-ghost btn-sm flex-1 disabled:opacity-60">
                    {busy ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
                    Replace photo
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setForm((f) => ({ ...f, image: '', imagePublicId: null }))}
                    className="btn btn-sm border border-line text-muted hover:border-berbere-400/60 hover:text-berbere-300"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => (e.target.files[0] && onFile(e.target.files[0]), (e.target.value = ''))} />
                </div>
              )}
              {form.image && uploadError && <p className="text-[12.5px] text-berbere-300">{uploadError}</p>}

              {/* Visibility — the most important switch, kept next to the card */}
              <button
                type="button"
                onClick={() => set('isActive')(!form.isActive)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                  form.isActive ? 'border-forest-300/40 bg-forest-300/10' : 'border-line-strong bg-panel'
                }`}
                aria-pressed={form.isActive}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${form.isActive ? 'bg-forest-300/20 text-fresh' : 'bg-panel-2 text-muted'}`}>
                  {form.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink">{form.isActive ? 'Visible on website' : 'Hidden from website'}</span>
                  <span className="block text-[12px] text-muted">{form.isActive ? 'Customers can see this product.' : 'Only admins can see it.'}</span>
                </span>
                <span className="text-[12px] font-semibold text-accent">{form.isActive ? 'Hide' : 'Show'}</span>
              </button>
            </aside>

            {/* Right: details */}
            <div className="min-w-0 space-y-5">
              <Section n={1} title="Basics" desc="Name, department and the one-line card text.">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Product name" htmlFor="name" error={errors.name} count={form.name.length} max={80}>
                    <TextInput id="name" value={form.name} onChange={set('name')} placeholder="e.g. Teff Injera" error={errors.name} autoFocus={isNew} />
                  </Field>
                  <Field label="Amharic name" htmlFor="amharicName" optional error={errors.amharicName}>
                    <TextInput id="amharicName" value={form.amharicName} onChange={set('amharicName')} placeholder="የጤፍ እንጀራ" className="amharic" />
                  </Field>
                </div>
                <Field label="Department" htmlFor="department" error={errors.department}>
                  <Select id="department" value={form.department} onChange={set('department')} error={errors.department}>
                    <option value="" disabled>Choose a department…</option>
                    {DEPARTMENTS.map((d) => (
                      <option key={d.key} value={d.key}>{d.label}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Short description" htmlFor="shortDesc" hint="One line shown on the product card." error={errors.shortDesc} count={form.shortDesc.length} max={90}>
                  <TextInput id="shortDesc" value={form.shortDesc} onChange={set('shortDesc')} placeholder="e.g. Fresh daily sourdough injera" error={errors.shortDesc} />
                </Field>
              </Section>

              <Section n={2} title="Description" desc="Shown when a customer opens the product.">
                <Field label="Full description" htmlFor="fullDesc" optional error={errors.fullDesc} count={form.fullDesc.length} max={1200}>
                  <TextArea id="fullDesc" rows={4} value={form.fullDesc} onChange={set('fullDesc')} error={errors.fullDesc} />
                </Field>
                <Field label="Culinary use" htmlFor="culinaryUse" optional error={errors.culinaryUse} count={form.culinaryUse.length} max={600}>
                  <TextArea id="culinaryUse" rows={3} value={form.culinaryUse} onChange={set('culinaryUse')} placeholder="How customers cook or serve it" error={errors.culinaryUse} />
                </Field>
              </Section>

              <Section n={3} title="Details">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Size / unit" htmlFor="unitExample" optional error={errors.unitExample}>
                    <TextInput id="unitExample" value={form.unitExample} onChange={set('unitExample')} placeholder="e.g. Sold by the pound (lb)" />
                  </Field>
                  <Field label="Freshness label" htmlFor="freshStatus" optional error={errors.freshStatus}>
                    <TextInput id="freshStatus" value={form.freshStatus} onChange={set('freshStatus')} placeholder="e.g. Fresh Daily" />
                  </Field>
                </div>
                <Field label="Origin" htmlFor="origin" optional error={errors.origin}>
                  <TextInput id="origin" value={form.origin} onChange={set('origin')} placeholder="Where it comes from" />
                </Field>
                <Field label="Tags" htmlFor="tags" optional hint="Press Enter after each tag · up to 8" error={errors.tags}>
                  <TagInput value={form.tags} onChange={set('tags')} error={errors.tags} />
                </Field>
              </Section>

              <Section n={4} title="Badges & stock">
                <div className="-my-1 divide-y divide-line">
                  <div className="py-3.5"><Toggle checked={form.inStock} onChange={set('inStock')} label="In stock" description="Turn off to show “Out of stock”." /></div>
                  <div className="py-3.5"><Toggle checked={form.bulkAvailable} onChange={set('bulkAvailable')} label="Wholesale / bulk available" description="Shows the “Wholesale” badge." /></div>
                  <div className="py-3.5"><Toggle checked={form.isSignature} onChange={set('isSignature')} label="Signature product" description="Featured first on the home page with a red “Signature” badge." /></div>
                </div>
              </Section>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-line bg-canvas/95 px-5 py-3.5 backdrop-blur sm:px-7">
          <p className="min-w-0 truncate text-[13px]" role="alert">
            {formError ? (
              <span className="text-berbere-300">{formError}</span>
            ) : dirty ? (
              <span className="flex items-center gap-2 text-muted"><span className="h-1.5 w-1.5 rounded-full bg-gold-400" aria-hidden />Unsaved changes</span>
            ) : null}
          </p>
          <div className="flex shrink-0 gap-2.5">
            <button type="button" onClick={requestClose} className="btn btn-ghost btn-sm">Cancel</button>
            <button type="submit" disabled={saving || busy || (!isNew && !dirty)} className="btn btn-gold btn-sm min-w-[136px] disabled:opacity-60">
              {saving ? <Spinner /> : !form.image && isNew ? <ImagePlus className="h-4 w-4" /> : null}
              {saving ? 'Saving…' : isNew ? 'Add product' : 'Save changes'}
            </button>
          </div>
        </footer>
      </motion.form>
    </div>,
    document.body
  );
};
