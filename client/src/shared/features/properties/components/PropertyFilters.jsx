import React from 'react';
import {
  APPROVAL_TYPES,
  FACING_OPTIONS,
  PRICE_RANGE_OPTIONS,
  PROPERTY_TYPES,
  PUBLIC_PROPERTY_STATUSES,
} from '@/shared/config/constants';

export function PropertyFilters({
  filtersOpen,
  typeFilter,
  setTypeFilter,
  statusFilter,
  setStatusFilter,
  facingFilter,
  setFacingFilter,
  approvalFilter,
  setApprovalFilter,
  priceRange,
  setPriceRange,
  priceSort,
  setPriceSort,
  searchQuery,
  setSearchQuery,
}) {
  const fieldCls =
    'mt-1.5 block w-full md:w-auto px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm sm:text-base text-[#1B1F1D] transition-colors duration-150 hover:border-[#B8B09E] focus:outline-none focus:border-[#12332A] focus:ring-2 focus:ring-[#12332A]/12';

  return (
    <div
      className={`${
        filtersOpen ? 'flex' : 'hidden'
      } md:flex flex-col md:flex-row md:flex-wrap md:items-end gap-3 mb-8`}
    >
      <label className="text-xs font-medium text-[#4A554F] block">
        Type
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={fieldCls}
        >
          <option>All types</option>
          {PROPERTY_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-[#4A554F] block">
        Status
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={fieldCls}
        >
          <option value="All">All</option>
          {PUBLIC_PROPERTY_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-[#4A554F] block">
        Facing
        <select
          value={facingFilter}
          onChange={(e) => setFacingFilter(e.target.value)}
          className={fieldCls}
        >
          <option value="All">Any facing</option>
          {FACING_OPTIONS.filter((o) => o.value !== 'unknown').map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-[#4A554F] block">
        Approval
        <select
          value={approvalFilter}
          onChange={(e) => setApprovalFilter(e.target.value)}
          className={fieldCls}
        >
          <option value="All">Any approval</option>
          {APPROVAL_TYPES.filter((o) => o.value !== 'not_sure').map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-[#4A554F] block">
        Budget
        <select
          value={priceRange}
          onChange={(e) => setPriceRange(e.target.value)}
          className={fieldCls}
        >
          {PRICE_RANGE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-[#4A554F] block">
        Sort
        <select
          value={priceSort}
          onChange={(e) => setPriceSort(e.target.value)}
          className={fieldCls}
        >
          <option>Any price</option>
          <option>Low to high</option>
          <option>High to low</option>
        </select>
      </label>

      <label className="text-xs font-medium text-[#4A554F] block flex-1 min-w-[200px]">
        Search area or plot
        <input
          type="text"
          placeholder="e.g. Saravanampatti, Vadavalli..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="mt-1.5 block w-full px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm sm:text-base text-[#1B1F1D] placeholder:text-[#8A948E] transition-colors duration-150 hover:border-[#B8B09E] focus:outline-none focus:border-[#12332A] focus:ring-2 focus:ring-[#12332A]/12"
        />
      </label>
    </div>
  );
}

