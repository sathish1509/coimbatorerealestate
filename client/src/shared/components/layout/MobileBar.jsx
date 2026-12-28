import React from 'react';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';

export function MobileBar({ phone, whatsapp, whatsappMessage }) {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF8F3] border-t border-[#E7E2D6] px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] flex gap-3 shadow-lg">
      <a
        href={buildTelLink(phone)}
        className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full border border-[#12332A] text-[#12332A] text-sm font-semibold"
      >
        Call
      </a>
      <a
        href={buildWhatsAppLink(whatsapp, whatsappMessage)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#B08D4A] text-[#12332A] text-sm font-semibold"
      >
        WhatsApp
      </a>
    </div>
  );
}

