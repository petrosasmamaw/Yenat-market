// GET  /api/auth               → current admin (or 401) — cookie only, no database
// POST /api/auth?action=login  → { email, password }
// POST /api/auth?action=logout
import { sql } from './_lib/db.js';
import { route, send, readBody, getQuery, clientIp, HttpError } from './_lib/http.js';
import { createSession, clearSession, getAdmin } from './_lib/auth.js';
import { hashPassword, isLegacyHash, verifyPassword } from './_lib/password.js';

const WINDOW_MIN = 15;
const MAX_FAILS = 6;

export default route({
  GET: async (req, res) => {
    const admin = await getAdmin(req);
    if (!admin) throw new HttpError(401, 'Not signed in');
    send(res, 200, { admin });
  },

  POST: async (req, res) => {
    const action = getQuery(req).get('action');

    if (action === 'logout') {
      clearSession(res);
      return send(res, 200, { ok: true });
    }
    if (action !== 'login') throw new HttpError(400, 'Unknown action');

    const { email, password } = await readBody(req);
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase().slice(0, 200) : '';
    if (!cleanEmail || typeof password !== 'string' || !password || password.length > 200) {
      throw new HttpError(400, 'Enter your email and password.');
    }

    const ip = clientIp(req);
    // one round trip: recent failures + the stored hash
    const [{ fails, hash }] = await sql`
      select
        (select count(*)::int from login_attempts
          where (ip = ${ip} or email = ${cleanEmail}) and created_at > now() - make_interval(mins => ${WINDOW_MIN})) as fails,
        (select password_hash from admins where email = ${cleanEmail}) as hash`;
    if (fails >= MAX_FAILS) throw new HttpError(429, `Too many attempts. Try again in ${WINDOW_MIN} minutes.`);

    const ok = await verifyPassword(password, hash);

    if (!ok) {
      await sql`
        with logged as (insert into login_attempts (ip, email) values (${ip}, ${cleanEmail}))
        delete from login_attempts where created_at < now() - interval '1 day'`;
      throw new HttpError(401, 'Email or password is incorrect.');
    }

    // success: clear failures (and upgrade an old bcrypt hash) in one round trip
    const upgraded = isLegacyHash(hash) ? await hashPassword(password) : null;
    await Promise.all([
      upgraded
        ? sql`with cleared as (delete from login_attempts where ip = ${ip} or email = ${cleanEmail})
              update admins set password_hash = ${upgraded} where email = ${cleanEmail}`
        : sql`delete from login_attempts where ip = ${ip} or email = ${cleanEmail}`,
      createSession(res, cleanEmail),
    ]);
    send(res, 200, { admin: { email: cleanEmail } });
  },
});
