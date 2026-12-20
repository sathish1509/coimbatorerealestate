import React from 'react';

export function EmptyState({ title, description, action }) {
  return (
    <div className="bg-white border border-[#E7E2D6] rounded-2xl p-8 sm:p-10 text-center">
      {title && <div className="font-serif text-2xl text-[#1B1F1D] mb-2">{title}</div>}
      {description && <p className="text-sm text-[#5E6A64] mb-5">{description}</p>}
      {action}
    </div>
  );
}

