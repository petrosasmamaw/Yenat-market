// One-time / idempotent database setup.
//   node scripts/setup-db.js                      → create tables + import current products & site images (only if empty)
//   node scripts/setup-db.js admin <email> <pass> → create or reset an admin login
import 'dotenv/config';
import { hashPassword } from '../api/_lib/password.js';
import { neon } from '@neondatabase/serverless';
import { SCHEMA } from '../api/_lib/db.js';
import { MARKET_ITEMS } from '../src/data/marketData.js';
import { SITE_SLOTS } from '../shared/siteSlots.js';

const sql = neon(process.env.DATABASE_URL);
const SIGNATURE = new Set(['siga-ye-tibs', 'siga-ye-kitfo', 'siga-ye-tire', 'siga-ye-chkna']);

const [, , cmd, email, password] = process.argv;

for (const stmt of SCHEMA) await sql.query(stmt);
console.log('✓ tables ready');

if (cmd === 'admin') {
  if (!email || !password || password.length < 10) {
    console.error('Usage: node scripts/setup-db.js admin <email> <password (10+ chars)>');
    process.exit(1);
  }
  const hash = await hashPassword(password);
  await sql`insert into admins (email, password_hash) values (${email.trim().toLowerCase()}, ${hash})
            on conflict (email) do update set password_hash = excluded.password_hash`;
  console.log(`✓ admin saved: ${email}`);
  process.exit(0);
}

const [{ n: productCount }] = await sql`select count(*)::int as n from products`;
if (productCount === 0) {
  await sql.transaction((q) =>
    MARKET_ITEMS.map((p, i) => q`
      insert into products (id, name, amharic_name, department, short_desc, full_desc, culinary_use, origin,
        fresh_status, unit_example, tags, image_url, in_stock, bulk_available, is_signature, is_active, sort_order)
      values (${p.id}, ${p.name}, ${p.amharicName}, ${p.department}, ${p.shortDesc}, ${p.fullDesc}, ${p.culinaryUse},
        ${p.origin}, ${p.freshStatus}, ${p.unitExample}, ${JSON.stringify(p.tags)}::jsonb, ${p.image}, ${p.inStock},
        ${p.bulkAvailable}, ${SIGNATURE.has(p.id)}, true, ${i + 1})`)
  );
  console.log(`✓ imported ${MARKET_ITEMS.length} products`);
} else console.log(`• products already present (${productCount}) — skipped`);

const [{ n: mediaCount }] = await sql`select count(*)::int as n from site_media`;
if (mediaCount === 0) {
  const rows = SITE_SLOTS.flatMap((s) => s.defaults.map((d, i) => ({ slot: s.key, i, ...d })));
  await sql.transaction((q) =>
    rows.map((r) => q`
      insert into site_media (slot, url, media_type, title, caption, playback_rate, sort_order)
      values (${r.slot}, ${r.url}, ${r.type || 'image'}, ${r.title || ''}, ${r.caption || ''}, ${r.playbackRate || 1}, ${r.i + 1})`)
  );
  console.log(`✓ imported ${rows.length} site images`);
} else console.log(`• site images already present (${mediaCount}) — skipped`);
