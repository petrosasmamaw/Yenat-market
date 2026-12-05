// Starts loading the admin (its code + the session-cookie check) as soon as the
// Admin button is hovered/touched, so by the time it's clicked both are usually ready.
import { api } from './api.js';

let mod;
let session; // { p: Promise, at: ms }
const FRESH_MS = 20_000;

export const loadAdminApp = () => (mod ||= import('../admin/AdminApp.jsx'));

export const prefetchAdmin = () => {
  loadAdminApp();
  if (!session || Date.now() - session.at > FRESH_MS) {
    const p = api('auth');
    p.catch(() => {}); // handled by whoever takes it
    session = { p, at: Date.now() };
  }
};

// Hand over a recent prefetched check (once), or null to make a fresh request.
export const takeSession = () => {
  const s = session;
  session = null;
  return s && Date.now() - s.at <= FRESH_MS ? s.p : null;
};
