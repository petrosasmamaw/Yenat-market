// Admin-only site image management. Every action is a single database round trip.
// GET            → all slots { [slot]: [media] }
// POST           → add { slot, url, publicId, type, title, caption, playbackRate }
// PUT    ?id=    → edit { title, caption, playbackRate }
// DELETE ?id=    → remove (the uploaded file is deleted in the background)
// PATCH          → { slot, order: [id, ...] } reorder a gallery
import { sql } from './_lib/db.js';
import { route, send, readBody, getQuery, HttpError } from './_lib/http.js';
import { requireAdmin } from './_lib/auth.js';
import { toMedia } from './_lib/media.js';
import { destroyLater, isOwnAssetUrl } from './_lib/cloudinary.js';
import { getSlotDef } from '../shared/siteSlots.js';

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const rate = (v) => ([1, 1.5, 2].includes(Number(v)) ? Number(v) : 1);

const getId = (req) => {
  const id = Number(getQuery(req).get('id'));
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Missing media id');
  return id;
};

export default route({
  GET: async (req, res) => {
    await requireAdmin(req);
    const rows = await sql`select * from site_media order by slot, sort_order, id`;
    const slots = {};
    for (const m of rows) (slots[m.slot] ||= []).push(toMedia(m));
    send(res, 200, { slots });
  },

  POST: async (req, res) => {
    await requireAdmin(req);
    const b = await readBody(req);
    const def = getSlotDef(b.slot);
    if (!def) throw new HttpError(400, 'Unknown image place');
    if (!isOwnAssetUrl(b.url)) throw new HttpError(400, 'File must be uploaded here');
    const type = b.type === 'video' ? 'video' : 'image';
    if (type === 'video' && def.accept !== 'image+video') throw new HttpError(400, 'This place only takes photos');

    // capacity check + insert in one statement
    const limit = def.kind === 'single' ? 1 : def.max || 50;
    const [row] = await sql`
      with c as (select count(*)::int as n, coalesce(max(sort_order), 0) as top from site_media where slot = ${def.key})
      insert into site_media (slot, url, public_id, media_type, title, caption, playback_rate, sort_order)
      select ${def.key}, ${b.url}, ${typeof b.publicId === 'string' ? b.publicId : null}, ${type},
        ${text(b.title, 90)}, ${text(b.caption, 240)}, ${rate(b.playbackRate)}, c.top + 1
      from c where c.n < ${limit}
      returning *`;
    if (!row) {
      throw new HttpError(409, def.kind === 'single'
        ? 'Delete the current image before uploading a new one.'
        : `This slider holds up to ${limit} items.`);
    }
    send(res, 201, { media: toMedia(row) });
  },

  PUT: async (req, res) => {
    await requireAdmin(req);
    const id = getId(req);
    const b = await readBody(req);
    const [row] = await sql`
      update site_media set title = ${text(b.title, 90)}, caption = ${text(b.caption, 240)},
        playback_rate = ${rate(b.playbackRate)}
      where id = ${id} returning *`;
    if (!row) throw new HttpError(404, 'Image not found');
    send(res, 200, { media: toMedia(row) });
  },

  DELETE: async (req, res) => {
    await requireAdmin(req);
    const id = getId(req);
    const [row] = await sql`delete from site_media where id = ${id} returning public_id, media_type`;
    if (!row) throw new HttpError(404, 'Image not found');
    destroyLater(row.public_id, row.media_type);
    send(res, 200, { ok: true });
  },

  PATCH: async (req, res) => {
    await requireAdmin(req);
    const { slot, order } = await readBody(req);
    if (!getSlotDef(slot) || !Array.isArray(order) || order.length > 50 || !order.every(Number.isInteger)) {
      throw new HttpError(400, 'Invalid order');
    }
    await sql`
      update site_media m set sort_order = o.pos
      from unnest(${order}::int[]) with ordinality as o(id, pos)
      where m.id = o.id and m.slot = ${slot}`;
    send(res, 200, { ok: true });
  },
});
