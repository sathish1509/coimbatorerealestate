import React from 'react';

export function Skeleton({ className = '' }) {
  return <div className={`bg-[#E7E2D6]/60 rounded animate-pulse ${className}`} />;
}

export function PropertyCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[#E7E2D6] overflow-hidden animate-pulse">
      <div className="aspect-[4/3] bg-[#E7E2D6]/60" />
      <div className="p-5 space-y-3">
        <div className="h-3 w-1/2 bg-[#E7E2D6] rounded" />
        <div className="h-6 w-3/4 bg-[#E7E2D6] rounded" />
        <div className="h-4 w-1/3 bg-[#E7E2D6] rounded" />
      </div>
    </div>
  );
}

