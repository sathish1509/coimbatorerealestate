import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { Badge } from '@/shared/components/ui/Badge';
import { buildMapsDirectionsUrl } from '@/shared/lib/linkBuilders';
import { adminVisitService as visitService } from '@/apps/admin/services/adminVisitService';

export default function AdminVisitsPage() {
  const { adminEnquiries, adminEnquiriesLoading, refreshAdminEnquiries, properties, showToast, settings } =
    useApp();
  const [rescheduleId, setRescheduleId] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('10:00 AM');

  const visits = visitService.extractScheduledVisits(adminEnquiries);

  const handleMarkVisited = async (id) => {
    const { error } = await visitService.markVisited(id);
    if (!error) {
      showToast('Site visit marked as visited');
      await refreshAdminEnquiries();
    }
  };

  const handleSaveReschedule = async (id) => {
    if (!newDate) return;
    const { error } = await visitService.reschedule(id, newDate, newTime);
    if (!error) {
      showToast('Visit rescheduled');
      setRescheduleId(null);
      await refreshAdminEnquiries();
    }
  };

  return (
    <AdminSidebar>
      <Helmet>
        <title>Site Visits — {settings.business_name}</title>
      </Helmet>

      <div className="flex flex-col gap-6">
        <h1 className="font-serif font-medium text-3xl sm:text-4xl text-[#1B1F1D]">Site visits</h1>

        {adminEnquiriesLoading ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            Loading site visits...
          </div>
        ) : visits.length === 0 ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            No site visits scheduled yet. Set a visit date in Enquiries to see it here.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visits.map((v) => {
              const prop = properties.find((p) => p.id === v.property_id);
              const place = prop?.title || v.sell_location || 'Coimbatore';

              return (
                <div
                  key={v.id}
                  className="bg-white border border-[#E7E2D6] rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-[#5E6A64]">
                        {v.visit_date || 'Date TBD'} · {v.visit_time || '10:00 AM'}
                      </div>
                      <div className="font-semibold text-base mt-0.5">
                        {v.customer_name} · {place}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge status={v.purpose} />
                      <Badge status={v.status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 pt-2 border-t border-[#EFEADD] text-sm">
                    <a
                      href={buildMapsDirectionsUrl(
                        prop?.property_private_location?.latitude,
                        prop?.property_private_location?.longitude,
                        place
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center font-semibold text-[#12332A]"
                    >
                      Directions
                    </a>
                    <button
                      type="button"
                      onClick={() => handleMarkVisited(v.id)}
                      className="min-h-[44px] font-semibold text-[#12332A] cursor-pointer"
                    >
                      Mark visited
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleId(v.id);
                        setNewDate(v.visit_date || '');
                        setNewTime(v.visit_time || '10:00 AM');
                      }}
                      className="min-h-[44px] font-semibold text-[#12332A] cursor-pointer"
                    >
                      Reschedule
                    </button>
                  </div>

                  {rescheduleId === v.id && (
                    <div className="bg-[#FAF8F3] rounded-xl p-4 flex flex-wrap gap-3 items-end">
                      <label className="text-xs text-[#5E6A64]">
                        New date
                        <input
                          type="date"
                          value={newDate}
                          onChange={(e) => setNewDate(e.target.value)}
                          className="mt-1 block px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                        />
                      </label>
                      <label className="text-xs text-[#5E6A64]">
                        Time
                        <input
                          type="text"
                          value={newTime}
                          onChange={(e) => setNewTime(e.target.value)}
                          className="mt-1 block px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleSaveReschedule(v.id)}
                        className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-5 py-2 text-sm font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminSidebar>
  );
}

