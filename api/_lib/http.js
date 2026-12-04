// Minimal request/response helpers that work on Vercel and in the Vite dev middleware.

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const send = (res, status, data, headers = {}) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!headers['Cache-Control']) res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
};

export const readBody = async (req) => {
  if (req.body !== undefined && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body ?? {};
  let raw = typeof req.body === 'string' ? req.body : '';
  if (!raw) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 200_000) throw new HttpError(413, 'Request too large');
      chunks.push(c);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
};

export const getQuery = (req) => new URL(req.url, 'http://x').searchParams;

export const parseCookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie || '')
      .split(';')
      .map((p) => p.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])
  );

export const clientIp = (req) =>
  (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';

/** Blocks cross-site writes: mutating requests must come from our own origin and send JSON. */
export const assertSameOrigin = (req) => {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin) {
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new HttpError(403, 'Forbidden');
    }
    if (originHost !== host) throw new HttpError(403, 'Forbidden');
  }
  // a body must be JSON (blocks plain HTML-form posts); bodiless DELETEs are fine
  const hasBody = Number(req.headers['content-length'] || 0) > 0 || !!req.headers['transfer-encoding'];
  const ct = req.headers['content-type'] || '';
  if (hasBody && !ct.includes('application/json')) throw new HttpError(415, 'Expected JSON');
};

/** Wraps a handler with method routing + uniform error responses. */
export const route = (handlers) => async (req, res) => {
  try {
    const h = handlers[req.method];
    if (!h) throw new HttpError(405, 'Method not allowed');
    assertSameOrigin(req);
    await h(req, res);
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message, fields: err.fields });
    console.error(err);
    send(res, 500, { error: 'Something went wrong. Please try again.' });
  }
};
