import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { Badge } from '@/shared/components/ui/Badge';
import { PROPERTY_STATUSES } from '@/shared/config/constants';
import { formatINR, unitLabel } from '@/shared/lib/formatters';
import { buildMapsDirectionsUrl } from '@/shared/lib/linkBuilders';
import { getNeedsUpdateReasons, isNeedsUpdate, statusLabel } from '@/shared/lib/propertyHelpers';
import { adminPropertyService as propertyService } from '@/apps/admin/services/adminPropertyService';
import { QuickEditSheet } from '@/apps/admin/components/QuickEditSheet';

export default function AdminPropertiesPage() {
  const { properties, propertiesLoading, refreshProperties, showToast, settings } = useApp();
  const [statusFilter, setStatusFilter] = useState('all');
  const [featuredFilter, setFeaturedFilter] = useState('all');
  const [needsUpdateOnly, setNeedsUpdateOnly] = useState(false);
  const [quickEditProp, setQuickEditProp] = useState(null);

  const filteredProperties = useMemo(() => {
    return properties.filter((prop) => {
      if (statusFilter !== 'all' && prop.status !== statusFilter) return false;
      if (featuredFilter === 'featured' && !prop.is_featured) return false;
      if (needsUpdateOnly && !isNeedsUpdate(prop)) return false;
      return true;
    });
  }, [properties, statusFilter, featuredFilter, needsUpdateOnly]);

  const handleToggleSold = async (prop) => {
    const nextStatus = prop.status === 'sold' ? 'available' : 'sold';
    const { error } = await propertyService.update(prop.id, { status: nextStatus });
    if (!error) {
      showToast(`Marked as ${statusLabel(nextStatus)}`);
      await refreshProperties();
    }
  };

  const handleTogglePublish = async (prop) => {
    const nextPub = !prop.is_published;
    if (
      nextPub &&
      (!prop.title?.trim() ||
        !prop.location?.trim() ||
        !(Number(prop.land_area) > 0) ||
        !(Number(prop.price_per_unit) > 0) ||
        !prop.property_type ||
        !prop.property_images?.length)
    ) {
      showToast('Complete required fields and add at least 1 photo before publishing.');
      return;
    }
    const patch = {
      is_published: nextPub,
      ...(nextPub && prop.status === 'draft' ? { status: 'available' } : {}),
    };
    const { error } = await propertyService.update(prop.id, patch);
    if (error) {
      showToast(error.message || 'Could not update publish status.');
      return;
    }
    showToast(nextPub ? 'Published on website' : 'Unpublished (draft)');
    await refreshProperties();
  };

  const handleDelete = async (prop) => {
    if (!window.confirm(`Delete "${prop.title}"?`)) return;
    const { error } = await propertyService.remove(prop.id);
    if (!error) {
      showToast('Property deleted');
      await refreshProperties();
    }
  };

  return (
    <AdminSidebar>
      <Helmet>
        <title>Admin Properties — {settings.business_name}</title>
      </Helmet>

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif font-medium text-3xl sm:text-4xl tracking-[-0.01em] text-[#1B1F1D]">Properties</h1>
          <Link
            to="/properties/new"
            className="hidden md:inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#B08D4A] text-[#12332A] hover:bg-[#9C7B3E] active:scale-[0.98] transition-all duration-150 px-5 py-2.5 text-sm font-semibold shadow-xs"
          >
            + Add property
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm text-[#1B1F1D] transition-colors duration-150 hover:border-[#B8B09E] focus:outline-none focus:border-[#12332A] focus:ring-2 focus:ring-[#12332A]/12"
          >
            <option value="all">All statuses</option>
            {PROPERTY_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by featured"
            value={featuredFilter}
            onChange={(e) => setFeaturedFilter(e.target.value)}
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm text-[#1B1F1D] transition-colors duration-150 hover:border-[#B8B09E] focus:outline-none focus:border-[#12332A] focus:ring-2 focus:ring-[#12332A]/12"
          >
            <option value="all">All listings</option>
            <option value="featured">Featured only</option>
          </select>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm text-[#1B1F1D] hover:border-[#B8B09E] transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={needsUpdateOnly}
              onChange={(e) => setNeedsUpdateOnly(e.target.checked)}
              className="w-4 h-4"
            />
            Needs update
          </label>
        </div>

        {propertiesLoading ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            Loading properties...
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            No matching properties.
          </div>
        ) : (
          <>
            <div className="md:hidden flex flex-col gap-3">
              {filteredProperties.map((prop) => (
                <div
                  key={prop.id}
                  className="bg-white border border-[#E7E2D6] rounded-2xl p-4 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-base">{prop.title}</div>
                      <div className="text-xs text-[#5E6A64]">{prop.location}</div>
                    </div>
                    <Badge status={prop.status} />
                  </div>
                  <div className="text-sm font-medium text-[#12332A]">
                    {formatINR(prop.price_per_unit)} / {unitLabel(prop.area_unit, 1)} · {prop.land_area}{' '}
                    {unitLabel(prop.area_unit, prop.land_area)}
                  </div>
                  <div className="flex flex-wrap gap-3 pt-2 border-t border-[#EFEADD] text-sm">
                    {prop.property_private_location?.latitude && (
                      <a
                        href={buildMapsDirectionsUrl(
                          prop.property_private_location.latitude,
                          prop.property_private_location.longitude,
                          prop.location
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] inline-flex items-center font-semibold text-[#12332A]"
                      >
                        Directions
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setQuickEditProp(prop)}
                      className="min-h-[44px] font-semibold text-[#12332A]"
                    >
                      Quick edit
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block bg-white border border-[#E7E2D6] rounded-2xl overflow-x-auto">
              <table className="w-full border-collapse text-sm min-w-[860px]">
                <thead>
                  <tr className="text-left text-[#5E6A64] text-xs">
                    <th className="p-4 font-medium">Property</th>
                    <th className="p-4 font-medium">Area</th>
                    <th className="p-4 font-medium">Price</th>
                    <th className="p-4 font-medium">Status</th>
                    <th className="p-4 font-medium">Featured</th>
                    <th className="p-4 font-medium">Health</th>
                    <th className="p-4 font-medium">Published</th>
                    <th className="p-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProperties.map((prop) => {
                    const reasons = getNeedsUpdateReasons(prop);
                    return (
                      <tr key={prop.id} className="border-t border-[#EFEADD]">
                        <td className="p-4">
                          <div className="font-semibold">{prop.title}</div>
                          <div className="text-xs text-[#5E6A64]">{prop.location}</div>
                        </td>
                        <td className="p-4">
                          {prop.land_area} {unitLabel(prop.area_unit, prop.land_area)}
                        </td>
                        <td className="p-4">
                          {formatINR(prop.price_per_unit)} / {unitLabel(prop.area_unit, 1)}
                        </td>
                        <td className="p-4">
                          <Badge status={prop.status} />
                        </td>
                        <td className="p-4">
                          {prop.is_featured ? <Badge status="Featured" /> : '—'}
                        </td>
                        <td className="p-4">
                          {reasons.length > 0 ? (
                            <span title={reasons.join(', ')}>
                              <Badge status="Needs update" />
                            </span>
                          ) : (
                            <span className="text-xs text-[#5E6A64]">OK</span>
                          )}
                        </td>
                        <td className="p-4">{prop.is_published ? 'Yes' : 'No'}</td>
                        <td className="p-4 whitespace-nowrap space-x-2">
                          <Link
                            to={`/properties/${prop.id}/edit`}
                            className="text-[#12332A] font-semibold hover:underline"
                          >
                            Edit
                          </Link>
                          {prop.property_private_location?.latitude && (
                            <>
                              <span>·</span>
                              <a
                                href={buildMapsDirectionsUrl(
                                  prop.property_private_location.latitude,
                                  prop.property_private_location.longitude,
                                  prop.location
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#12332A] font-semibold hover:underline"
                              >
                                Directions
                              </a>
                            </>
                          )}
                          <span>·</span>
                          <button
                            type="button"
                            onClick={() => handleToggleSold(prop)}
                            className="text-[#12332A] font-semibold hover:underline cursor-pointer"
                          >
                            {prop.status === 'sold' ? 'Mark available' : 'Mark sold'}
                          </button>
                          <span>·</span>
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(prop)}
                            className="text-[#12332A] font-semibold hover:underline cursor-pointer"
                          >
                            {prop.is_published ? 'Unpublish' : 'Publish'}
                          </button>
                          <span>·</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(prop)}
                            className="text-[#9A3B2E] font-semibold hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {quickEditProp && (
        <QuickEditSheet
          property={quickEditProp}
          onClose={() => setQuickEditProp(null)}
          onSaved={refreshProperties}
          showToast={showToast}
        />
      )}
    </AdminSidebar>
  );
}

