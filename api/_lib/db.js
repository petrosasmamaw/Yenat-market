// Server-only. Files in api/_lib are not exposed as endpoints on Vercel.
import { neon } from '@neondatabase/serverless';

let _sql;
const client = () => {
  if (!_sql) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    _sql = neon(process.env.DATABASE_URL);
  }
  return _sql;
};

// Retry only when the connection itself failed (request never reached the DB → safe to repeat).
const isConnectError = (e) => {
  const code = e?.sourceError?.cause?.code || e?.cause?.code || '';
  return /CONNECT_TIMEOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN/.test(code);
};
const withRetry = async (run, tries = 3) => {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (e) {
      if (i >= tries || !isConnectError(e)) throw e;
    }
  }
};

/** Tagged template: sql`select ... where id = ${id}` (values are always parameterized). */
export const sql = (...args) => withRetry(() => client()(...args));

/** Run an array of queries atomically: tx((q) => [q`...`, q`...`]) */
export const tx = (build) => withRetry(() => client().transaction((q) => build(q)));

export const SCHEMA = [
  `create table if not exists products (
    id text primary key,
    name text not null,
    amharic_name text not null default '',
    department text not null,
    short_desc text not null default '',
    full_desc text not null default '',
    culinary_use text not null default '',
    origin text not null default '',
    fresh_status text not null default '',
    unit_example text not null default '',
    tags jsonb not null default '[]'::jsonb,
    image_url text not null default '',
    image_public_id text,
    in_stock boolean not null default true,
    bulk_available boolean not null default false,
    is_signature boolean not null default false,
    is_active boolean not null default true,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create index if not exists products_sort_idx on products (sort_order)`,
  `create table if not exists site_media (
    id serial primary key,
    slot text not null,
    url text not null,
    public_id text,
    media_type text not null default 'image',
    title text not null default '',
    caption text not null default '',
    playback_rate real not null default 1,
    sort_order integer not null default 0,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists site_media_slot_idx on site_media (slot, sort_order)`,
  `create table if not exists admins (
    email text primary key,
    password_hash text not null,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists login_attempts (
    id serial primary key,
    ip text not null,
    email text not null,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists login_attempts_idx on login_attempts (ip, created_at)`,
];
