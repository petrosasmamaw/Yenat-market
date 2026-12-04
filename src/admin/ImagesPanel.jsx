import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeft, ArrowRight, Check, GripVertical, Pencil, Play, Trash2, X } from 'lucide-react';
import { SITE_SLOTS } from '../../shared/siteSlots.js';
import { discardUpload } from '../lib/api.js';
import { addMedia, deleteMedia, fetchMedia, reorderMedia, updateMedia } from './store.js';
import { SafeImg } from '../components/SafeImg.jsx';
import { DropZone, Field, Select, Spinner, TextArea, TextInput, move, useConfirm, useDragSort, useToast, useUpload } from './ui.jsx';

const SECTIONS = [...new Set(SITE_SLOTS.map((s) => s.section))];

/** Thumbnail for an image or a video (first frame from Cloudinary). */
const MediaThumb = ({ item, width = 500, className = '' }) => {
  if (item.type === 'video') {
    const poster = item.url.replace(/\/video\/upload\/(?:[^/]*\/)?(v\d+)/, `/video/upload/so_0,f_auto,q_auto:good,w_${width}/$1`).replace(/\.mp4$/, '.jpg');
    return (
      <span className={`relative block ${className}`}>
        <img src={poster} alt="" className="h-full w-full object-cover" loading="lazy" />
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-forest-950/70 text-gold-300 backdrop-blur">
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </span>
        </span>
      </span>
    );
  }
  return <SafeImg src={item.url} width={width} alt="" className={`object-cover ${className}`} loading="lazy" />;
};

/* ───────── One-image place ───────── */

const SingleSlot = ({ def, items, onAdd, onDelete }) => {
  const current = items[0];
  const { upload, progress, error, busy } = useUpload({ target: 'site' });

  const onFile = async (file) => {
    const r = await upload(file);
    if (r && !(await onAdd(def.key, r))) discardUpload(r.publicId);
  };

  return (
    <div className="flex flex-col">
      <div className="relative overflow-hidden rounded-xl border border-line bg-forest-950/40" style={{ aspectRatio: def.aspect }}>
        {current ? (
          <>
            <MediaThumb item={current} width={700} className="h-full w-full" />
            <button
              type="button"
              onClick={() => onDelete(current, def)}
              className="absolute right-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-forest-950/80 px-3 py-1.5 text-[12.5px] font-semibold text-teff-50 backdrop-blur transition-colors hover:bg-berbere-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </>
        ) : (
          <DropZone onFile={onFile} busy={busy} progress={progress} title="Upload photo" hint="Drag here or click · up to 10 MB" className="absolute inset-0 [&>button]:rounded-xl" compact />
        )}
      </div>
      {error && <p className="mt-2 text-[12.5px] text-berbere-300">{error}</p>}
      <p className="mt-2 text-[12px] text-muted">{current ? 'To change it, delete this photo, then upload the new one.' : 'Empty — the website shows a placeholder here.'}</p>
    </div>
  );
};

/* ───────── Gallery (slider) place ───────── */

const SlideEditor = ({ item, onSave, onCancel }) => {
  const [draft, setDraft] = useState({ title: item.title, caption: item.caption, playbackRate: item.playbackRate || 1 });
  const [saving, setSaving] = useState(false);
  return (
    <div className="space-y-3 border-t border-line p-3">
      <Field label="Title" htmlFor={`t-${item.id}`} count={draft.title.length} max={90}>
        <TextInput id={`t-${item.id}`} value={draft.title} maxLength={90} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
      </Field>
      <Field label="Caption" htmlFor={`c-${item.id}`} count={draft.caption.length} max={240}>
        <TextArea id={`c-${item.id}`} rows={3} value={draft.caption} maxLength={240} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} />
      </Field>
      {item.type === 'video' && (
        <Field label="Playback speed" htmlFor={`r-${item.id}`}>
          <Select id={`r-${item.id}`} value={draft.playbackRate} onChange={(e) => setDraft({ ...draft, playbackRate: Number(e.target.value) })}>
            <option value={1}>Normal (1×)</option>
            <option value={1.5}>Faster (1.5×)</option>
            <option value={2}>Fast (2×)</option>
          </Select>
        </Field>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn btn-ghost btn-sm !min-h-9 !px-3.5"><X className="h-3.5 w-3.5" />Cancel</button>
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onSave(item, draft);
            setSaving(false);
          }}
          className="btn btn-gold btn-sm !min-h-9 !px-3.5"
        >
          {saving ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
          Save
        </button>
      </div>
    </div>
  );
};

const GallerySlot = ({ def, items, onAdd, onDelete, onReorder, onUpdate }) => {
  const [editingId, setEditingId] = useState(null);
  const { upload, progress, error, busy } = useUpload({ target: 'site', allowVideo: true });
  const { handlers, overIndex } = useDragSort(items, (next) => onReorder(def.key, next));
  const full = def.max && items.length >= def.max;

  const onFile = async (file) => {
    const r = await upload(file);
    if (r && !(await onAdd(def.key, r))) discardUpload(r.publicId, r.type);
  };

  return (
    <div>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((m, i) => (
          <li
            key={m.id}
            {...(editingId ? {} : handlers(i))}
            className={`flex flex-col overflow-hidden rounded-xl border bg-forest-950/40 transition-colors ${
              overIndex === i ? 'border-gold-400' : 'border-line'
            } ${editingId === m.id ? 'col-span-2 sm:col-span-3 lg:col-span-2' : ''}`}
          >
            <div className="relative" style={{ aspectRatio: editingId === m.id ? '16 / 9' : def.aspect }}>
              <MediaThumb item={m} width={400} className="absolute inset-0 h-full w-full" />
              <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-forest-950/80 py-1 pl-1.5 pr-2.5 text-[11.5px] font-bold tabular-nums text-teff-50 backdrop-blur">
                <GripVertical className="h-3.5 w-3.5 cursor-grab text-gold-300/80" aria-hidden />
                {i + 1}
              </span>
              {m.type === 'video' && <span className="badge badge-gold absolute right-2 top-2 px-2 py-0.5 text-[9.5px]">Video</span>}
            </div>
            {editingId === m.id ? (
              <SlideEditor
                item={m}
                onCancel={() => setEditingId(null)}
                onSave={async (item, draft) => (await onUpdate(item, draft)) && setEditingId(null)}
              />
            ) : (
              <div className="flex flex-1 flex-col p-2.5">
                <p className="line-clamp-2 min-h-[2.5em] text-[12.5px] font-semibold leading-snug text-ink">{m.title || <span className="font-normal text-muted">No title</span>}</p>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex">
                    <button type="button" disabled={i === 0} onClick={() => onReorder(def.key, move(items, i, i - 1))} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-panel-2 hover:text-ink disabled:opacity-25" aria-label="Move earlier">
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={i === items.length - 1} onClick={() => onReorder(def.key, move(items, i, i + 1))} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-panel-2 hover:text-ink disabled:opacity-25" aria-label="Move later">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex">
                    <button type="button" onClick={() => setEditingId(m.id)} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-panel-2 hover:text-accent" aria-label="Edit title and caption">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => onDelete(m, def)} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-berbere-600/15 hover:text-berbere-300" aria-label="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
        {!full && (
          <li style={{ aspectRatio: def.aspect }}>
            <DropZone onFile={onFile} busy={busy} progress={progress} allowVideo title="Add photo or video" hint="Photo ≤ 10 MB · video ≤ 100 MB" className="h-full" compact />
          </li>
        )}
      </ol>
      {error && <p className="mt-2 text-[12.5px] text-berbere-300">{error}</p>}
      <p className="mt-3 text-[12px] text-muted">
        {items.length} of {def.max} · Drag or use the arrows to reorder. Slide 1 shows first.
      </p>
    </div>
  );
};

/* ───────── Panel ───────── */

export const ImagesPanel = ({ onChanged }) => {
  const dispatch = useDispatch();
  const { slots: stored, status: loadStatus, error } = useSelector((s) => s.media);
  // fetched once per admin session (store skips if already loaded)
  const slots = loadStatus === 'ready' ? stored : null;
  const loadError = loadStatus === 'error' ? error : '';
  const confirm = useConfirm();
  const toast = useToast();

  const load = (force) => dispatch(fetchMedia(force));
  useEffect(() => {
    load();
  }, []);

  const onAdd = async (slot, r) => {
    try {
      await dispatch(addMedia({ slot, url: r.url, publicId: r.publicId, type: r.type })).unwrap();
      toast(r.type === 'video' ? 'Video added' : 'Photo uploaded');
      onChanged();
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  const onDelete = async (m, def) => {
    const ok = await confirm({
      title: m.type === 'video' ? 'Delete this video?' : 'Delete this photo?',
      body: def.kind === 'single' ? 'This place on the website will be empty until you upload a new photo.' : 'It will be removed from the slider.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(deleteMedia({ id: m.id, slot: def.key })).unwrap();
      toast('Deleted');
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const onReorder = async (slot, next) => {
    try {
      await dispatch(reorderMedia({ slot, next, prev: slots[slot] || [] })).unwrap();
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const onUpdate = async (m, draft) => {
    try {
      await dispatch(updateMedia({ id: m.id, draft })).unwrap();
      toast('Saved');
      onChanged();
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  return (
    <div>
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink">Site images</h1>
      <p className="mt-1 max-w-2xl text-[14px] text-muted">Every photo on the home page, grouped by section. Changes go live on the website within a few seconds.</p>

      {loadError ? (
        <div className="mt-8 rounded-2xl border border-line bg-panel px-6 py-14 text-center">
          <p className="text-[14px] text-berbere-300">{loadError}</p>
          <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={() => load(true)}>Try again</button>
        </div>
      ) : !slots ? (
        <div className="mt-8 flex items-center justify-center gap-2 py-16 text-[14px] text-muted"><Spinner /> Loading images…</div>
      ) : (
        <div className="mt-8 space-y-10">
          {SECTIONS.map((section) => {
            const defs = SITE_SLOTS.filter((s) => s.section === section);
            const singles = defs.filter((d) => d.kind === 'single');
            const galleries = defs.filter((d) => d.kind === 'gallery');
            return (
              <section key={section}>
                <h2 className="flex items-center gap-3 font-display text-[13px] font-semibold uppercase tracking-[0.16em] text-accent">
                  <span className="h-[2px] w-5 rounded-full bg-berbere-500" aria-hidden />
                  {section}
                </h2>
                <div className="mt-4 space-y-4">
                  {galleries.map((def) => (
                    <div key={def.key} className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
                      <SlotHeader def={def} />
                      <GallerySlot def={def} items={slots[def.key] || []} onAdd={onAdd} onDelete={onDelete} onReorder={onReorder} onUpdate={onUpdate} />
                    </div>
                  ))}
                  {singles.length > 0 && (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {singles.map((def) => (
                        <div key={def.key} className="rounded-2xl border border-line bg-panel p-4">
                          <SlotHeader def={def} />
                          <SingleSlot def={def} items={slots[def.key] || []} onAdd={onAdd} onDelete={onDelete} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

const SlotHeader = ({ def }) => (
  <div className="mb-4">
    <p className="flex items-center gap-2 font-semibold text-ink">
      {def.label}
      <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10.5px] font-semibold text-muted">
        {def.kind === 'single' ? '1 photo' : 'Slider'}
      </span>
    </p>
    <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{def.where}</p>
  </div>
);
