import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { cld } from './SafeImg.jsx';

const SLIDE_MS = 2500;
const SLIDE_TRANSITION_MS = 650;
const EASE = [0.16, 1, 0.3, 1];
const pad = (n) => String(n).padStart(2, '0');


/** Video slide: muted autoplay, sped up, restarts from 0 each time it becomes active. */
const SlideVideo = ({ slide, active = true, onEnded, onPlaying, className = '', ...rest }) => {
  const ref = useRef(null);
  const rate = slide.playbackRate ?? 1;
  const applyRate = () => {
    const v = ref.current;
    if (!v) return;
    v.defaultPlaybackRate = rate;
    v.playbackRate = rate;
  };
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true; // React doesn't reliably set the muted attribute — autoplay needs it
    // Only the copy that's actually on screen plays (the other layout is display:none)
    if (active && v.offsetParent !== null) {
      v.preload = 'auto';
      try { v.currentTime = 0; } catch { /* not loaded yet */ }
      applyRate();
      const p = v.play();
      p?.catch(() => {
        // autoplay refused → retry once the data is ready
        v.addEventListener('canplay', () => v.play().catch(() => onEnded?.()), { once: true });
      });
    } else {
      v.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, rate]);
  return (
    <video
      ref={ref}
      src={slide.mediaUrl}
      poster={posterOf(slide.mediaUrl)}
      muted
      autoPlay={false}
      playsInline
      disablePictureInPicture
      preload="none"
      onLoadedMetadata={applyRate}
      onPlay={applyRate}
      onRateChange={() => ref.current && ref.current.playbackRate !== rate && applyRate()}
      onPlaying={() => {
        applyRate();
        const d = ref.current?.duration;
        if (active && d && isFinite(d)) onPlaying?.((d / rate) * 1000);
      }}
      onEnded={() => {
        if (!active) return;
        if (onEnded?.() === false) {
          const v = ref.current;
          v.currentTime = 0;
          v.play().catch(() => {});
        }
      }}
      onError={() => active && onEnded?.()}
      className={className}
      {...rest}
    />
  );
};

/** First frame of a Cloudinary video as a jpg (shows instantly while the video loads) */
const posterOf = (url) =>
  url.includes('/video/upload/')
    ? url.replace(/\/video\/upload\/(?:[^/]*\/)?(v\d+)/, '/video/upload/so_0,f_auto,q_auto:good,w_900/$1').replace(/\.mp4$/, '.jpg')
    : undefined;

/** Renders an image or a video depending on slide.type (thumbnails show the video's poster only) */
const Media = ({ slide, width, active, thumb, onEnded, onPlaying, className, ...rest }) =>
  slide.type === 'video' && !thumb ? (
    <SlideVideo slide={slide} active={active} onEnded={onEnded} onPlaying={onPlaying} className={className} style={rest.style} aria-label={rest.alt} />
  ) : slide.type === 'video' ? (
    <img src={posterOf(slide.mediaUrl)} className={className} {...rest} />
  ) : (
    <img src={cld(slide.mediaUrl, width)} className={className} {...rest} />
  );

/**
 * Portrait-first photo gallery (the shop's photos are all tall phone shots).
 *  · Tablet/desktop — expanding panels: the active photo opens wide, the rest wait as slim strips.
 *  · Phones — one tall photo, swipe left/right, filmstrip underneath.
 *  · Tap the open photo → full-screen viewer (arrows, swipe, Esc).
 * slides: [{ mediaUrl, title, caption }]
 */
export const PhotoGallery = ({ slides, label }) => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewer, setViewer] = useState(false);
  const touchX = useRef(null);
  const thumbRefs = useRef([]);
  const total = slides.length;

  const go = useCallback((i) => setActive((i + total) % total), [total]);
  const next = useCallback(() => setActive((a) => (a + 1) % total), [total]);
  const prev = useCallback(() => setActive((a) => (a - 1 + total) % total), [total]);

  const isVideo = slides[active]?.type === 'video';
  const [videoMs, setVideoMs] = useState(null); // known once the active video is actually playing
  useEffect(() => setVideoMs(null), [active]);

  // Auto-advance (pauses on hover, touch, or while the viewer is open).
  // Photos: fixed timer. Videos: play through once (at their playbackRate), then advance on 'ended';
  // a long safety timer covers a video that never loads.
  useEffect(() => {
    if (paused || viewer) return;
    const t = setTimeout(next, isVideo ? 30000 : slides[active]?.duration ?? SLIDE_MS);
    return () => clearTimeout(t);
  }, [active, paused, viewer, next, slides, isVideo]);

  const pausedRef = useRef(false);
  pausedRef.current = paused || viewer;
  // returns false while paused (hover / viewer) → the video replays instead of moving on
  const onVideoEnded = useCallback(() => {
    if (pausedRef.current) return false;
    next();
  }, [next]);

  useEffect(() => {
    // Scroll only the thumbnail strip horizontally — scrollIntoView would also
    // scroll the whole page down to the gallery on load / every slide change.
    const el = thumbRefs.current[active];
    const strip = el?.parentElement;
    if (!el || !strip) return;
    const left = el.offsetLeft - strip.offsetLeft - (strip.clientWidth - el.clientWidth) / 2;
    strip.scrollTo({ left, behavior: 'smooth' });
  }, [active]);

  // Viewer: keyboard + scroll lock
  useEffect(() => {
    if (!viewer) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setViewer(false);
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [viewer, next, prev]);

  const onTouchStart = (e) => {
    touchX.current = e.touches[0].clientX;
    setPaused(true);
  };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    touchX.current = null;
    setPaused(false);
  };

  const slide = slides[active];
  // video: real play time at its speed (bar waits until it actually starts playing)
  const slideMs = isVideo ? videoMs ?? 1e9 : slide.duration ?? SLIDE_MS;
  const barRunning = !(paused || viewer) && (!isVideo || videoMs != null);

  const Progress = () => (
    <span className="absolute inset-x-0 bottom-0 z-20 h-[3px] bg-forest-950/50">
      <span
        key={`${active}-${paused}-${viewer}-${videoMs}`}
        className="slide-progress block h-full bg-gold-400"
        style={{ animationDuration: `${slideMs}ms`, animationPlayState: barRunning ? 'running' : 'paused' }}
      />
    </span>
  );

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      {/* ═════ Tablet & desktop — expanding portrait panels ═════ */}
      <div className="@container hidden h-[520px] gap-2.5 md:flex lg:h-[620px]">
        {slides.map((s, i) => {
          const on = i === active;
          return (
            <button
              key={s.mediaUrl}
              type="button"
              onClick={() => (on ? setViewer(true) : go(i))}
              aria-label={on ? `Open photo full screen: ${s.title}` : `Show photo ${i + 1}: ${s.title}`}
              aria-current={on}
              style={{ flexGrow: on ? 7 : 1 }}
              className={`group relative min-w-0 basis-0 overflow-hidden rounded-[22px] bg-forest-950 text-left transition-[flex-grow,box-shadow] duration-[800ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                on ? 'shadow-[0_40px_70px_-40px_rgb(0_0_0/0.9)] ring-1 ring-gold-400/40' : 'ring-1 ring-gold-400/10 hover:ring-gold-400/50'
              }`}
            >
              <Media
                slide={s}
                width={1000}
                active={on && !viewer}
                onEnded={onVideoEnded}
                onPlaying={setVideoMs}
                loading="lazy"
                alt={on ? s.title : ''}
                draggable={false}
                className={`absolute inset-0 h-full w-full object-cover transition-[filter,opacity] duration-700 ${
                  on ? 'photo-drift' : 'opacity-60 saturate-[0.6] group-hover:opacity-90 group-hover:saturate-100'
                }`}
              />

              {/* closed strip: number */}
              <span
                className={`absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-forest-950/90 to-transparent pb-4 pt-16 font-display text-[13px] font-semibold tabular-nums text-ink transition-opacity duration-300 ${
                  on ? 'opacity-0' : 'opacity-100'
                }`}
                aria-hidden
              >
                {pad(i + 1)}
              </span>

              {/* open panel: caption + controls */}
              {on && (
                <>
                  <span className="photo-shade absolute inset-0" aria-hidden />
                  <span className="badge badge-glass absolute left-4 top-4 tabular-nums">
                    {pad(active + 1)} <span className="text-gold-300">/ {pad(total)}</span>
                  </span>
                  <span className="icon-btn absolute right-4 top-4 h-10 w-10 group-hover:border-gold-400 group-hover:bg-gold-400 group-hover:text-forest-950" aria-hidden>
                    <Maximize2 className="h-4 w-4" />
                  </span>
                  {/* fixed to the open-panel width so the text never reflows while the panel is still opening */}
                  <span key={active} className="animate-card-switch absolute bottom-0 left-0 block px-6 pb-7 lg:px-7" style={{ width: 'calc((100cqw - 2.5rem) * 7 / 11)' }}>
                    <span className="h-sub block max-w-md">{s.title}</span>
                    <span className="mt-2 block max-w-md text-[14px] leading-relaxed text-body">{s.caption}</span>
                  </span>
                  <Progress />
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* ═════ Phones — one tall photo, swipeable ═════ */}
      <div className="mx-auto w-full max-w-[34rem] md:hidden">
        <div
          className="photo aspect-[3/4] max-h-[78svh] w-full touch-pan-y overflow-hidden"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div
            className="flex h-full transition-transform ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
            style={{
              width: `${total * 100}%`,
              transform: `translateX(-${active * (100 / total)}%)`,
              transitionDuration: `${SLIDE_TRANSITION_MS}ms`,
            }}
          >
            {slides.map((s, i) => (
              <div key={s.mediaUrl} className="relative h-full shrink-0 overflow-hidden" style={{ width: `${100 / total}%` }}>
                {/* soft blurred fill so the whole photo shows without cropping or zooming */}
                {s.type !== 'video' && (
                  <img
                    src={cld(s.mediaUrl, 200)}
                    alt=""
                    aria-hidden
                    loading="lazy"
                    className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
                  />
                )}
                <Media
                  slide={s}
                  width={900}
                  active={i === active && !viewer}
                  onEnded={onVideoEnded}
                  onPlaying={setVideoMs}
                  alt={s.title}
                  draggable={false}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  className="relative block h-full w-full object-contain"
                />
              </div>
            ))}
          </div>
          <span className="photo-shade pointer-events-none absolute inset-0" aria-hidden />

          {/* prev / next arrows (same feel as the desktop controls) */}
          {[
            { fn: prev, Icon: ChevronLeft, l: 'Previous photo', pos: 'left-2.5' },
            { fn: next, Icon: ChevronRight, l: 'Next photo', pos: 'right-2.5' },
          ].map(({ fn, Icon, l, pos }) => (
            <button key={l} type="button" onClick={fn} aria-label={l} className={`icon-btn absolute top-1/2 z-10 h-9 w-9 -translate-y-1/2 ${pos}`}>
              <Icon className="h-4 w-4" />
            </button>
          ))}

          <span className="badge badge-glass absolute left-3.5 top-3.5 tabular-nums">
            {pad(active + 1)} <span className="text-gold-300">/ {pad(total)}</span>
          </span>
          <button type="button" onClick={() => setViewer(true)} className="icon-btn absolute right-3.5 top-3.5 h-10 w-10" aria-label="Open photo full screen">
            <Maximize2 className="h-4 w-4" />
          </button>

          <div key={active} className="animate-card-switch absolute inset-x-0 bottom-0 px-5 pb-6">
            <p className="font-display text-[1.25rem] font-semibold leading-tight tracking-[-0.015em] text-ink">{slide.title}</p>
            <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-body">{slide.caption}</p>
          </div>
          <Progress />
        </div>

        {/* Filmstrip — horizontal scroll */}
        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none snap-x snap-mandatory">
          {slides.map((s, i) => (
            <button
              key={s.mediaUrl}
              ref={(node) => {
                thumbRefs.current[i] = node;
              }}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show photo ${i + 1}: ${s.title}`}
              aria-current={i === active}
              className={`relative aspect-[3/4] w-[4.25rem] shrink-0 snap-center overflow-hidden rounded-xl transition-all duration-300 sm:w-[4.75rem] ${
                i === active ? 'ring-2 ring-gold-400 ring-offset-2 ring-offset-forest-800' : 'opacity-50'
              }`}
            >
              <Media slide={s} width={240} thumb active={false} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      </div>

      {/* ═════ Full-screen viewer ═════ */}
      {createPortal(
        <AnimatePresence>
          {viewer && (
            <motion.div
              className="theme-dark fixed inset-0 z-[60] flex flex-col bg-forest-950/96 backdrop-blur-md"
              role="dialog"
              aria-modal="true"
              aria-label={slide.title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setViewer(false)}
            >
              <div className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
                <span className="badge badge-glass tabular-nums">
                  {pad(active + 1)} <span className="text-gold-300">/ {pad(total)}</span>
                </span>
                <button type="button" onClick={() => setViewer(false)} className="icon-btn" aria-label="Close photo viewer">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div
                className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-20"
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={slide.mediaUrl}
                    onClick={(e) => e.stopPropagation()}
                    className="flex max-h-full max-w-full"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <Media
                      slide={slide}
                      width={1600}
                      active
                      alt={slide.title}
                      draggable={false}
                      className="max-h-[calc(100dvh-14rem)] max-w-full rounded-2xl object-contain shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)] ring-1 ring-gold-400/25"
                    />
                  </motion.div>
                </AnimatePresence>

                {[
                  { fn: prev, Icon: ChevronLeft, label: 'Previous photo', pos: 'left-3 sm:left-6' },
                  { fn: next, Icon: ChevronRight, label: 'Next photo', pos: 'right-3 sm:right-6' },
                ].map(({ fn, Icon, label: l, pos }) => (
                  <button
                    key={l}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); fn(); }}
                    aria-label={l}
                    className={`icon-btn absolute top-1/2 -translate-y-1/2 ${pos}`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                ))}
              </div>

              <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-center" onClick={(e) => e.stopPropagation()}>
                <p className="font-display text-[1.1rem] font-semibold leading-tight text-ink sm:text-[1.35rem]">{slide.title}</p>
                <p className="mx-auto mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-body sm:text-[15px]">{slide.caption}</p>
                <div className="mt-4 flex justify-center gap-2">
                  {slides.map((s, i) => (
                    <button
                      key={s.mediaUrl}
                      type="button"
                      onClick={() => go(i)}
                      aria-label={`Show photo ${i + 1}`}
                      aria-current={i === active}
                      className={`h-14 w-11 overflow-hidden rounded-lg transition-all duration-300 ${
                        i === active ? 'ring-2 ring-gold-400 ring-offset-2 ring-offset-forest-950' : 'opacity-45 hover:opacity-100'
                      }`}
                    >
                      <Media slide={s} width={240} thumb active={false} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};
