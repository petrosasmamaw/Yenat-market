import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

/**
 * Cloudinary URL → resized, auto-format/quality version.
 * Existing transforms (e.g. c_crop) are kept first so their pixel coordinates stay correct.
 * Non-Cloudinary / already-optimized URLs pass through untouched.
 */
export const cld = (url, w = 800) => {
  if (!url || !url.includes('/image/upload/') || url.includes('f_auto')) return url;
  const [base, rest] = url.split('/image/upload/');
  const parts = rest.split('/');
  const vIdx = parts.findIndex((p) => /^v\d+$/.test(p));
  // high quality, sharp on retina (2× width), never upscaled past the original
  const opt = `f_auto,q_auto:good,c_limit,w_${Math.min(w * 2, 2000)}`;
  if (vIdx > 0) parts.splice(vIdx, 0, opt); // after existing transforms
  else parts.unshift(opt);
  return `${base}/image/upload/${parts.join('/')}`;
};

/**
 * <img> that never shows broken alt text: optimized Cloudinary source,
 * one automatic retry (falls back to the original URL), then a branded placeholder.
 */
export const SafeImg = ({ src, width = 800, alt = '', className = '', ...rest }) => {
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setAttempt(0), [src]);

  if (!src || attempt > 1) {
    return (
      <span role="img" aria-label={alt} className={`flex items-center justify-center bg-forest-900 text-gold-400/50 ${className}`}>
        <ImageOff className="h-8 w-8" aria-hidden />
      </span>
    );
  }

  const url = attempt === 0 ? cld(src, width) : `${src}${src.includes('?') ? '&' : '?'}r=1`;
  return (
    <img
      key={url}
      src={url}
      alt={alt}
      decoding="async"
      onError={() => setAttempt((a) => a + 1)}
      className={className}
      {...rest}
    />
  );
};
