// Admin state (Redux Toolkit).
// Data is fetched ONCE when the admin opens. After that, add / edit / delete / reorder / hide
// update the store directly from the server's reply — no refetching, tabs switch instantly.
import { configureStore, createAction, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../lib/api.js';

// sign-out clears everything so the next person starts fresh
export const resetAdmin = createAction('admin/reset');

const err = (e) => ({ message: e.message, status: e.status, fields: e.fields });
const pid = (id) => encodeURIComponent(id);

/* ───────── Products ───────── */

export const fetchProducts = createAsyncThunk(
  'products/fetch',
  async (_force, { rejectWithValue }) => {
    try {
      return (await api('products')).products;
    } catch (e) {
      return rejectWithValue(err(e));
    }
  },
  // already loaded (or loading) → skip, unless forced
  { condition: (force, { getState }) => force === true || getState().products.status === 'idle' || getState().products.status === 'error' }
);

export const saveProduct = createAsyncThunk('products/save', async ({ id, data }, { rejectWithValue }) => {
  try {
    const r = id
      ? await api(`products?id=${pid(id)}`, { method: 'PUT', body: data })
      : await api('products', { method: 'POST', body: data });
    return { product: r.product, isNew: !id };
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

export const setProductVisible = createAsyncThunk('products/visible', async ({ id, isActive }, { rejectWithValue }) => {
  try {
    return (await api(`products?id=${pid(id)}`, { method: 'PUT', body: { isActive } })).product;
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

export const deleteProduct = createAsyncThunk('products/delete', async (id, { rejectWithValue }) => {
  try {
    await api(`products?id=${pid(id)}`, { method: 'DELETE' });
    return id;
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

export const reorderProducts = createAsyncThunk('products/reorder', async ({ next }, { rejectWithValue }) => {
  try {
    await api('products', { method: 'PATCH', body: { order: next.map((p) => p.id) } });
    return true;
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

const productsSlice = createSlice({
  name: 'products',
  initialState: { items: [], status: 'idle', error: '' },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchProducts.pending, (s) => {
      s.status = s.items.length ? s.status : 'loading';
      s.error = '';
    })
      .addCase(fetchProducts.fulfilled, (s, a) => {
        s.items = a.payload;
        s.status = 'ready';
      })
      .addCase(fetchProducts.rejected, (s, a) => {
        if (!s.items.length) s.status = 'error';
        s.error = a.payload?.message || 'Could not load products.';
      })
      .addCase(saveProduct.fulfilled, (s, { payload: { product, isNew } }) => {
        if (isNew) s.items.push(product);
        else s.items = s.items.map((x) => (x.id === product.id ? product : x));
      })
      // optimistic: flip now, undo on failure
      .addCase(setProductVisible.pending, (s, { meta: { arg } }) => {
        const p = s.items.find((x) => x.id === arg.id);
        if (p) p.isActive = arg.isActive;
      })
      .addCase(setProductVisible.rejected, (s, { meta: { arg } }) => {
        const p = s.items.find((x) => x.id === arg.id);
        if (p) p.isActive = !arg.isActive;
      })
      .addCase(deleteProduct.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload);
      })
      .addCase(reorderProducts.pending, (s, { meta: { arg } }) => {
        s.items = arg.next;
      })
      .addCase(reorderProducts.rejected, (s, { meta: { arg } }) => {
        s.items = arg.prev;
      })
      .addCase(resetAdmin, () => ({ items: [], status: 'idle', error: '' }));
  },
});

/* ───────── Site images ───────── */

export const fetchMedia = createAsyncThunk(
  'media/fetch',
  async (_force, { rejectWithValue }) => {
    try {
      return (await api('media')).slots;
    } catch (e) {
      return rejectWithValue(err(e));
    }
  },
  { condition: (force, { getState }) => force === true || getState().media.status === 'idle' || getState().media.status === 'error' }
);

export const addMedia = createAsyncThunk('media/add', async ({ slot, url, publicId, type }, { rejectWithValue }) => {
  try {
    return (await api('media', { method: 'POST', body: { slot, url, publicId, type } })).media;
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

export const updateMedia = createAsyncThunk('media/update', async ({ id, draft }, { rejectWithValue }) => {
  try {
    return (await api(`media?id=${id}`, { method: 'PUT', body: draft })).media;
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

export const deleteMedia = createAsyncThunk('media/delete', async ({ id, slot }, { rejectWithValue }) => {
  try {
    await api(`media?id=${id}`, { method: 'DELETE' });
    return { id, slot };
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

export const reorderMedia = createAsyncThunk('media/reorder', async ({ slot, next }, { rejectWithValue }) => {
  try {
    await api('media', { method: 'PATCH', body: { slot, order: next.map((m) => m.id) } });
    return true;
  } catch (e) {
    return rejectWithValue(err(e));
  }
});

const mediaSlice = createSlice({
  name: 'media',
  initialState: { slots: {}, status: 'idle', error: '' },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchMedia.pending, (s) => {
      s.status = s.status === 'ready' ? s.status : 'loading';
      s.error = '';
    })
      .addCase(fetchMedia.fulfilled, (s, a) => {
        s.slots = a.payload;
        s.status = 'ready';
      })
      .addCase(fetchMedia.rejected, (s, a) => {
        if (s.status !== 'ready') s.status = 'error';
        s.error = a.payload?.message || 'Could not load images.';
      })
      .addCase(addMedia.fulfilled, (s, { payload: m }) => {
        (s.slots[m.slot] ||= []).push(m);
      })
      .addCase(updateMedia.fulfilled, (s, { payload: m }) => {
        s.slots[m.slot] = (s.slots[m.slot] || []).map((x) => (x.id === m.id ? m : x));
      })
      .addCase(deleteMedia.fulfilled, (s, { payload: { id, slot } }) => {
        s.slots[slot] = (s.slots[slot] || []).filter((x) => x.id !== id);
      })
      .addCase(reorderMedia.pending, (s, { meta: { arg } }) => {
        s.slots[arg.slot] = arg.next;
      })
      .addCase(reorderMedia.rejected, (s, { meta: { arg } }) => {
        s.slots[arg.slot] = arg.prev;
      })
      .addCase(resetAdmin, () => ({ slots: {}, status: 'idle', error: '' }));
  },
});

/* ───────── Store ───────── */


export const store = configureStore({
  reducer: { products: productsSlice.reducer, media: mediaSlice.reducer },
});
