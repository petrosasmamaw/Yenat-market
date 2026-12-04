import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MARKET_ITEMS } from '../data/marketData.js';
import { defaultSlots } from '../../shared/siteSlots.js';
import { departmentLabel } from '../../shared/departments.js';

/**
 * Website content (products + images) from the database.
 * - Shows the last loaded copy instantly (saved in this browser), then refreshes.
 * - If the API can't be reached, falls back to the built-in content so the site never breaks.
 */
const CACHE_KEY = 'ym_site_v1';
const SIGNATURE = new Set(['siga-ye-tibs', 'siga-ye-kitfo', 'siga-ye-tire', 'siga-ye-chkna']);

const FALLBACK = {
  products: MARKET_ITEMS.map((p) => ({ ...p, departmentLabel: departmentLabel(p.department), isSignature: SIGNATURE.has(p.id) })),
  slots: defaultSlots(),
};

const readCache = () => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
};

const SiteDataContext = createContext({ data: FALLBACK, ready: true, refresh: () => {} });

export const SiteDataProvider = ({ children }) => {
  const [data, setData] = useState(readCache);
  const [ready, setReady] = useState(false);

  // fresh=true skips the CDN cache (used right after an admin edit)
  const refresh = useCallback(async (fresh = false) => {
    try {
      const res = await fetch(fresh ? `/api/site?v=${Date.now()}` : '/api/site', { credentials: 'same-origin' });
      if (!res.ok) throw new Error(String(res.status));
      const next = await res.json();
      if (!Array.isArray(next.products)) throw new Error('bad data');
      setData(next);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(next));
      } catch {
        /* storage full / blocked */
      }
    } catch {
      setData((d) => d || FALLBACK);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <SiteDataContext.Provider value={{ data: data || null, ready: ready || !!data, refresh }}>
      {children}
    </SiteDataContext.Provider>
  );
};

/** Visible products in display order (null while the very first load is in progress). */
export const useProducts = () => useContext(SiteDataContext).data?.products ?? null;

/** Items of one image place. While loading: undefined. Empty place: []. */
export const useSlot = (key) => useContext(SiteDataContext).data?.slots?.[key];

/** First image URL of a single-image place ('' when the admin left it empty). */
export const useSlotImage = (key) => {
  const items = useSlot(key);
  return items === undefined ? undefined : items[0]?.url || '';
};

export const useSiteRefresh = () => useContext(SiteDataContext).refresh;
