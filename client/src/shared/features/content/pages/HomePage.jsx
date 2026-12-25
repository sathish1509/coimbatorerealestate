import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';
import { PropertyCardSkeleton } from '@/shared/components/ui/Skeleton';
import { buildWhatsAppLink } from '@/shared/lib/linkBuilders';
import { PropertyCard } from '@/shared/features/properties';

export default function HomePage() {
  const { properties, propertiesLoading, propertiesError, refreshProperties, settings } = useApp();
  const featured = properties
    .filter((p) => p.is_published)
    .sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)))
    .slice(0, 3);

  return (
    <PageShell>
      <Helmet>
        <title>{settings.business_name} — Coimbatore Verified Lands</title>
        <meta
          name="description"
          content="Verified residential, agricultural and commercial lands in Coimbatore, Tamil Nadu. Visited in person and document-checked with open pricing."
        />
        <meta property="og:title" content={`${settings.business_name} — Coimbatore Verified Lands`} />
        <meta
          property="og:description"
          content="Every plot is visited and document-checked in person before it is listed."
        />
        <meta property="og:type" content="website" />
      </Helmet>

      {/* Hero */}
      <section className="bg-[radial-gradient(ellipse_at_top,_#1A463A_0%,_#12332A_68%)] text-[#FAF8F3] border-b border-[#B08D4A]/20 py-16 sm:py-22 lg:py-26 px-4 sm:px-6 text-center">
        <div className="max-w-3xl mx-auto flex flex-col items-center gap-6">
          <div className="text-[#C8A662] text-xs sm:text-[13px] tracking-[2px] font-medium uppercase">
            {settings.tagline}
          </div>
          <h1 className="font-serif font-medium text-[clamp(36px,6vw,64px)] leading-[1.05] tracking-[-0.02em] break-words">
            Land you can trust, priced openly.
          </h1>
          <p className="text-base sm:text-[17px] leading-relaxed text-[#D4DDD8] max-w-xl">
            Every plot is visited and document-checked in person before it is listed.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-1 w-full sm:w-auto">
            <Link
              to="/lands"
              className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#B08D4A] text-[#12332A] px-8 py-4 text-[15px] font-semibold shadow-sm hover:bg-[#9C7B3E] active:scale-[0.98] transition-all duration-150 w-full sm:w-auto"
            >
              View available lands
            </Link>
            <a
              href={buildWhatsAppLink(
                settings.whatsapp,
                `Hi ${settings.business_name}, I am looking for verified land in Coimbatore.`
              )}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center rounded-full border border-[#6E8A7C] text-[#FAF8F3] px-8 py-4 text-[15px] font-medium hover:bg-white/8 hover:border-[#94B0A2] active:scale-[0.98] transition-all duration-150 w-full sm:w-auto"
            >
              WhatsApp us
            </a>
          </div>
        </div>
      </section>

      {/* Featured Lands */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="flex items-baseline justify-between gap-3 mb-8">
          <h2 className="font-serif font-medium text-[clamp(30px,4vw,40px)] tracking-[-0.01em] text-[#1B1F1D]">
            Available lands
          </h2>
          <Link to="/lands" className="group text-sm text-[#12332A] font-medium min-h-[44px] inline-flex items-center gap-1 hover:underline">
            See all <span aria-hidden="true" className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
          </Link>
        </div>

        {propertiesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {[1, 2, 3].map((n) => (
              <PropertyCardSkeleton key={n} />
            ))}
          </div>
        ) : propertiesError ? (
          <div className="bg-white rounded-2xl border border-[#E7E2D6] p-7 text-sm text-[#9A3B2E]">
            {propertiesError}{' '}
            <button
              type="button"
              onClick={refreshProperties}
              className="ml-3 underline font-semibold text-[#12332A] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : featured.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E7E2D6] p-9 text-sm text-[#5E6A64]">
            New verified lands will be listed soon. Call or WhatsApp us for upcoming plots.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {featured.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </section>

      {/* Trust Points */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-10 pb-20">
        <div className="border-t border-[#E7E2D6] pt-10 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#12332A]">Visited in person</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5E6A64]">
              Nothing is listed until I have seen the land myself.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#12332A]">Documents checked</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5E6A64]">
              Ownership and land records are verified before publishing.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#12332A]">Open pricing</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5E6A64]">
              Price per unit and total shown on every listing.
            </p>
          </div>
        </div>
      </section>
    </PageShell>
  );
}

