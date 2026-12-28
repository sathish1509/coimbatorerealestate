import React from 'react';
import { Helmet } from 'react-helmet-async';
import { MapPin } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';
import { EnquiryForm } from '@/shared/features/enquiries';

export default function ContactPage({ defaultIntent = ENQUIRY_PURPOSES.BUY }) {
  const { settings } = useApp();

  return (
    <PageShell>
      <Helmet>
        <title>
          {defaultIntent === ENQUIRY_PURPOSES.SELL ? 'Sell Your Land' : 'Contact'} |{' '}
          {settings.business_name}
        </title>
        <meta
          name="description"
          content={`Contact ${settings.business_name} in Coimbatore to buy verified land or list your plot for sale.`}
        />
      </Helmet>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-10 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12">
          <div className="flex flex-col gap-4">
            <h1 className="font-serif font-medium text-[clamp(34px,5vw,48px)] leading-tight text-[#1B1F1D]">
              {defaultIntent === ENQUIRY_PURPOSES.SELL ? 'Sell your land' : 'Contact'}
            </h1>
            <p className="text-base text-[#5E6A64] leading-relaxed">
              {defaultIntent === ENQUIRY_PURPOSES.SELL
                ? 'Tell me about your land. I will call you shortly and visit the plot in person before anything is listed.'
                : 'Call or message me. I reply quickly.'}
            </p>

            <div className="text-sm text-[#5E6A64] space-y-1.5 leading-relaxed">
              <div>{settings.address}</div>
              <div>{settings.opening_hours}</div>
              <div>{settings.email}</div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={buildTelLink(settings.phone)}
                className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] hover:bg-[#0D2720] active:scale-[0.98] transition-all duration-150 px-7 py-3 text-sm font-semibold shadow-xs"
              >
                Call now
              </a>
              <a
                href={buildWhatsAppLink(
                  settings.whatsapp,
                  `Hi ${settings.business_name}, I would like to get in touch.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#B08D4A] text-[#12332A] hover:bg-[#9C7B3E] active:scale-[0.98] transition-all duration-150 px-7 py-3 text-sm font-semibold shadow-xs"
              >
                WhatsApp
              </a>
            </div>

            <div className="mt-2 h-[220px] rounded-2xl bg-[#DCE3DA] border border-[#E7E2D6] flex flex-col items-center justify-center text-[#12332A] gap-1.5 px-4 text-center">
              <MapPin className="w-6 h-6" />
              <div className="text-sm font-semibold">Coimbatore Office</div>
              <div className="text-xs text-[#5E6A64]">{settings.address}</div>
            </div>
          </div>

          <EnquiryForm defaultPurpose={defaultIntent} showPurposeToggle />
        </div>
      </div>
    </PageShell>
  );
}

