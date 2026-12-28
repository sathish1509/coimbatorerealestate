import React from 'react';
import { buildMapsDirectionsUrl } from '@/shared/lib/linkBuilders';

export function UpcomingVisitsList({ visits, properties }) {
  if (!visits || visits.length === 0) {
    return (
      <p className="text-sm text-[#5E6A64] pt-2 border-t border-[#EFEADD]">
        No upcoming visits scheduled.
      </p>
    );
  }

  return (
    <>
      {visits.slice(0, 4).map((v) => {
        const dt = new Date(v.visit_date);
        const dayShort = dt.toLocaleDateString('en-IN', { weekday: 'short' });
        const dayNum = dt.getDate();
        const prop = properties.find((p) => p.id === v.property_id);
        const place = prop?.title || v.sell_location || 'Coimbatore';

        return (
          <div key={v.id} className="flex items-center gap-3.5 pt-3 border-t border-[#EFEADD]">
            <div className="bg-[#F2EEE3] rounded-xl px-3 py-1.5 text-center text-xs text-[#5E6A64] min-w-[48px]">
              {dayShort}
              <div className="text-lg font-semibold text-[#12332A] leading-tight">{dayNum}</div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate">
                {v.customer_name} · {v.purpose === 'sell' ? 'Seller' : 'Buyer'}
              </div>
              <div className="text-xs text-[#5E6A64] truncate">
                {v.visit_time || '10:00 AM'} · {place}
              </div>
            </div>
            <a
              href={buildMapsDirectionsUrl(
                prop?.property_private_location?.latitude,
                prop?.property_private_location?.longitude,
                place
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#12332A] shrink-0"
            >
              Directions
            </a>
          </div>
        );
      })}
    </>
  );
}

