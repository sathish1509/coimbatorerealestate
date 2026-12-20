import React from 'react';
import { useApp } from '@/shared/context/AppContext';

export function Toast() {
  const { toastMessage } = useApp();
  if (!toastMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-enter fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#12332A] text-[#FAF8F3] px-5 py-3 rounded-full text-sm font-medium shadow-xl border border-[#B08D4A]/40 max-w-[90vw] text-center"
    >
      {toastMessage}
    </div>
  );
}

