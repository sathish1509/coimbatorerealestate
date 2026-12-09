import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '@/app/AppProviders';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { buildTelLink, buildWhatsAppLink } from '@/lib/linkBuilders';

export function Footer() {
  const { settings } = useApp();

  return (
    <footer className="bg-[#12332A] text-[#C9D3CD] py-8 px-4 sm:px-6 lg:px-12 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-sm">
        <Link
          to="/"
          aria-label={settings.business_name}
          className="inline-flex items-center min-w-0 text-[#FAF8F3]"
        >
          <BrandLogo
            logoUrl={settings.logo_url}
            businessName={settings.short_name || settings.business_name}
            className="h-8 w-auto object-contain shrink-0"
            textClassName="font-serif font-semibold leading-none truncate text-[18px] sm:text-[21px] text-[#FAF8F3]"
          />
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <a href={buildTelLink(settings.phone)} className="min-h-[44px] inline-flex items-center hover:text-[#FAF8F3]">
            {settings.phone}
          </a>
          <span>·</span>
          <a
            href={buildWhatsAppLink(settings.whatsapp, 'Hi, I would like to enquire about a land listing.')}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] inline-flex items-center hover:text-[#FAF8F3]"
          >
            WhatsApp
          </a>
          <span>·</span>
          <span>Coimbatore, Tamil Nadu</span>
          <span>·</span>
          <Link to="/privacy" className="min-h-[44px] inline-flex items-center text-[#FAF8F3] hover:underline">
            Privacy policy
          </Link>
          <span>·</span>
          <Link to="/admin/login" className="min-h-[44px] inline-flex items-center text-[#B08D4A] hover:underline">
            Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}

