import React, { useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { SlidersHorizontal } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';
import { Button } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { PropertyCardSkeleton } from '@/shared/components/ui/Skeleton';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { PropertyCard } from '@/shared/features/properties/components/PropertyCard';
import { PropertyFilters } from '@/shared/features/properties/components/PropertyFilters';

export default function PropertiesPage() {
  const { properties, propertiesLoading, propertiesError, refreshProperties, settings } = useApp();
  const [typeFilter, setTypeFilter] = useState('All types');
  const [statusFilter, setStatusFilter] = useState('All');
  const [facingFilter, setFacingFilter] = useState('All');
  const [approvalFilter, setApprovalFilter] = useState('All');
  const [priceRange, setPriceRange] = useState('all');
  const [priceSort, setPriceSort] = useState('Any price');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const debouncedSearch = useDebounce(searchQuery, 200);

  const filtered = useMemo(() => {
    let list = properties.filter((p) => p.is_published);
    if (typeFilter !== 'All types') list = list.filter((p) => p.property_type === typeFilter);
    if (statusFilter !== 'All') list = list.filter((p) => p.status === statusFilter);
    if (facingFilter !== 'All') list = list.filter((p) => p.facing === facingFilter);
    if (approvalFilter !== 'All') list = list.filter((p) => p.approval_type === approvalFilter);
    if (priceRange !== 'all') {
      list = list.filter((p) => {
        const total = Number(p.total_price || p.land_area * p.price_per_unit);
        if (priceRange === 'under_25l') return total < 2500000;
        if (priceRange === '25l_50l') return total >= 2500000 && total <= 5000000;
        if (priceRange === '50l_1cr') return total > 5000000 && total <= 10000000;
        if (priceRange === 'above_1cr') return total > 10000000;
        return true;
      });
    }
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          (p.district && p.district.toLowerCase().includes(q)) ||
          (p.landmark && p.landmark.toLowerCase().includes(q))
      );
    }
    if (priceSort === 'Low to high') {
      list = [...list].sort((a, b) => Number(a.total_price) - Number(b.total_price));
    } else if (priceSort === 'High to low') {
      list = [...list].sort((a, b) => Number(b.total_price) - Number(a.total_price));
    }
    return list;
  }, [
    properties,
    typeFilter,
    statusFilter,
    facingFilter,
    approvalFilter,
    priceRange,
    priceSort,
    debouncedSearch,
  ]);

  return (
    <PageShell>
      <Helmet>
        <title>All Lands — {settings.business_name}</title>
        <meta
          name="description"
          content="Browse verified residential, agricultural and commercial lands across Coimbatore."
        />
      </Helmet>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-8 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h1 className="font-serif font-medium text-[clamp(34px,5vw,48px)] text-[#1B1F1D]">
            All lands
          </h1>
          <Button
            variant="outline"
            onClick={() => setFiltersOpen((v) => !v)}
            className="md:hidden px-4 py-2"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {filtersOpen ? 'Hide filters' : 'Filter'}
          </Button>
        </div>

        <PropertyFilters
          filtersOpen={filtersOpen}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          facingFilter={facingFilter}
          setFacingFilter={setFacingFilter}
          approvalFilter={approvalFilter}
          setApprovalFilter={setApprovalFilter}
          priceRange={priceRange}
          setPriceRange={setPriceRange}
          priceSort={priceSort}
          setPriceSort={setPriceSort}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
        />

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
              className="ml-3 underline font-semibold text-[#12332A]"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching lands found"
            description="Try clearing your filters or searching another Coimbatore locality."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setTypeFilter('All types');
                  setStatusFilter('All');
                  setFacingFilter('All');
                  setApprovalFilter('All');
                  setPriceRange('all');
                  setPriceSort('Any price');
                  setSearchQuery('');
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {filtered.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

