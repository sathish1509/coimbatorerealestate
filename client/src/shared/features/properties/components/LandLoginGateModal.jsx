import React, { useEffect, useRef } from 'react';
import { Phone, MessageCircle, X } from 'lucide-react';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';

export function LandLoginGateModal({
  property,
  phone,
  whatsapp,
  waMessage,
  onContinue,
  onClose,
}) {
  const dialogRef = useRef(null);
  const primaryBtnRef = useRef(null);

  useEffect(() => {
    primaryBtnRef.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-3 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="land-gate-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md bg-[#FAF8F3] border border-[#E7E2D6] rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs text-[#5E6A64] truncate">{property.location}</div>
            <h2
              id="land-gate-title"
              className="font-serif text-2xl font-semibold text-[#12332A] mt-0.5"
            >
              Log in to view this land
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 -mr-2 -mt-2 inline-flex items-center justify-center rounded-full text-[#5E6A64] hover:text-[#12332A] shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#5E6A64] leading-relaxed">
          We use your number to share verified details and arrange a visit.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            ref={primaryBtnRef}
            type="button"
            onClick={onContinue}
            className="w-full min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-5 py-3 text-sm font-semibold cursor-pointer"
          >
            Continue with phone number
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-full border border-[#D8D2C3] bg-white text-[#1B1F1D] px-5 py-3 text-sm font-semibold cursor-pointer"
          >
            Not now
          </button>
        </div>

        <div className="pt-3 border-t border-[#E7E2D6] flex gap-2.5">
          <a
            href={buildTelLink(phone)}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#12332A] text-[#12332A] text-sm font-semibold px-3 py-2.5"
          >
            <Phone className="w-4 h-4 shrink-0" />
            Call
          </a>
          <a
            href={buildWhatsAppLink(whatsapp, waMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#B08D4A] text-[#12332A] text-sm font-semibold px-3 py-2.5"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

