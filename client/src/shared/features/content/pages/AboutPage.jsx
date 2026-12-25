import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';

export default function AboutPage() {
  const { settings } = useApp();

  return (
    <PageShell>
      <Helmet>
        <title>About — {settings.business_name}</title>
        <meta
          name="description"
          content={`Learn how ${settings.business_name} verifies every plot in Coimbatore before listing.`}
        />
      </Helmet>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-10 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
          <div className="aspect-[4/3] lg:h-[420px] lg:aspect-auto rounded-2xl bg-gradient-to-br from-[#7E9A86] to-[#2F5443] border border-[#E7E2D6] shadow-[0_12px_30px_-14px_rgba(18,51,42,0.18)] overflow-hidden flex items-center justify-center text-[#FAF8F3]">
            {settings.about_photo_url ? (
              <img
                src={settings.about_photo_url}
                alt={settings.business_name}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center p-6">
                <div className="font-serif text-4xl font-semibold">{settings.business_name}</div>
                <div className="text-sm text-[#C9D3CD] mt-1">Coimbatore Land Advisor</div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <h1 className="font-serif font-medium text-[clamp(34px,5vw,48px)] leading-tight text-[#1B1F1D]">
              About
            </h1>
            <div className="font-serif text-[28px] font-semibold text-[#12332A]">
              Hi, I am Sathish
            </div>
            <p className="text-base text-[#5E6A64] leading-relaxed">{settings.about_story}</p>
            <Link
              to="/contact"
              className="min-h-[44px] self-start inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] px-7 py-3.5 text-sm font-semibold hover:bg-[#0D2720]"
            >
              Contact me
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-14">
          <div>
            <h2 className="font-serif text-[22px] font-semibold text-[#12332A]">Visited in person</h2>
            <p className="text-sm text-[#5E6A64] leading-relaxed mt-1.5">
              Nothing is listed until I have seen the land myself.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-[22px] font-semibold text-[#12332A]">Documents checked</h2>
            <p className="text-sm text-[#5E6A64] leading-relaxed mt-1.5">
              Ownership and land records are verified before publishing.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-[22px] font-semibold text-[#12332A]">Open pricing</h2>
            <p className="text-sm text-[#5E6A64] leading-relaxed mt-1.5">
              Price per unit and total shown on every listing.
            </p>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

