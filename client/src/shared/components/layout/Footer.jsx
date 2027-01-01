import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '@/shared/context/AppContext';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';

export function Footer() {
  const { settings } = useApp();

  return (
    <footer className="bg-[#12332A] text-[#C9D3CD] border-t border-[#1D4A3D] py-9 px-4 sm:px-6 lg:px-12 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-sm">
        <Link
          to="/"
          aria-label={settings.business_name}
          className="inline-flex items-center min-w-0 text-[#FAF8F3]"
        >
          <BrandLogo
            lightBadge
            logoUrl={settings.logo_url}
            businessName={settings.short_name || settings.business_name}
            className="h-8 w-auto object-contain shrink-0"
            textClassName="font-serif font-semibold leading-none truncate text-[18px] sm:text-[21px] text-[#FAF8F3]"
          />
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <a href={buildTelLink(settings.phone)} className="min-h-[44px] inline-flex items-center transition-colors hover:text-[#FAF8F3] tabular-nums">
            {settings.phone}
          </a>
          <span className="text-[#6E8A7C]">·</span>
          <a
            href={buildWhatsAppLink(settings.whatsapp, 'Hi, I would like to enquire about a land listing.')}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center transition-colors hover:text-[#FAF8F3]"
          >
            WhatsApp
          </a>
          <span className="text-[#6E8A7C]">·</span>
          <span>Coimbatore, Tamil Nadu</span>
          <span className="text-[#6E8A7C]">·</span>
          <Link to="/privacy" className="min-h-[44px] inline-flex items-center text-[#FAF8F3] hover:underline">
            Privacy policy
          </Link>
        </div>
      </div>
    </footer>
  );
}

