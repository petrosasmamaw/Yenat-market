// Admin-only product management. Every action is a single database round trip.
// GET            → all products (incl. hidden)
// POST           → create
// PUT    ?id=    → update (or { isActive } quick toggle)
// DELETE ?id=    → delete (its uploaded photo is removed in the background)
// PATCH          → { order: [id, id, ...] } save display order
import { sql } from './_lib/db.js';
import { route, send, readBody, getQuery, HttpError } from './_lib/http.js';
import { requireAdmin } from './_lib/auth.js';
import { toItem, validateProduct, slugify } from './_lib/products.js';
import { destroyLater } from './_lib/cloudinary.js';

const getId = (req) => {
  const id = getQuery(req).get('id');
  if (!id || id.length > 80) throw new HttpError(400, 'Missing product id');
  return id;
};
const GONE = 'Product not found — it may have been deleted.';

const insert = (id, p) => sql`
  insert into products (id, name, amharic_name, department, short_desc, full_desc, culinary_use, origin,
    fresh_status, unit_example, tags, image_url, image_public_id, in_stock, bulk_available, is_signature,
    is_active, sort_order)
  values (${id}, ${p.name}, ${p.amharicName}, ${p.department}, ${p.shortDesc}, ${p.fullDesc}, ${p.culinaryUse},
    ${p.origin}, ${p.freshStatus}, ${p.unitExample}, ${JSON.stringify(p.tags)}::jsonb, ${p.image},
    ${p.imagePublicId}, ${p.inStock}, ${p.bulkAvailable}, ${p.isSignature}, ${p.isActive},
    (select coalesce(max(sort_order), 0) + 1 from products))
  on conflict (id) do nothing
  returning *`;

export default route({
  GET: async (req, res) => {
    await requireAdmin(req);
    const rows = await sql`select * from products order by sort_order, created_at`;
    send(res, 200, { products: rows.map(toItem) });
  },

  POST: async (req, res) => {
    await requireAdmin(req);
    const p = validateProduct(await readBody(req));
    const base = slugify(p.name);

    // usual case: the readable id is free → one round trip
    let [row] = await insert(base, p);
    if (!row) {
      const taken = new Set((await sql`select id from products where id like ${base + '%'}`).map((r) => r.id));
      let id = base;
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
      [row] = await insert(id, p);
      if (!row) throw new HttpError(409, 'Please try saving again.');
    }
    send(res, 201, { product: toItem(row) });
  },

  PUT: async (req, res) => {
    await requireAdmin(req);
    const id = getId(req);
    const body = await readBody(req);

    // Quick visibility toggle from the list
    if (Object.keys(body).length === 1 && typeof body.isActive === 'boolean') {
      const [row] = await sql`update products set is_active = ${body.isActive}, updated_at = now() where id = ${id} returning *`;
      if (!row) throw new HttpError(404, GONE);
      return send(res, 200, { product: toItem(row) });
    }

    const p = validateProduct(body);
    const [row] = await sql`
      with prev as (select image_public_id from products where id = ${id})
      update products set name = ${p.name}, amharic_name = ${p.amharicName}, department = ${p.department},
        short_desc = ${p.shortDesc}, full_desc = ${p.fullDesc}, culinary_use = ${p.culinaryUse}, origin = ${p.origin},
        fresh_status = ${p.freshStatus}, unit_example = ${p.unitExample}, tags = ${JSON.stringify(p.tags)}::jsonb,
        image_url = ${p.image}, image_public_id = ${p.imagePublicId}, in_stock = ${p.inStock},
        bulk_available = ${p.bulkAvailable}, is_signature = ${p.isSignature}, is_active = ${p.isActive},
        updated_at = now()
      where id = ${id}
      returning *, (select image_public_id from prev) as prev_public_id`;
    if (!row) throw new HttpError(404, GONE);

    // photo was replaced → remove the old uploaded file after responding
    if (row.prev_public_id && row.prev_public_id !== p.imagePublicId) destroyLater(row.prev_public_id);
    send(res, 200, { product: toItem(row) });
  },

  DELETE: async (req, res) => {
    await requireAdmin(req);
    const id = getId(req);
    const [row] = await sql`delete from products where id = ${id} returning image_public_id`;
    if (!row) throw new HttpError(404, GONE);
    destroyLater(row.image_public_id);
    send(res, 200, { ok: true });
  },

  PATCH: async (req, res) => {
    await requireAdmin(req);
    const { order } = await readBody(req);
    if (!Array.isArray(order) || order.length > 500 || order.some((id) => typeof id !== 'string')) {
      throw new HttpError(400, 'Invalid order');
    }
    // one statement for the whole list
    await sql`
      update products p set sort_order = o.pos
      from unnest(${order}::text[]) with ordinality as o(id, pos)
      where p.id = o.id`;
    send(res, 200, { ok: true });
  },
});
