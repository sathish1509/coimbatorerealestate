import React from 'react';
import { DEFAULT_LOGO_URL } from '@/shared/config/business';

export function BrandLogo({
  logoUrl,
  businessName,
  showText = true,
  className = 'h-9 w-auto object-contain shrink-0',
  textClassName = 'font-serif font-semibold leading-none truncate text-[clamp(13px,4vw,16px)] sm:text-[22px]',
  eager = false,
  lightBadge = false,
}) {
  const src = logoUrl || DEFAULT_LOGO_URL;
  const isDefault = src === DEFAULT_LOGO_URL;
  const imgAlt = showText ? '' : businessName;

  const imageEl = isDefault ? (
    <picture className="inline-flex items-center shrink-0">
      <source srcSet="/brand/logo.webp" type="image/webp" />
      <img
        src={src}
        alt={imgAlt}
        width={80}
        height={80}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={className}
      />
    </picture>
  ) : (
    <img
      src={src}
      alt={imgAlt}
      width={80}
      height={80}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );

  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      {lightBadge ? (
        <span className="inline-flex items-center justify-center rounded-full bg-white p-1.5 shadow-sm shrink-0">
          {imageEl}
        </span>
      ) : (
        imageEl
      )}
      {showText && <span className={textClassName}>{businessName}</span>}
    </span>
  );
}
