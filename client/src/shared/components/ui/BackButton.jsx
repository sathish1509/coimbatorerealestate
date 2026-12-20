import React from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BACK_FALLBACKS } from '@/shared/config/constants';

export function resolveBackFallback(pathname, fallbacks = BACK_FALLBACKS, defaultFallback = '/') {
  for (const entry of fallbacks) {
    if (entry.pattern === '*') continue;
    if (matchPath({ path: entry.pattern, end: true }, pathname)) {
      return entry.fallback;
    }
  }
  return defaultFallback;
}

export function BackButton({
  fallback = '/',
  label = 'Back',
  onBeforeBack,
  className = '',
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = () => {
    if (onBeforeBack && onBeforeBack() === false) {
      return;
    }
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate(fallback, { replace: true });
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label}
      className={`md:hidden w-11 h-11 -ml-2 shrink-0 inline-flex items-center justify-center bg-transparent rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current cursor-pointer ${className}`}
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}

