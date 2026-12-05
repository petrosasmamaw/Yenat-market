import { useCallback, useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { ArrowLeft, Eye, Home, EyeOff, Image as ImageIcon, Lock, LogOut, Package } from 'lucide-react';
import { api } from '../lib/api.js';
import { takeSession } from '../lib/adminPrefetch.js';
import { useSiteRefresh } from '../lib/siteData.jsx';
import { ImagesPanel } from './ImagesPanel.jsx';
import { ProductsPanel } from './ProductsPanel.jsx';
import { fetchMedia, fetchProducts, resetAdmin, store } from './store.js';
import { AdminUiProvider, Field, Spinner, TextInput } from './ui.jsx';

const TABS = [
  { key: 'products', label: 'Products', icon: Package },
  { key: 'images', label: 'Site images', icon: ImageIcon },
];

const tabFromHash = () => (window.location.hash.startsWith('#/admin/images') ? 'images' : 'products');

/* ───────── Sign in ───────── */

// Non-secret hint (just the email) so a signed-in tab opens the admin instantly.
// The httpOnly cookie is still what authorizes every request.
const HINT = 'ym_admin_hint';
const readHint = () => {
  try {
    const v = JSON.parse(sessionStorage.getItem(HINT) || 'null');
    return v?.email ? v : undefined;
  } catch {
    return undefined;
  }
};
const saveHint = (a) => {
  try {
    if (a) sessionStorage.setItem(HINT, JSON.stringify({ email: a.email }));
    else sessionStorage.removeItem(HINT);
  } catch {
    /* storage unavailable — fine */
  }
};

// `checking` = the saved session cookie is being verified: the form shows right away,
// but the button waits ("Signing in…"). Valid cookie → straight to the dashboard.
const SignIn = ({ onSignedIn, checking = false, offline = false, onRetry }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const working = busy || checking;

  const submit = async (e) => {
    e.preventDefault();
    if (working) return;
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    try {
      const { admin } = await api('auth?action=login', { method: 'POST', body: { email, password } });
      onSignedIn(admin);
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const field = 'border-line-strong';
  return (
    <div className="theme-dark surface glow-dark relative isolate flex min-h-screen flex-col overflow-hidden bg-canvas text-body">
      <div className="tibeb shrink-0" aria-hidden />

      {/* same floating shapes as the home hero — gold, berbere red, green */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute -left-24 top-1/4 h-80 w-80 rounded-full bg-gold-400/10 blur-3xl" />
        <span className="absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-berbere-500/12 blur-3xl" />
        <span className="floaty-slow absolute left-[9%] top-[22%] h-6 w-6 rotate-45 rounded-[6px] bg-berbere-500" />
        <span className="floaty absolute left-[16%] bottom-[24%] h-4 w-4 rounded-full bg-gold-400" />
        <span className="floaty absolute right-[11%] top-[30%] h-5 w-5 rounded-full border-[3px] border-gold-400" />
        <span className="floaty-slow absolute right-[16%] bottom-[18%] h-7 w-7 rotate-45 rounded-[7px] border-[3px] border-berbere-400" />
        <span className="floaty absolute left-[46%] top-[12%] h-3 w-3 rotate-45 bg-forest-300" />
        <span className="floaty-slow absolute right-[38%] bottom-[9%] h-3.5 w-3.5 rounded-full bg-forest-300/80" />
      </div>

      <div className="container-x flex h-16 items-center sm:h-20">
        <a href="#/" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </a>
      </div>

      <div className="grid flex-1 place-items-center px-4 pb-16 pt-4">
      <div className="w-full max-w-[400px]">
        <a href="#/" className="mx-auto mb-7 flex w-fit items-center gap-3" aria-label="Yenat Market home">
          <img src="/yenat-cart-on-dark.png" alt="" className="h-12 w-auto" />
          <span className="flex flex-col items-center leading-none">
            <span className="font-display text-[24px] font-extrabold tracking-[0.03em] text-gold-400">YENAT</span>
            <span className="mt-[3px] flex w-full items-center gap-1.5 font-display text-[9px] font-bold tracking-[0.34em] text-berbere-400">
              <span className="h-[1.5px] flex-1 rounded-full bg-berbere-400" />
              <span className="-mr-[0.34em]">MARKET</span>
              <span className="h-[1.5px] flex-1 rounded-full bg-berbere-400" />
            </span>
          </span>
        </a>

        <form onSubmit={submit} noValidate className="rounded-[22px] border border-line-strong bg-panel/90 p-6 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.9)] backdrop-blur sm:p-8">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-gold-400/15 text-accent">
            <Lock className="h-[18px] w-[18px]" />
          </span>
          <h1 className="mt-4 font-display text-[22px] font-semibold tracking-[-0.01em] text-ink">Staff sign in</h1>
          <p className="mt-1 text-[13.5px] text-muted">Manage products and website photos.</p>

          <div className="mt-6 space-y-4">
            <Field label="Email" htmlFor="email">
              <TextInput id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus className={field} />
            </Field>
            <Field label="Password" htmlFor="password">
              <div className="relative">
                <TextInput id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} pr-11`} />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
          </div>

          {offline && !error && (
            <p className="mt-4 rounded-xl border border-gold-400/30 bg-gold-400/10 px-3.5 py-2.5 text-[13px] font-medium text-gold-300" role="status">
              Can’t reach the server. Check your connection —{' '}
              <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">try again</button>
            </p>
          )}
          {error && (
            <p className="mt-4 rounded-xl border border-berbere-400/30 bg-berbere-900/30 px-3.5 py-2.5 text-[13px] font-medium text-berbere-300" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={working} aria-busy={working} className="btn btn-gold mt-6 w-full disabled:opacity-60">
            {working && <Spinner />}
            {working ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
      </div>
      <div className="tibeb shrink-0" aria-hidden />
    </div>
  );
};

/* ───────── Admin shell ───────── */

function AdminShell() {
  // undefined = checking. If this tab was signed in before, open the admin right away
  // and confirm the session cookie in the background.
  const [admin, setAdminState] = useState(readHint);
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useState(tabFromHash);
  const refreshSite = useSiteRefresh();

  const setAdmin = useCallback((a) => {
    saveHint(a);
    if (a) {
      // signed in → load products + site images together, once, while the shell renders
      store.dispatch(fetchProducts());
      store.dispatch(fetchMedia());
    } else store.dispatch(resetAdmin());
    setAdminState(a);
  }, []);

  // Ask the server who owns the session cookie. Only a real 401 means "signed out";
  // a slow/failed connection is retried and never throws the user to the sign-in page.
  const checkSession = useCallback(async () => {
    setOffline(false);
    for (let i = 0; i < 3; i++) {
      try {
        // first try reuses the check started when the Admin button was hovered/touched
        const d = await ((i === 0 && takeSession()) || api('auth'));
        return setAdmin(d.admin);
      } catch (err) {
        if (err.status === 401) return setAdmin(null);
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }
    setOffline(true); // an optimistic shell (if shown) stays open; otherwise a retry screen
  }, [setAdmin]);

  useEffect(() => {
    checkSession();
    const onHash = () => setTab(tabFromHash());
    const onExpired = () => setAdmin(null);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('ym:unauthorized', onExpired);
    window.scrollTo(0, 0);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('ym:unauthorized', onExpired);
    };
  }, [checkSession, setAdmin]);

  useEffect(() => {
    document.title = 'Admin · Yenat Market';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  const signOut = async () => {
    await api('auth?action=logout', { method: 'POST', body: {} }).catch(() => {});
    setAdmin(null);
  };

  // checking the cookie → the sign-in page shows instantly with its button waiting;
  // a valid cookie jumps to the dashboard, otherwise the button becomes active.
  if (!admin) return <SignIn onSignedIn={setAdmin} checking={admin === undefined && !offline} offline={offline} onRetry={checkSession} />;

  return (
    <AdminUiProvider>
      <div className="min-h-screen">
        <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
            <a href="#/" className="flex shrink-0 items-center gap-2.5" title="View website">
              <img src="/yenat-cart-on-dark.png" alt="" className="h-8 w-auto" />
              <span className="hidden font-display text-[15px] font-semibold text-ink sm:inline">Yenat Market</span>
              <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-accent">Admin</span>
            </a>

            <nav className="mx-auto flex rounded-full border border-line bg-panel p-1" aria-label="Admin sections">
              {TABS.map(({ key, label, icon: Icon }) => (
                <a
                  key={key}
                  href={key === 'products' ? '#/admin' : '#/admin/images'}
                  aria-current={tab === key ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors sm:px-4 ${
                    tab === key ? 'bg-gold-400 text-forest-950' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden min-[420px]:inline">{label}</span>
                </a>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-1">
              <a href="#/" className="flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-gold-400 hover:bg-panel" title="Back to home page">
                <Home className="h-4 w-4" />
                <span className="hidden sm:inline">Back to home</span>
              </a>
              <button type="button" onClick={signOut} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-muted hover:bg-panel hover:text-ink" title={`Signed in as ${admin.email}`}>
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-10">
          {tab === 'products' ? <ProductsPanel onChanged={() => refreshSite(true)} /> : <ImagesPanel onChanged={() => refreshSite(true)} />}
        </main>
      </div>
    </AdminUiProvider>
  );
}

export default function AdminApp() {
  return (
    <Provider store={store}>
      <AdminShell />
    </Provider>
  );
}
