import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { Badge } from '@/shared/components/ui/Badge';
import { BUYER_ENQUIRY_STATUSES, ENQUIRY_TYPES, SELLER_ENQUIRY_STATUSES } from '@/shared/config/constants';
import { buildMapsDirectionsUrl, buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';
import { adminEnquiryService as enquiryService } from '@/apps/admin/services/adminEnquiryService';

export default function AdminEnquiriesPage() {
  const {
    adminEnquiries,
    adminEnquiriesLoading,
    refreshAdminEnquiries,
    properties,
    showToast,
    settings,
    setBackGuard,
  } = useApp();
  const [filter, setFilter] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [notes, setNotes] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('');
  const [followUp, setFollowUp] = useState('');

  useEffect(() => {
    if (editingId) {
      setBackGuard(() => () => window.confirm('Discard changes?'));
    } else {
      setBackGuard(null);
    }
    return () => setBackGuard(null);
  }, [editingId, setBackGuard]);

  const filtered = adminEnquiries.filter((e) => {
    if (filter === 'Buyers') return e.purpose === 'buy';
    if (filter === 'Sellers') return e.purpose === 'sell';
    return true;
  });

  const handleStatusChange = async (id, status) => {
    const { error } = await enquiryService.updateAdmin(id, { status });
    if (!error) {
      showToast(`Status updated to ${status}`);
      await refreshAdminEnquiries();
    }
  };

  const openManage = (enq) => {
    setEditingId(enq.id);
    setNotes(enq.internal_notes || '');
    setVisitDate(enq.visit_date || '');
    setVisitTime(enq.visit_time || '');
    setFollowUp(enq.next_follow_up_date || '');
  };

  const saveManage = async (id) => {
    const { error } = await enquiryService.updateAdmin(id, {
      internal_notes: notes,
      visit_date: visitDate || null,
      visit_time: visitTime || null,
      next_follow_up_date: followUp || null,
    });
    if (!error) {
      showToast('Enquiry details saved');
      setEditingId(null);
      await refreshAdminEnquiries();
    }
  };

  const pillCls = (active) =>
    `min-h-[44px] px-4 py-2 rounded-full text-sm transition-colors duration-150 cursor-pointer ${
      active
        ? 'bg-[#12332A] text-[#FAF8F3] font-medium shadow-xs'
        : 'bg-[#F2EEE3] text-[#1B1F1D] hover:bg-[#E7E2D6]'
    }`;

  return (
    <AdminSidebar>
      <Helmet>
        <title>Admin Enquiries — {settings.business_name}</title>
      </Helmet>

      <div className="flex flex-col gap-6">
        <h1 className="font-serif font-medium text-3xl sm:text-4xl text-[#1B1F1D]">Enquiries</h1>

        <div className="flex flex-wrap gap-2">
          <button type="button" className={pillCls(filter === 'All')} onClick={() => setFilter('All')}>
            All
          </button>
          <button type="button" className={pillCls(filter === 'Buyers')} onClick={() => setFilter('Buyers')}>
            Buyers
          </button>
          <button type="button" className={pillCls(filter === 'Sellers')} onClick={() => setFilter('Sellers')}>
            Sellers
          </button>
        </div>

        {adminEnquiriesLoading ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            Loading enquiries...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            No enquiries found.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((enq) => {
              const opts = enq.purpose === 'sell' ? SELLER_ENQUIRY_STATUSES : BUYER_ENQUIRY_STATUSES;
              const linkedProp = properties.find((p) => p.id === enq.property_id);

              return (
                <div
                  key={enq.id}
                  className="bg-white border border-[#E7E2D6] rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-base">{enq.customer_name}</span>
                        <Badge status={enq.purpose} />
                        {enq.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST && (
                          <Badge status="Location request" />
                        )}
                      </div>
                      <div className="text-xs text-[#5E6A64] mt-1">
                        {enq.purpose === 'sell'
                          ? `${enq.sell_location || 'Coimbatore'} · ${enq.sell_area || ''} ${
                              enq.sell_expected_price ? `· ${enq.sell_expected_price}` : ''
                            }`
                          : `${linkedProp?.title || 'General buy enquiry'}${
                              enq.budget ? ` · Budget: ${enq.budget}` : ''
                            }`}
                      </div>
                      {enq.message && (
                        <p className="text-sm text-[#1B1F1D] mt-1.5">{enq.message}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={buildTelLink(enq.phone)}
                        className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-full bg-[#F2EEE3] text-[#12332A] text-sm font-semibold"
                      >
                        {enq.phone}
                      </a>
                      <select
                        value={enq.status}
                        onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                        className="min-h-[44px] px-3.5 py-2 rounded-full border border-[#D8D2C3] bg-white text-sm"
                      >
                        {opts.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFEADD] text-xs text-[#5E6A64]">
                    <div className="flex flex-wrap gap-4">
                      {enq.visit_date && (
                        <span>
                          Visit: <strong className="text-[#1B1F1D]">{enq.visit_date}</strong>{' '}
                          {enq.visit_time || ''}
                        </span>
                      )}
                      {enq.next_follow_up_date && (
                        <span>
                          Follow-up: <strong className="text-[#1B1F1D]">{enq.next_follow_up_date}</strong>
                        </span>
                      )}
                      {enq.internal_notes && (
                        <span>
                          Notes: <strong className="text-[#1B1F1D]">{enq.internal_notes}</strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 items-center">
                      {enq.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST && linkedProp && (
                        <>
                          <a
                            href={buildWhatsAppLink(
                              enq.phone,
                              `Hi ${enq.customer_name}, here is the exact location for "${linkedProp.title}" (${linkedProp.location}): ${
                                linkedProp.property_private_location?.map_link ||
                                buildMapsDirectionsUrl(
                                  linkedProp.property_private_location?.latitude,
                                  linkedProp.property_private_location?.longitude,
                                  linkedProp.location
                                )
                              }`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] inline-flex items-center rounded-full bg-[#B08D4A] text-[#12332A] px-4 py-2 text-xs font-semibold"
                          >
                            Send location on WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(enq.id, 'Location shared')}
                            className="min-h-[44px] text-sm font-semibold text-[#12332A] cursor-pointer"
                          >
                            Mark location shared
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => (editingId === enq.id ? setEditingId(null) : openManage(enq))}
                        className="min-h-[44px] text-sm font-semibold text-[#12332A] cursor-pointer"
                      >
                        {editingId === enq.id ? 'Close' : 'Notes & Visit'}
                      </button>

                      {enq.purpose === 'sell' && (
                        <Link
                          to={`/properties/new?fromEnquiry=${enq.id}`}
                          className="hidden md:inline-flex min-h-[44px] items-center rounded-full bg-[#B08D4A] text-[#12332A] px-4 py-2 text-xs font-semibold"
                        >
                          Convert to listing
                        </Link>
                      )}
                    </div>
                  </div>

                  {editingId === enq.id && (
                    <div className="bg-[#FAF8F3] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="text-xs text-[#5E6A64] block">
                        Visit date
                        <input
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                        />
                      </label>
                      <label className="text-xs text-[#5E6A64] block">
                        Visit time
                        <input
                          type="text"
                          placeholder="10:00 AM"
                          value={visitTime}
                          onChange={(e) => setVisitTime(e.target.value)}
                          className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                        />
                      </label>
                      <label className="text-xs text-[#5E6A64] block">
                        Next follow-up date
                        <input
                          type="date"
                          value={followUp}
                          onChange={(e) => setFollowUp(e.target.value)}
                          className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                        />
                      </label>
                      <label className="text-xs text-[#5E6A64] block sm:col-span-3">
                        Private internal notes (never visible to customer)
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                        />
                      </label>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          onClick={() => saveManage(enq.id)}
                          className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-5 py-2 text-sm font-semibold cursor-pointer"
                        >
                          Save details
                        </button>
                      </div>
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

