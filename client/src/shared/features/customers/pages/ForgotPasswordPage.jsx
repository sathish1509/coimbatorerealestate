import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { MessageCircle, Phone } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';

export default function ForgotPasswordPage() {
  const { settings } = useApp();
  const location = useLocation();
  const backFallback = resolveBackFallback(location.pathname);

  const resetMessage = `Hi ${settings.business_name}, I forgot my password and would like help resetting my account.`;

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3]">
      <Helmet>
        <title>Forgot Password — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex flex-wrap">
        <div className="bg-[#12332A] text-[#FAF8F3] flex-1 basis-[300px] min-w-0 px-5 py-9 md:p-16 flex flex-col justify-center gap-4">
          <div className="flex items-center gap-1 min-w-0">
            <BackButton fallback={backFallback} className="text-[#FAF8F3]" />
            <Link
              to="/"
              aria-label={settings.business_name}
              className="inline-flex items-center min-w-0 text-[#FAF8F3]"
            >
              <BrandLogo
                lightBadge
                logoUrl={settings.logo_url}
                businessName={settings.business_name}
                className="h-9 sm:h-10 w-auto object-contain shrink-0"
                textClassName="font-serif font-semibold leading-none truncate text-[clamp(15px,4.5vw,18px)] sm:text-[24px] text-[#FAF8F3]"
              />
            </Link>
          </div>
          <h1 className="font-serif font-medium text-[clamp(32px,5vw,44px)] leading-tight">
            Need help signing in?
          </h1>
          <p className="text-base text-[#C9D3CD] leading-relaxed max-w-[420px]">
            Contact us on WhatsApp or phone and we will help you reset your account password quickly.
          </p>
        </div>

        <div className="flex-1 basis-[300px] min-w-0 flex items-center justify-center px-4 py-8 md:p-12">
          <div className="w-full max-w-[400px] flex flex-col gap-4 bg-white border border-[#E7E2D6] rounded-2xl p-7">
            <h1 className="font-serif font-medium text-3xl text-[#1B1F1D]">
              Forgot password
            </h1>
            <p className="text-sm text-[#5E6A64] leading-relaxed">
              Reach out from your registered mobile number so we can verify it and help you regain access.
            </p>

            {settings.whatsapp && (
              <a
                href={buildWhatsAppLink(settings.whatsapp, resetMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] text-[#12332A] font-semibold text-sm px-6 py-3"
              >
                <MessageCircle className="w-4 h-4" />
                Reset via WhatsApp
              </a>
            )}

            {settings.phone && (
              <a
                href={buildTelLink(settings.phone)}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#12332A] text-[#12332A] font-semibold text-sm px-6 py-3"
              >
                <Phone className="w-4 h-4" />
                Call {settings.phone}
              </a>
            )}

            <div className="text-center text-sm text-[#5E6A64] pt-2">
              Remember your password?{' '}
              <Link to="/login" className="text-[#12332A] font-semibold">
                Log in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
