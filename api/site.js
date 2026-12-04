// GET /api/site — public data for the website: visible products (in order) + every image slot.
import { sql } from './_lib/db.js';
import { route, send } from './_lib/http.js';
import { toItem } from './_lib/products.js';
import { toMedia } from './_lib/media.js';
import { SLOT_KEYS } from '../shared/siteSlots.js';

export default route({
  GET: async (_req, res) => {
    const [products, media] = await Promise.all([
      sql`select * from products where is_active = true order by sort_order, created_at`,
      sql`select * from site_media order by slot, sort_order, id`,
    ]);
    // every place is listed, so a place the admin emptied shows a placeholder (not an old default)
    const slots = Object.fromEntries(SLOT_KEYS.map((k) => [k, []]));
    for (const m of media) (slots[m.slot] ||= []).push(toMedia(m));
    // public shape: drop admin-only fields
    const items = products.map((r) => {
      const { imagePublicId: _p, isActive: _a, sortOrder: _s, updatedAt: _u, ...item } = toItem(r);
      return item;
    });
    send(res, 200, { products: items, slots }, { 'Cache-Control': 'public, max-age=0, s-maxage=10, stale-while-revalidate=60' });
  },
});
