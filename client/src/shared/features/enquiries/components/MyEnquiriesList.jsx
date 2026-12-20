import React from 'react';
import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { Badge } from '@/shared/components/ui/Badge';
import {
  CUSTOMER_ENQUIRY_STATUS_LABELS,
  CUSTOMER_ENQUIRY_STEPS,
  ENQUIRY_TYPES,
} from '@/shared/config/constants';
import { formatShortDate } from '@/shared/lib/formatters';
import { buildTelLink } from '@/shared/lib/linkBuilders';

function getStepIndex(enq, steps) {
  if (enq.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST) {
    return enq.status === 'Location shared' ? 1 : 0;
  }
  if (enq.purpose === 'sell') {
    if (enq.status === 'Listed') return 4;
    if (enq.status === 'Documents verified') return 3;
    if (enq.status === 'Visited') return 2;
    if (enq.status === 'Visit scheduled') return 1;
    return 0;
  }
  if (enq.status === 'Visited') return 3;
  if (enq.status === 'Visit scheduled') return 2;
  if (enq.status === 'Contacted' || enq.status === 'Interested') return 1;
  return 0;
}

export function MyEnquiriesList() {
  const { properties, userEnquiries, enquiriesLoading, settings } = useApp();

  if (enquiriesLoading) {
    return <div className="text-sm text-[#5E6A64]">Loading your enquiries...</div>;
  }

  if (userEnquiries.length === 0) {
    return (
      <div className="bg-white border border-[#E7E2D6] rounded-2xl p-8 text-center space-y-4">
        <div className="text-base font-medium text-[#1B1F1D]">No enquiries yet</div>
        <Link
          to="/lands"
          className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] px-7 py-3 text-sm font-semibold"
        >
          Browse lands
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {userEnquiries.map((enq) => {
        const linkedProp = properties.find((p) => p.id === enq.property_id);
        const isLocReq = enq.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST;
        const typeLabel = isLocReq
          ? 'Location request'
          : enq.purpose === 'sell'
            ? 'Selling'
            : 'Buying';

        const isClosedOrRejected = enq.status === 'Closed' || enq.status === 'Rejected';
        const friendlyStatus =
          isLocReq && enq.status === 'New'
            ? 'Requested'
            : !isLocReq && enq.purpose === 'sell' && enq.status === 'New'
              ? 'Submitted'
              : CUSTOMER_ENQUIRY_STATUS_LABELS[enq.status] || enq.status;

        const steps = isLocReq
          ? CUSTOMER_ENQUIRY_STEPS.location_request
          : enq.purpose === 'sell'
            ? CUSTOMER_ENQUIRY_STEPS.sell
            : CUSTOMER_ENQUIRY_STEPS.buy;
        const activeIdx = getStepIndex(enq, steps);

        const titleText =
          enq.purpose === 'sell'
            ? `My land: ${enq.sell_location || 'Coimbatore'}`
            : linkedProp?.title || 'Land enquiry';
        const placeText = enq.purpose === 'sell' ? '' : linkedProp?.location || '';

        return (
          <div
            key={enq.id}
            className="bg-white border border-[#E7E2D6] rounded-2xl p-5 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs text-[#5E6A64]">
                  {typeLabel} · {formatShortDate(enq.created_at)}
                </div>
                <div className="font-semibold text-base text-[#1B1F1D] mt-0.5 break-words">
                  {titleText}
                </div>
                {placeText && <div className="text-xs text-[#5E6A64]">{placeText}</div>}
              </div>
              <Badge status={isClosedOrRejected ? 'Closed' : enq.status}>{friendlyStatus}</Badge>
            </div>

            {enq.status === 'Visit scheduled' && enq.visit_date && (
              <div className="bg-[#F3E9D2]/60 text-[#7A5C1E] rounded-xl px-3.5 py-2 text-xs font-medium">
                Visit: {formatShortDate(enq.visit_date)}
                {enq.visit_time ? ` · ${enq.visit_time}` : ''}
              </div>
            )}

            {isClosedOrRejected ? (
              <div className="pt-1">
                <a
                  href={buildTelLink(settings.phone)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#12332A] text-[#12332A] px-5 py-2 text-xs font-semibold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                {steps.map((step, idx) => (
                  <span key={step} className="inline-flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full ${
                        idx <= activeIdx
                          ? 'bg-[#DCE8DF] text-[#12332A] font-semibold'
                          : 'bg-[#F2EEE3] text-[#5E6A64]'
                      }`}
                    >
                      {step}
                    </span>
                    {idx < steps.length - 1 && <span className="text-[#B9B19C]">→</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
