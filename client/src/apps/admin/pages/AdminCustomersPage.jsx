import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Download, MessageCircle, Phone, Trash2, X } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { Badge } from '@/shared/components/ui/Badge';
import { CUSTOMER_TAGS, ENQUIRY_TYPES } from '@/shared/config/constants';
import { downloadCsv } from '@/apps/admin/lib/csvExport';
import { formatShortDate } from '@/shared/lib/formatters';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';
import { adminCustomerService } from '@/apps/admin/services/adminCustomerService';
import { adminViewService as propertyViewService } from '@/apps/admin/services/adminViewService';

const PAGE_SIZE = 20;

export default function AdminCustomersPage() {
  const { properties, adminEnquiries, refreshAdminEnquiries, showToast, settings } = useApp();
  const [searchParams] = useSearchParams();
  const initialFilter = searchParams.get('filter') === 'follow_up_due' ? 'follow_up_due' : 'all';

  const [customers, setCustomers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [allViews, setAllViews] = useState([]);

  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [enquiryFilter, setEnquiryFilter] = useState(initialFilter);
  const [sortBy, setSortBy] = useState('last_activity');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [detailSaved, setDetailSaved] = useState([]);
  const [tagInput, setTagInput] = useState('none');
  const [notesInput, setNotesInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    const [custRes, viewsRes] = await Promise.all([
      adminCustomerService.listAdminCustomers({
        search,
        purpose: purposeFilter,
        tag: tagFilter,
        hasOpenEnquiry: enquiryFilter === 'open',
        noEnquiry: enquiryFilter === 'none',
        followUpDue: enquiryFilter === 'follow_up_due',
        sort: sortBy,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
      propertyViewService.listAdminReport(),
    ]);
    setCustomers(custRes.data || []);
    setTotalCount(custRes.totalCount || 0);
    setAllViews(viewsRes.data || []);
    setLoading(false);
  }, [search, purposeFilter, tagFilter, enquiryFilter, sortBy, page]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const paged = customers;

  const selectedCustomer = customers.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    if (!selectedCustomer) return;
    setTagInput(selectedCustomer.tag || 'none');
    setNotesInput(selectedCustomer.notes || '');
    setFollowUpInput(selectedCustomer.next_follow_up_date || '');
    adminCustomerService.getCustomerSaved(selectedCustomer.id).then(({ data }) => {
      setDetailSaved(data || []);
    });
  }, [selectedCustomer]);

  const propMap = useMemo(
    () => Object.fromEntries(properties.map((p) => [p.id, p])),
    [properties]
  );

  const detailEnquiries = useMemo(
    () => (selectedCustomer ? adminEnquiries.filter((e) => e.user_id === selectedCustomer.id) : []),
    [selectedCustomer, adminEnquiries]
  );

  const detailViews = useMemo(() => {
    if (!selectedCustomer) return [];
    const map = new Map();
    for (const v of allViews) {
      if (v.user_id !== selectedCustomer.id) continue;
      if (!map.has(v.property_id)) {
        map.set(v.property_id, {
          property_id: v.property_id,
          title: propMap[v.property_id]?.title || 'Land listing',
          count: 0,
          lastViewed: v.viewed_at,
        });
      }
      const row = map.get(v.property_id);
      row.count += 1;
      if (v.viewed_at > row.lastViewed) row.lastViewed = v.viewed_at;
    }
    return Array.from(map.values()).sort((a, b) => b.lastViewed.localeCompare(a.lastViewed));
  }, [selectedCustomer, allViews, propMap]);

  const timeline = useMemo(() => {
    if (!selectedCustomer) return [];
    const events = [];
    if (selectedCustomer.created_at) {
      events.push({
        id: 'joined',
        date: selectedCustomer.created_at,
        label: 'Signed up',
      });
    }
    for (const e of detailEnquiries) {
      const propTitle = propMap[e.property_id]?.title || e.sell_location || 'Coimbatore';
      if (e.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST) {
        events.push({
          id: `loc-${e.id}`,
          date: e.created_at,
          label: `Location request · ${propTitle} (${e.status})`,
        });
      } else {
        events.push({
          id: `enq-${e.id}`,
          date: e.created_at,
          label: `Enquiry (${e.purpose}) · ${propTitle} (${e.status})`,
        });
      }
      if (e.visit_date) {
        events.push({
          id: `visit-${e.id}`,
          date: e.visit_date,
          label:
            e.status === 'Visited'
              ? `Visit done · ${propTitle}`
              : `Visit scheduled · ${propTitle}`,
        });
      }
    }
    for (const s of detailSaved) {
      const propTitle = propMap[s.property_id]?.title || 'Land listing';
      events.push({
        id: `saved-${s.property_id}`,
        date: s.created_at,
        label: `Saved land · ${propTitle}`,
      });
    }
    return events.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [selectedCustomer, detailEnquiries, detailSaved, propMap]);

  const handleSaveAdminData = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSavingAdmin(true);
    const { error } = await adminCustomerService.saveCustomerAdminData(selectedCustomer.id, {
      tag: tagInput,
      notes: notesInput,
      next_follow_up_date: followUpInput || null,
    });
    setSavingAdmin(false);
    if (error) {
      showToast('Could not save customer notes');
      return;
    }
    showToast('Customer notes saved');
    await loadCustomers();
  };

  const handleAnonymise = async () => {
    if (!selectedCustomer) return;
    if (
      !window.confirm(
        `Delete/anonymise "${selectedCustomer.name || selectedCustomer.phone}"? Their profile and saved lands will be removed, and enquiries will be anonymised as "Deleted customer".`
      )
    ) {
      return;
    }
    const { error } = await adminCustomerService.anonymiseCustomer(selectedCustomer.id);
    if (error) {
      showToast('Could not anonymise customer');
      return;
    }
    showToast('Customer deleted and enquiries anonymised');
    setSelectedId(null);
    await Promise.all([loadCustomers(), refreshAdminEnquiries()]);
  };

  const handleExportCsv = () => {
    downloadCsv(
      'customers.csv',
      [
        'Name',
        'Phone',
        'Buy or Sell',
        'Joined',
        'Last Activity',
        'Enquiries',
        'Saved Lands',
        'Tag',
        'Next Follow-up',
      ],
      paged.map((c) => [
        c.name || 'Customer',
        c.phone,
        c.purpose,
        formatShortDate(c.created_at),
        formatShortDate(c.last_activity_at),
        c.enquiries_count,
        c.saved_count,
        c.tag || 'none',
        c.next_follow_up_date || '',
      ]),
      [1]
    );
  };

  return (
    <AdminSidebar>
      <Helmet>
        <title>Admin Customers | {settings.business_name}</title>
      </Helmet>

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif font-medium text-3xl sm:text-4xl text-[#1B1F1D]">
            Customers
          </h1>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={paged.length === 0}
            className="hidden md:inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#12332A] text-[#12332A] px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>

        {/* Search & filters */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or phone..."
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm min-w-[200px] flex-1"
          />
          <select
            aria-label="Filter by buy or sell"
            value={purposeFilter}
            onChange={(e) => {
              setPurposeFilter(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm"
          >
            <option value="all">Buy & Sell</option>
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
          </select>
          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => {
              setTagFilter(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm"
          >
            <option value="all">All tags</option>
            {CUSTOMER_TAGS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by enquiry status"
            value={enquiryFilter}
            onChange={(e) => {
              setEnquiryFilter(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm"
          >
            <option value="all">All customers</option>
            <option value="open">Has open enquiry</option>
            <option value="none">No enquiry yet</option>
            <option value="follow_up_due">Follow-up due</option>
          </select>
          <select
            aria-label="Sort customers"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 rounded-full border border-[#D8D2C3] bg-white text-sm"
          >
            <option value="last_activity">Sort: Last activity</option>
            <option value="joined">Sort: Joined</option>
          </select>
        </div>

        {loading ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            Loading customers...
          </div>
        ) : paged.length === 0 ? (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
            No matching customers.
          </div>
        ) : (
          <>
            {/* Phone cards */}
            <div className="md:hidden flex flex-col gap-3">
              {paged.map((c) => (
                <div
                  key={c.id}
                  className="bg-white border border-[#E7E2D6] rounded-2xl p-4 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className="text-left font-semibold text-base text-[#1B1F1D]"
                    >
                      {c.name || 'Customer'}
                    </button>
                    <Badge status={c.purpose} />
                  </div>
                  <div className="text-xs text-[#5E6A64]">
                    {c.phone} · Enquiries: {c.enquiries_count} · Saved: {c.saved_count}
                  </div>
                  <div className="text-xs text-[#5E6A64]">
                    Tag: {c.tag || 'none'} · Follow-up: {c.next_follow_up_date || '—'}
                  </div>
                  <div className="flex flex-wrap gap-3 pt-2 border-t border-[#EFEADD] text-xs font-semibold">
                    <a
                      href={buildTelLink(c.phone)}
                      className="min-h-[44px] inline-flex items-center text-[#12332A]"
                    >
                      Call
                    </a>
                    <a
                      href={buildWhatsAppLink(c.phone, `Hi ${c.name || ''},`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center text-[#12332A]"
                    >
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className="min-h-[44px] inline-flex items-center text-[#12332A]"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Laptop table */}
            <div className="hidden md:block bg-white border border-[#E7E2D6] rounded-2xl overflow-x-auto">
              <table className="w-full border-collapse text-sm min-w-[920px]">
                <thead>
                  <tr className="text-left text-[#5E6A64] text-xs">
                    <th className="p-4 font-medium">Name</th>
                    <th className="p-4 font-medium">Phone</th>
                    <th className="p-4 font-medium">Buy / Sell</th>
                    <th className="p-4 font-medium">Joined</th>
                    <th className="p-4 font-medium">Last activity</th>
                    <th className="p-4 font-medium">Enquiries</th>
                    <th className="p-4 font-medium">Saved</th>
                    <th className="p-4 font-medium">Tag</th>
                    <th className="p-4 font-medium">Follow-up</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`border-t border-[#EFEADD] cursor-pointer ${
                        selectedId === c.id ? 'bg-[#FAF8F3]' : 'hover:bg-[#FAF8F3]/60'
                      }`}
                    >
                      <td className="p-4 font-semibold">{c.name || 'Customer'}</td>
                      <td className="p-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <a href={buildTelLink(c.phone)} className="text-[#12332A] hover:underline">
                            {c.phone}
                          </a>
                          <a
                            href={buildWhatsAppLink(c.phone, `Hi ${c.name || ''},`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-[#7A5C1E] hover:underline"
                          >
                            WA
                          </a>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge status={c.purpose} />
                      </td>
                      <td className="p-4 text-xs">{formatShortDate(c.created_at)}</td>
                      <td className="p-4 text-xs">{formatShortDate(c.last_activity_at)}</td>
                      <td className="p-4">{c.enquiries_count}</td>
                      <td className="p-4">{c.saved_count}</td>
                      <td className="p-4 capitalize">{c.tag || 'none'}</td>
                      <td className="p-4 text-xs">{c.next_follow_up_date || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-[#5E6A64]">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="min-h-[36px] px-4 rounded-full border border-[#D8D2C3] bg-white disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="min-h-[36px] px-4 rounded-full border border-[#D8D2C3] bg-white disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Customer Detail Panel */}
        {selectedCustomer && (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 sm:p-6 space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEADD] pb-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1B1F1D]">
                  {selectedCustomer.name || 'Customer'}
                </h2>
                <div className="text-xs text-[#5E6A64] mt-1">
                  {selectedCustomer.phone} · {selectedCustomer.purpose} ·{' '}
                  {selectedCustomer.email || 'No email'} · Joined{' '}
                  {formatShortDate(selectedCustomer.created_at)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close customer details"
                className="w-10 h-10 inline-flex items-center justify-center rounded-full text-[#5E6A64]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <a
                href={buildTelLink(selectedCustomer.phone)}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-[#12332A] text-[#12332A] px-5 py-2 text-xs font-semibold"
              >
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
              <a
                href={buildWhatsAppLink(selectedCustomer.phone, `Hi ${selectedCustomer.name || ''},`)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#B08D4A] text-[#12332A] px-5 py-2 text-xs font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              <Link
                to="/enquiries"
                className="min-h-[44px] inline-flex items-center rounded-full bg-[#F2EEE3] text-[#12332A] px-5 py-2 text-xs font-semibold"
              >
                Open enquiries
              </Link>
              <button
                type="button"
                onClick={handleAnonymise}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-[#9A3B2E] text-[#9A3B2E] px-5 py-2 text-xs font-semibold ml-auto cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete / anonymise
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Admin-only tag, notes, follow-up */}
              <form onSubmit={handleSaveAdminData} className="bg-[#FAF8F3] rounded-xl p-4 space-y-3">
                <div className="text-xs font-semibold text-[#12332A]">Admin-only notes & tag</div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-[#5E6A64] block">
                    Tag
                    <select
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                    >
                      {CUSTOMER_TAGS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-[#5E6A64] block">
                    Next follow-up
                    <input
                      type="date"
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                    />
                  </label>
                </div>
                <label className="text-xs text-[#5E6A64] block">
                  Notes
                  <textarea
                    rows={3}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 rounded-lg border border-[#D8D2C3] bg-white text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="min-h-[40px] rounded-full bg-[#12332A] text-[#FAF8F3] px-5 py-2 text-xs font-semibold cursor-pointer"
                >
                  {savingAdmin ? 'Saving...' : 'Save'}
                </button>
              </form>

              {/* Timeline */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#12332A]">Timeline</div>
                <ul className="divide-y divide-[#EFEADD] text-xs">
                  {timeline.map((ev) => (
                    <li key={ev.id} className="py-2 flex justify-between gap-2">
                      <span className="text-[#1B1F1D]">{ev.label}</span>
                      <span className="text-[#5E6A64] shrink-0">{formatShortDate(ev.date)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#EFEADD]">
              <div>
                <div className="text-xs font-semibold text-[#12332A] mb-2">
                  Enquiries ({detailEnquiries.length})
                </div>
                <ul className="space-y-1.5 text-xs">
                  {detailEnquiries.map((e) => (
                    <li key={e.id} className="flex justify-between gap-2">
                      <Link to="/enquiries" className="text-[#12332A] underline truncate">
                        {propMap[e.property_id]?.title || e.sell_location || 'Enquiry'}
                      </Link>
                      <span className="text-[#5E6A64] shrink-0">{e.status}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#12332A] mb-2">
                  Saved lands ({detailSaved.length})
                </div>
                <ul className="space-y-1.5 text-xs">
                  {detailSaved.map((s) => (
                    <li key={s.property_id}>
                      <Link to="/properties" className="text-[#12332A] underline">
                        {propMap[s.property_id]?.title || 'Land listing'}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {detailViews.length > 0 && (
              <div className="pt-2 border-t border-[#EFEADD]">
                <div className="text-xs font-semibold text-[#12332A] mb-2">Lands viewed</div>
                <ul className="divide-y divide-[#EFEADD] text-xs">
                  {detailViews.map((v) => (
                    <li key={v.property_id} className="py-2 flex justify-between gap-2">
                      <span className="font-medium">{v.title}</span>
                      <span className="text-[#5E6A64]">
                        {v.count} view(s) · Last {formatShortDate(v.lastViewed)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminSidebar>
  );
}
