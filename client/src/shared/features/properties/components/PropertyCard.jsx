import React from 'react';
import { Link } from 'react-router-dom';
import { formatINR, unitLabel } from '@/shared/lib/formatters';
import { statusLabel } from '@/shared/lib/propertyHelpers';
import { SavePropertyButton } from '@/shared/features/properties/components/SavePropertyButton';

export function PropertyCard({ property, showHeart = true }) {
  const images = (property.property_images || [])
    .slice()
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  const coverThumb = images[0]?.thumb_url || images[0]?.image_url;
  const total = Number(property.total_price || property.land_area * property.price_per_unit);

  return (
    <article className="group bg-white rounded-2xl overflow-hidden border border-[#E7E2D6] flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D5CCB8] hover:shadow-[0_12px_28px_-10px_rgba(18,51,42,0.12)]">
      <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#7E9A86] to-[#2F5443] overflow-hidden">
        {coverThumb && (
          <img
            src={coverThumb}
            alt={property.title}
            width={400}
            height={300}
            loading="lazy"
            className="w-full h-full object-cover block transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/25 to-transparent" />
        <Link
          to={`/lands/${property.slug}`}
          state={{ viewSource: 'list' }}
          aria-label={`View ${property.title}`}
          className="absolute inset-0 block"
        />
        <span
          className={`absolute top-3 left-3 text-xs font-semibold px-3 py-1.5 rounded-full shadow-xs pointer-events-none ${
            property.status === 'sold'
              ? 'bg-[#B08D4A] text-[#12332A]'
              : property.status === 'under_negotiation'
                ? 'bg-[#F3E9D2] text-[#7A5C1E]'
                : 'bg-[#FAF8F3]/95 text-[#12332A]'
          }`}
        >
          {statusLabel(property.status)}
        </span>

        {showHeart && (
          <SavePropertyButton
            propertyId={property.id}
            className="absolute top-2.5 right-2.5"
          />
        )}
      </div>

      <Link
        to={`/lands/${property.slug}`}
        state={{ viewSource: 'list' }}
        className="p-5 flex flex-col gap-1.5 flex-1"
      >
        <div className="text-xs text-[#5E6A64]">
          {property.location}
          {property.landmark ? ` · ${property.landmark}` : ''}
        </div>
        <h3 className="font-serif text-2xl font-semibold text-[#1B1F1D] leading-snug break-words group-hover:text-[#12332A] transition-colors">
          {property.title}
        </h3>
        <div className="text-[15px] text-[#12332A] font-semibold mt-1 tabular-nums">
          {formatINR(property.price_per_unit)} / {unitLabel(property.area_unit, 1)}
        </div>
        <div className="text-xs text-[#5E6A64] mt-auto pt-2.5 border-t border-[#F2EEE3] tabular-nums">
          Total {formatINR(total)} · {property.land_area} {unitLabel(property.area_unit, property.land_area)}
        </div>
      </Link>
    </article>
  );
}

