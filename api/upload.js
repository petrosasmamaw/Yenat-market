// Admin-only Cloudinary helpers.
// POST { action: 'sign', target: 'products' | 'site' } → signed params for a direct browser upload
// POST { action: 'discard', publicId, type }           → delete an uploaded file that was never saved
import { sql } from './_lib/db.js';
import { route, send, readBody, HttpError } from './_lib/http.js';
import { requireAdmin } from './_lib/auth.js';
import { signUpload, destroyAsset, isAdminAsset } from './_lib/cloudinary.js';

export default route({
  POST: async (req, res) => {
    await requireAdmin(req);
    const b = await readBody(req);

    if (b.action === 'sign') {
      if (!['products', 'site'].includes(b.target)) throw new HttpError(400, 'Unknown upload target');
      return send(res, 200, signUpload(b.target));
    }

    if (b.action === 'discard') {
      if (!isAdminAsset(b.publicId)) throw new HttpError(400, 'Invalid file');
      // never delete a file that is in use
      const [p] = await sql`select 1 from products where image_public_id = ${b.publicId} limit 1`;
      const [m] = await sql`select 1 from site_media where public_id = ${b.publicId} limit 1`;
      if (!p && !m) await destroyAsset(b.publicId, b.type);
      return send(res, 200, { ok: true });
    }

    throw new HttpError(400, 'Unknown action');
  },
});
