import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Download } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { downloadCsv } from '@/apps/admin/lib/csvExport';
import { formatShortDate } from '@/shared/lib/formatters';
import { buildTelLink } from '@/shared/lib/linkBuilders';
import { adminViewService as propertyViewService } from '@/apps/admin/services/adminViewService';

export default function AdminViewsPage() {
  const { properties, adminEnquiries, settings } = useApp();
  const [views, setViews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    propertyViewService.listAdminReport().then(({ data }) => {
      if (active) {
        setViews(data || []);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredViews = useMemo(() => {
    return views.filter((v) => {
      const day = String(v.viewed_at || '').slice(0, 10);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [views, fromDate, toDate]);

  const propMap = useMemo(
    () => Object.fromEntries(properties.map((p) => [p.id, p])),
    [properties]
  );

  // 1. Ranked lands + daily trend
  const rankedLands = useMemo(() => {
    const map = new Map();
    for (const v of filteredViews) {
      if (!map.has(v.property_id)) {
        map.set(v.property_id, {
          property_id: v.property_id,
          title: propMap[v.property_id]?.title || 'Land listing',
          location: propMap[v.property_id]?.location || '',
          totalViews: 0,
          viewers: new Set(),
        });
      }
      const entry = map.get(v.property_id);
      entry.totalViews += 1;
      entry.viewers.add(v.user_id);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        uniqueViewers: item.viewers.size,
      }))
      .sort((a, b) => b.uniqueViewers - a.uniqueViewers || b.totalViews - a.totalViews);
  }, [filteredViews, propMap]);

  const dailyTrend = useMemo(() => {
    const counts = new Map();
    for (const v of filteredViews) {
      const day = String(v.viewed_at || '').slice(0, 10);
      if (day) counts.set(day, (counts.get(day) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 14);
  }, [filteredViews]);

  const activePropId = selectedPropertyId || rankedLands[0]?.property_id || '';

  // 2. Per-land viewers
  const perLandViewers = useMemo(() => {
    if (!activePropId) return [];
    const map = new Map();
    for (const v of filteredViews) {
      if (v.property_id !== activePropId) continue;
      if (!map.has(v.user_id)) {
        const enquired = adminEnquiries.some(
          (e) => e.user_id === v.user_id && e.property_id === activePropId
        );
        map.set(v.user_id, {
          user_id: v.user_id,
          name: v.viewer_name || 'Customer',
          phone: v.viewer_phone || '',
          firstViewed: v.viewed_at,
          lastViewed: v.viewed_at,
          viewCount: 0,
          enquired,
          saved: Boolean(v.is_saved),
        });
      }
      const row = map.get(v.user_id);
      row.viewCount += 1;
      if (v.viewed_at < row.firstViewed) row.firstViewed = v.viewed_at;
      if (v.viewed_at > row.lastViewed) row.lastViewed = v.viewed_at;
      if (v.is_saved) row.saved = true;
    }
    return Array.from(map.values()).sort((a, b) => b.lastViewed.localeCompare(a.lastViewed));
  }, [filteredViews, activePropId, adminEnquiries]);

  // 3. Per-customer detail & 4. Viewed but no enquiry
  const customerSummaries = useMemo(() => {
    const map = new Map();
    for (const v of filteredViews) {
      if (!map.has(v.user_id)) {
        map.set(v.user_id, {
          user_id: v.user_id,
          name: v.viewer_name || 'Customer',
          phone: v.viewer_phone || '',
          lands: new Map(),
          totalViews: 0,
        });
      }
      const cust = map.get(v.user_id);
      cust.totalViews += 1;
      if (!cust.lands.has(v.property_id)) {
        cust.lands.set(v.property_id, {
          property_id: v.property_id,
          title: propMap[v.property_id]?.title || 'Land listing',
          location: propMap[v.property_id]?.location || '',
          count: 0,
          lastViewed: v.viewed_at,
        });
      }
      const land = cust.lands.get(v.property_id);
      land.count += 1;
      if (v.viewed_at > land.lastViewed) land.lastViewed = v.viewed_at;
    }
    return Array.from(map.values()).map((c) => ({
      ...c,
      landsList: Array.from(c.lands.values()).sort((a, b) => b.lastViewed.localeCompare(a.lastViewed)),
      hasAnyEnquiry: adminEnquiries.some((e) => e.user_id === c.user_id),
    }));
  }, [filteredViews, propMap, adminEnquiries]);

  const activeUserId = selectedUserId || customerSummaries[0]?.user_id || '';
  const activeCustomer = customerSummaries.find((c) => c.user_id === activeUserId) || null;

  const viewedNoEnquiry = useMemo(() => {
    return customerSummaries.filter((c) => {
      if (c.hasAnyEnquiry) return false;
      const repeatedSameLand = c.landsList.some((l) => l.count >= 2);
      const manyLands = c.landsList.length >= 3;
      return repeatedSameLand || manyLands;
    });
  }, [customerSummaries]);

  const handleExportCsv = () => {
    downloadCsv(
      'land-views-report.csv',
      ['Land', 'Location', 'Unique Viewers', 'Total Views'],
      rankedLands.map((r) => [r.title, r.location, r.uniqueViewers, r.totalViews])
    );
  };

  return (
    <AdminSidebar>
      <Helmet>
        <title>Land Views | {settings.business_name}</title>
      </Helmet>

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif font-medium text-3xl sm:text-4xl text-[#1B1F1D]">Land views</h1>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rankedLands.length === 0}
            className="hidden md:inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#12332A] text-[#12332A] px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>

        {/* Phone: read-only summary */}
        <div className="md:hidden space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4">
              <div className="text-xs text-[#5E6A64]">Total views</div>
              <div className="text-2xl font-semibold text-[#12332A] mt-1">{filteredViews.length}</div>
            </div>
            <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4">
              <div className="text-xs text-[#5E6A64]">Follow-up leads</div>
              <div className="text-2xl font-semibold text-[#12332A] mt-1">
                {viewedNoEnquiry.length}
              </div>
            </div>
          </div>
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4 space-y-2">
            <div className="text-sm font-semibold text-[#1B1F1D]">Top viewed lands</div>
            {rankedLands.slice(0, 5).map((r) => (
              <div key={r.property_id} className="flex justify-between text-xs pt-2 border-t border-[#EFEADD]">
                <span className="font-medium truncate pr-2">{r.title}</span>
                <span className="text-[#5E6A64] shrink-0">
                  {r.uniqueViewers} viewers · {r.totalViews} views
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Laptop: full report */}
        <div className="hidden md:flex flex-col gap-6">
          <div className="flex flex-wrap items-end gap-3 bg-white border border-[#E7E2D6] rounded-2xl p-4">
            <label className="text-xs text-[#5E6A64]">
              From
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1 block px-3 py-2 rounded-xl border border-[#D8D2C3] bg-white text-sm"
              />
            </label>
            <label className="text-xs text-[#5E6A64]">
              To
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1 block px-3 py-2 rounded-xl border border-[#D8D2C3] bg-white text-sm"
              />
            </label>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="min-h-[40px] px-4 text-xs font-semibold text-[#12332A] underline cursor-pointer"
              >
                Clear dates
              </button>
            )}
          </div>

          {loading ? (
            <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 text-sm text-[#5E6A64]">
              Loading view report...
            </div>
          ) : (
            <>
              {/* 1. Lands ranked + daily trend */}
              <div className="grid grid-cols-3 gap-6">
                <div className="col-span-2 bg-white border border-[#E7E2D6] rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-[#EFEADD] font-serif text-xl font-semibold">
                    1. Lands by unique viewers & total views
                  </div>
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="text-left text-xs text-[#5E6A64] border-b border-[#EFEADD]">
                        <th className="p-3.5">Land</th>
                        <th className="p-3.5">Unique viewers</th>
                        <th className="p-3.5">Total views</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankedLands.map((r) => (
                        <tr
                          key={r.property_id}
                          onClick={() => setSelectedPropertyId(r.property_id)}
                          className={`border-t border-[#EFEADD] cursor-pointer ${
                            r.property_id === activePropId ? 'bg-[#FAF8F3]' : 'hover:bg-[#FAF8F3]/60'
                          }`}
                        >
                          <td className="p-3.5">
                            <div className="font-semibold">{r.title}</div>
                            <div className="text-xs text-[#5E6A64]">{r.location}</div>
                          </td>
                          <td className="p-3.5 font-semibold text-[#12332A]">{r.uniqueViewers}</td>
                          <td className="p-3.5">{r.totalViews}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4">
                  <div className="font-serif text-xl font-semibold mb-3">Views by day</div>
                  {dailyTrend.length === 0 ? (
                    <p className="text-xs text-[#5E6A64]">No views in range.</p>
                  ) : (
                    <ul className="divide-y divide-[#EFEADD] text-xs">
                      {dailyTrend.map(([day, count]) => (
                        <li key={day} className="py-2 flex justify-between">
                          <span className="text-[#5E6A64]">{formatShortDate(day)}</span>
                          <strong className="text-[#12332A]">{count}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* 2. Per-land detail */}
              <div className="bg-white border border-[#E7E2D6] rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-[#EFEADD] flex items-center justify-between gap-3">
                  <span className="font-serif text-xl font-semibold">
                    2. Viewers for: {propMap[activePropId]?.title || 'Select a land'}
                  </span>
                </div>
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="text-left text-xs text-[#5E6A64] border-b border-[#EFEADD]">
                      <th className="p-3.5">Customer</th>
                      <th className="p-3.5">Phone</th>
                      <th className="p-3.5">First viewed</th>
                      <th className="p-3.5">Last viewed</th>
                      <th className="p-3.5">Views</th>
                      <th className="p-3.5">Enquired</th>
                      <th className="p-3.5">Saved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perLandViewers.map((v) => (
                      <tr key={v.user_id} className="border-t border-[#EFEADD]">
                        <td className="p-3.5 font-semibold">{v.name}</td>
                        <td className="p-3.5">
                          {v.phone ? (
                            <a href={buildTelLink(v.phone)} className="text-[#12332A] font-semibold underline">
                              {v.phone}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-3.5 text-xs">{formatShortDate(v.firstViewed)}</td>
                        <td className="p-3.5 text-xs">{formatShortDate(v.lastViewed)}</td>
                        <td className="p-3.5">{v.viewCount}</td>
                        <td className="p-3.5">{v.enquired ? 'Yes' : 'No'}</td>
                        <td className="p-3.5">{v.saved ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 3. Per-customer detail & 4. Viewed but no enquiry */}
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-semibold">3. Per-customer history</h2>
                    <select
                      aria-label="Select customer"
                      value={activeUserId}
                      onChange={(e) => setSelectedUserId(e.target.value)}
                      className="px-3 py-1.5 rounded-full border border-[#D8D2C3] bg-white text-xs"
                    >
                      {customerSummaries.map((c) => (
                        <option key={c.user_id} value={c.user_id}>
                          {c.name} ({c.phone || 'no phone'})
                        </option>
                      ))}
                    </select>
                  </div>
                  {activeCustomer ? (
                    <ul className="divide-y divide-[#EFEADD] text-xs">
                      {activeCustomer.landsList.map((l) => (
                        <li key={l.property_id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm">{l.title}</div>
                            <div className="text-[#5E6A64]">{l.location}</div>
                          </div>
                          <div className="text-right text-[#5E6A64]">
                            <div>{l.count} views</div>
                            <div>{formatShortDate(l.lastViewed)}</div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#5E6A64]">No customer views yet.</p>
                  )}
                </div>

                <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 space-y-3">
                  <h2 className="font-serif text-xl font-semibold">
                    4. Viewed but no enquiry ({viewedNoEnquiry.length})
                  </h2>
                  {viewedNoEnquiry.length === 0 ? (
                    <p className="text-xs text-[#5E6A64]">
                      No repeat viewers without enquiries right now.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#EFEADD] text-xs">
                      {viewedNoEnquiry.map((c) => (
                        <li key={c.user_id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="font-semibold text-sm">
                              {c.name}{' '}
                              {c.phone && (
                                <a href={buildTelLink(c.phone)} className="text-[#12332A] underline ml-1">
                                  {c.phone}
                                </a>
                              )}
                            </div>
                            <div className="text-[#5E6A64]">
                              {c.landsList.length} land(s) · {c.totalViews} total views
                            </div>
                          </div>
                          <Link
                            to="/admin/enquiries"
                            className="min-h-[36px] inline-flex items-center rounded-full bg-[#B08D4A] text-[#12332A] px-3.5 py-1.5 font-semibold shrink-0"
                          >
                            Open enquiries
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AdminSidebar>
  );
}

