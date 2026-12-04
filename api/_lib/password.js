// Password hashing with Node's native scrypt (fast, memory-hard, no JS crypto loop).
// Old bcrypt hashes still verify; they're upgraded to scrypt on the next successful sign-in.
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';

const N = 16384, R = 8, P = 1, KEYLEN = 64;

const scrypt = (password, salt, n = N, r = R, p = P) =>
  new Promise((resolve, reject) =>
    _scrypt(password, salt, KEYLEN, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)))
  );

export const hashPassword = async (password) => {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
};

export const isLegacyHash = (stored) => typeof stored === 'string' && stored.startsWith('$2');

// Used when the email is unknown, so the response time doesn't reveal which emails exist.
const DUMMY = `scrypt$${N}$${R}$${P}$${randomBytes(16).toString('base64')}$${randomBytes(KEYLEN).toString('base64')}`;

export const verifyPassword = async (password, stored) => {
  const hash = stored || DUMMY;
  if (isLegacyHash(hash)) {
    const { default: bcrypt } = await import('bcryptjs');
    return bcrypt.compare(password, hash);
  }
  const [alg, n, r, p, saltB64, keyB64] = hash.split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(keyB64, 'base64');
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), Number(n), Number(r), Number(p));
  return actual.length === expected.length && timingSafeEqual(actual, expected) && !!stored;
};
