import React from 'react';
import { PROPERTY_STATUS_LABELS } from '@/shared/config/constants';

const STYLES = {
  available: 'bg-[#DCE8DF] text-[#12332A]',
  Available: 'bg-[#DCE8DF] text-[#12332A]',
  under_negotiation: 'bg-[#F3E9D2] text-[#7A5C1E]',
  'Under negotiation': 'bg-[#F3E9D2] text-[#7A5C1E]',
  sold: 'bg-[#F3E9D2] text-[#7A5C1E]',
  Sold: 'bg-[#F3E9D2] text-[#7A5C1E]',
  draft: 'bg-[#ECECEC] text-[#555555]',
  Draft: 'bg-[#ECECEC] text-[#555555]',
  'Needs update': 'bg-[#F5E1DE] text-[#9A3B2E]',
  Featured: 'bg-[#F3E9D2] text-[#7A5C1E]',
  New: 'bg-[#12332A] text-[#FAF8F3]',
  Contacted: 'bg-[#E3EAF3] text-[#27415F]',
  'Location shared': 'bg-[#DCE8DF] text-[#12332A]',
  'Location request': 'bg-[#F3E9D2] text-[#7A5C1E]',
  Interested: 'bg-[#E3EAF3] text-[#27415F]',
  'Visit scheduled': 'bg-[#F3E9D2] text-[#7A5C1E]',
  Visited: 'bg-[#DCE8DF] text-[#12332A]',
  'Documents verified': 'bg-[#DCE8DF] text-[#12332A]',
  Listed: 'bg-[#DCE8DF] text-[#12332A]',
  Closed: 'bg-[#ECECEC] text-[#555555]',
  Rejected: 'bg-[#F5E1DE] text-[#9A3B2E]',
  buy: 'bg-[#DCE8DF] text-[#12332A]',
  sell: 'bg-[#F3E9D2] text-[#7A5C1E]',
  Buyer: 'bg-[#DCE8DF] text-[#12332A]',
  Seller: 'bg-[#F3E9D2] text-[#7A5C1E]',
};

export function Badge({ status, children }) {
  const key = status || children;
  const cls = STYLES[key] || 'bg-[#F2EEE3] text-[#5E6A64]';
  const label =
    children ||
    PROPERTY_STATUS_LABELS[key] ||
    (key === 'buy' ? 'Buyer' : key === 'sell' ? 'Seller' : key);
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tracking-[0.01em] whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}

