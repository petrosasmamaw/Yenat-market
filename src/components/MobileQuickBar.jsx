import { Phone, MapPin, Store, Home, Lock } from 'lucide-react';
import { STORE_INFO } from '../data/marketData.js';
import { prefetchAdmin } from '../lib/adminPrefetch.js';

const item = 'flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-transform active:scale-95';

export const MobileQuickBar = ({ route = 'home' }) => {
  const onMarket = route === 'market';

  const goHome = (e) => {
    // Already on the home page → just scroll to the top
    if (!onMarket) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <nav className="theme-dark fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md md:hidden" aria-label="Mobile navigation">
      <div className="grid grid-cols-5 items-center gap-1 rounded-[22px] border border-line-strong bg-forest-950/92 p-1.5 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.85)] backdrop-blur-xl pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {/* Staff sign-in (cookie check starts on touch, so it opens fast) */}
        <a href="#/admin" rel="nofollow" onTouchStart={prefetchAdmin} onPointerEnter={prefetchAdmin} onFocus={prefetchAdmin} className={`${item} text-ink`}>
          <Lock className="h-[19px] w-[19px] text-gold-400" aria-hidden />
          <span className="leading-none">Staff</span>
          <span className="h-1 w-1" aria-hidden />
        </a>

        <a href="#/market" aria-current={onMarket ? 'page' : undefined} className={`${item} ${onMarket ? 'text-gold-300' : 'text-ink'}`}>
          <Store className="h-[19px] w-[19px] text-gold-400" aria-hidden />
          <span className="leading-none">Market</span>
          <span className={`h-1 w-1 rounded-full ${onMarket ? 'bg-gold-400' : 'bg-transparent'}`} aria-hidden />
        </a>

        {/* Home — highlighted centre button, inside the bar */}
        <a
          href="#/"
          onClick={goHome}
          aria-current={!onMarket ? 'page' : undefined}
          className={`${item} ${!onMarket ? 'bg-gold-400 text-forest-950 shadow-[0_8px_20px_-8px_rgb(237_177_47/0.8)]' : 'bg-forest-800 text-ink'}`}
        >
          <Home className={`h-[19px] w-[19px] ${!onMarket ? 'text-forest-950' : 'text-gold-400'}`} aria-hidden />
          <span className="leading-none">Home</span>
          <span className="h-1 w-1" aria-hidden />
        </a>

        <a href={STORE_INFO.phoneClean} className={`${item} text-ink`}>
          <Phone className="h-[19px] w-[19px] text-gold-400" aria-hidden />
          <span className="leading-none">Call</span>
          <span className="h-1 w-1" aria-hidden />
        </a>

        <a href={STORE_INFO.googleMapsUrl} target="_blank" rel="noopener noreferrer" className={`${item} text-ink`}>
          <MapPin className="h-[19px] w-[19px] text-gold-400" aria-hidden />
          <span className="leading-none">Visit GPS</span>
          <span className="h-1 w-1" aria-hidden />
        </a>
      </div>
    </nav>
  );
};
