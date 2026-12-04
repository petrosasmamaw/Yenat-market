// Smooth-scrolls so a section's top sits exactly under the sticky header.
// The header shrinks to its compact height once the page is scrolled, so we aim for that height,
// then re-check after the scroll settles (lazy images can shift the layout mid-scroll).

const COMPACT_HEADER = 61; // 60px compact header + 1px border

const targetTop = (el) => {
  const top = el.getBoundingClientRect().top + window.scrollY - COMPACT_HEADER;
  return Math.max(0, Math.round(top));
};

export const scrollToSection = (id, { smooth = true } = {}) => {
  const el = document.getElementById(id);
  if (!el) return false;
  document.body.style.overflow = ''; // mobile menu may still hold the scroll lock this frame

  window.scrollTo({ top: targetTop(el), behavior: smooth ? 'smooth' : 'auto' });

  // correct any drift once scrolling stops
  let done = false;
  const settle = () => {
    if (done) return;
    done = true;
    window.removeEventListener('scrollend', settle);
    const top = targetTop(el);
    if (Math.abs(window.scrollY - top) > 2) window.scrollTo({ top, behavior: 'smooth' });
  };
  if ('onscrollend' in window) window.addEventListener('scrollend', settle, { once: true });
  setTimeout(settle, 1200); // fallback (Safari) / safety net
  return true;
};

/** Intercepts clicks on in-page links like href="#visit" (not "#/market" routes). */
export const handleSectionLinkClick = (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1);
  if (!id || id.startsWith('/') || !document.getElementById(id)) return;
  e.preventDefault();
  if (window.location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
  // wait a frame so menus can close and release the scroll lock first
  requestAnimationFrame(() => scrollToSection(id));
};
