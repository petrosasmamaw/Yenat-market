import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowDown, ArrowUp, GripVertical, PackageOpen, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { DEPARTMENTS } from '../../shared/departments.js';
import { SafeImg } from '../components/SafeImg.jsx';
import { ProductEditor } from './ProductEditor.jsx';
import { deleteProduct, fetchProducts, reorderProducts, setProductVisible } from './store.js';
import { Spinner, Switch, move, useConfirm, useDragSort, useToast } from './ui.jsx';

const STATUS = [
  { key: 'all', label: 'All' },
  { key: 'visible', label: 'Visible' },
  { key: 'hidden', label: 'Hidden' },
];

export const ProductsPanel = ({ onChanged }) => {
  const dispatch = useDispatch();
  const { items, status: loadStatus, error } = useSelector((s) => s.products);
  // fetched once per admin session (store skips if already loaded)
  const products = loadStatus === 'ready' || items.length ? items : null;
  const loadError = loadStatus === 'error' ? error : '';
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const confirm = useConfirm();
  const toast = useToast();

  const load = (force) => dispatch(fetchProducts(force));
  useEffect(() => {
    load();
  }, []);

  const q = query.trim().toLowerCase();
  const filtering = !!q || dept !== 'all' || status !== 'all';
  const shown = useMemo(
    () =>
      (products || []).filter(
        (p) =>
          (dept === 'all' || p.department === dept) &&
          (status === 'all' || (status === 'visible' ? p.isActive : !p.isActive)) &&
          (!q || p.name.toLowerCase().includes(q) || p.amharicName.includes(query.trim()))
      ),
    [products, dept, status, q, query]
  );

  const saveOrder = async (next) => {
    try {
      await dispatch(reorderProducts({ next, prev: products })).unwrap();
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const { handlers, overIndex } = useDragSort(products || [], saveOrder);

  const toggleVisible = async (p) => {
    const next = !p.isActive;
    try {
      await dispatch(setProductVisible({ id: p.id, isActive: next })).unwrap();
      toast(next ? `“${p.name}” is visible on the site` : `“${p.name}” is hidden from the site`);
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async (p) => {
    const ok = await confirm({
      title: `Delete “${p.name}”?`,
      body: 'The product and its photo will be permanently removed. To take it off the site temporarily, hide it instead.',
      confirmLabel: 'Delete product',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(deleteProduct(p.id)).unwrap();
      toast('Product deleted');
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  // the store is already updated by saveProduct — just close + notify
  const onSaved = (saved, isNew) => {
    setEditing(undefined);
    toast(isNew ? 'Product added' : 'Changes saved');
    onChanged();
  };

  const visibleCount = products?.filter((p) => p.isActive).length ?? 0;

  return (
    <div>
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink">Products</h1>
          <p className="mt-1 text-[14px] text-muted">
            {products ? `${products.length} products · ${visibleCount} visible on the website` : 'Loading…'}
          </p>
        </div>
        <button type="button" onClick={() => setEditing(null)} className="btn btn-gold btn-sm self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Add product
        </button>
      </div>

      {/* Toolbar */}
      <div className="mt-7 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products"
            aria-label="Search products"
            className="w-full rounded-full border border-line bg-panel py-2.5 pl-10 pr-4 text-[14px] text-ink placeholder:text-muted/70 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/15"
          />
        </label>
        <div className="flex gap-3">
          <select
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            aria-label="Department"
            className="min-w-0 flex-1 rounded-full border border-line bg-panel px-4 py-2.5 text-[14px] text-ink focus:border-gold-400 focus:outline-none lg:w-56 lg:flex-none"
          >
            <option value="all">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.key} value={d.key}>{d.short}</option>
            ))}
          </select>
          <div className="flex shrink-0 rounded-full border border-line bg-panel p-1" role="tablist" aria-label="Visibility">
            {STATUS.map((s) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={status === s.key}
                onClick={() => setStatus(s.key)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${status === s.key ? 'bg-gold-400 text-forest-950' : 'text-muted hover:text-ink'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-4 text-[12.5px] text-muted">
        {filtering ? 'Clear search and filters to change the order.' : 'Drag rows (or use the arrows) to set the order products appear on the website.'}
      </p>

      {/* List */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-panel">
        {loadError ? (
          <div className="px-6 py-14 text-center">
            <p className="text-[14px] text-berbere-300">{loadError}</p>
            <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={() => load(true)}>Try again</button>
          </div>
        ) : !products ? (
          <div className="flex items-center justify-center gap-2 py-16 text-[14px] text-muted"><Spinner /> Loading products…</div>
        ) : shown.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <PackageOpen className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-3 font-semibold text-ink">{products.length ? 'No products match' : 'No products yet'}</p>
            <p className="mt-1 text-[13.5px] text-muted">{products.length ? 'Try a different search or filter.' : 'Add your first product to show it on the website.'}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((p) => {
              const i = products.indexOf(p);
              const canSort = !filtering;
              return (
                <li
                  key={p.id}
                  {...(canSort ? handlers(i) : {})}
                  className={`group flex items-center gap-3 px-3 py-3 transition-colors sm:gap-4 sm:px-4 ${
                    overIndex === i ? 'bg-gold-400/10' : 'hover:bg-panel-2/60'
                  } ${!p.isActive ? 'opacity-[0.62]' : ''}`}
                >
                  {canSort && (
                    <div className="hidden shrink-0 items-center gap-1 sm:flex">
                      <GripVertical className="h-4 w-4 cursor-grab text-muted/60 active:cursor-grabbing" aria-hidden />
                      <span className="w-6 text-right text-[12px] tabular-nums text-muted">{i + 1}</span>
                    </div>
                  )}
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-panel-2">
                    <SafeImg src={p.image} width={120} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate font-semibold text-ink">{p.name}</span>
                      {p.isSignature && <span className="badge badge-red px-2 py-0.5 text-[9.5px]">Signature</span>}
                      {!p.isActive && <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10.5px] font-semibold text-muted">Hidden</span>}
                      {!p.inStock && <span className="rounded-full bg-berbere-600/15 px-2 py-0.5 text-[10.5px] font-semibold text-berbere-300">Out of stock</span>}
                    </p>
                    <p className="mt-0.5 truncate text-[12.5px] text-muted">
                      {p.departmentLabel}
                      {p.amharicName && <span className="amharic"> · {p.amharicName}</span>}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                    {canSort && (
                      <div className="hidden flex-col md:flex">
                        <button type="button" disabled={i === 0} onClick={() => saveOrder(move(products, i, i - 1))} className="grid h-5 w-7 place-items-center rounded text-muted hover:text-ink disabled:opacity-25" aria-label={`Move ${p.name} up`}>
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" disabled={i === products.length - 1} onClick={() => saveOrder(move(products, i, i + 1))} className="grid h-5 w-7 place-items-center rounded text-muted hover:text-ink disabled:opacity-25" aria-label={`Move ${p.name} down`}>
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <label className="flex items-center gap-2 px-1" title={p.isActive ? 'Visible on website' : 'Hidden from website'}>
                      <span className="hidden text-[12px] text-muted xl:inline">{p.isActive ? 'Visible' : 'Hidden'}</span>
                      <Switch checked={p.isActive} onChange={() => toggleVisible(p)} label={`Show ${p.name} on website`} />
                    </label>
                    <button type="button" onClick={() => setEditing(p)} className="flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-[13px] font-semibold text-ink transition-colors hover:border-gold-400 hover:text-accent">
                      <Pencil className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button type="button" onClick={() => remove(p)} className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-berbere-600/15 hover:text-berbere-300" aria-label={`Delete ${p.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {editing !== undefined && <ProductEditor product={editing} onClose={() => setEditing(undefined)} onSaved={onSaved} />}
    </div>
  );
};
