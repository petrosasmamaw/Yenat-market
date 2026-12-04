import { SignJWT, jwtVerify } from 'jose';
import { HttpError, parseCookies } from './http.js';

const COOKIE = 'ym_admin';
const MAX_AGE = 60 * 60 * 12; // 12 hours

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set (32+ chars)');
  return new TextEncoder().encode(s);
};

const isProd = () => process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

export const createSession = async (res, email) => {
  const token = await new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(email)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${isProd() ? '; Secure' : ''}`
  );
};

export const clearSession = (res) => {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${isProd() ? '; Secure' : ''}`);
};

export const getAdmin = async (req) => {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    return payload.role === 'admin' ? { email: payload.sub } : null;
  } catch {
    return null;
  }
};

export const requireAdmin = async (req) => {
  const admin = await getAdmin(req);
  if (!admin) throw new HttpError(401, 'Please sign in again.');
  return admin;
};
