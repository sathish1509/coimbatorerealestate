import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { Badge } from '@/shared/components/ui/Badge';
import { SELLER_PIPELINE_STAGES } from '@/shared/config/constants';
import { buildTelLink } from '@/shared/lib/linkBuilders';
import { getNeedsUpdateReasons } from '@/shared/lib/propertyHelpers';
import { adminCustomerService } from '@/apps/admin/services/adminCustomerService';
import { adminVisitService as visitService } from '@/apps/admin/services/adminVisitService';
import { UpcomingVisitsList } from '@/apps/admin/components/UpcomingVisitsList';

export default function AdminDashboardPage() {
  const { properties, adminEnquiries, settings } = useApp();
  const [custFollowUpDue, setCustFollowUpDue] = useState(0);

  const todayStr = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    let active = true;
    adminCustomerService.listAdminCustomers().then(({ data }) => {
      if (!active) return;
      const due = (data || []).filter(
        (c) => c.next_follow_up_date && c.next_follow_up_date <= todayStr
      ).length;
      setCustFollowUpDue(due);
    });
    return () => {
      active = false;
    };
  }, [todayStr]);

  const totalLands = properties.length;
  const availableLands = properties.filter((p) => p.status === 'available').length;
  const newEnquiries = adminEnquiries.filter((e) => e.status === 'New');
  const upcomingVisits = visitService
    .extractScheduledVisits(adminEnquiries)
    .filter((e) => e.status !== 'Visited' && e.status !== 'Closed');

  const overdueFollowUps = adminEnquiries.filter(
    (e) =>
      e.next_follow_up_date &&
      e.next_follow_up_date < todayStr &&
      !['Closed', 'Listed', 'Rejected'].includes(e.status)
  );

  const listingsNeedingUpdate = properties
    .map((p) => ({ prop: p, reasons: getNeedsUpdateReasons(p) }))
    .filter((item) => item.reasons.length > 0);

  const sellerCount = (stage) =>
    adminEnquiries.filter((e) => e.purpose === 'sell' && e.status === stage).length;

  return (
    <AdminSidebar>
      <Helmet>
        <title>Admin Dashboard — {settings.business_name}</title>
      </Helmet>

      <div className="flex flex-col gap-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif font-medium text-3xl sm:text-4xl tracking-[-0.01em] text-[#1B1F1D]">
            Good morning
          </h1>
          <Link
            to="/properties/new"
            className="hidden md:inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#B08D4A] text-[#12332A] hover:bg-[#9C7B3E] active:scale-[0.98] transition-all duration-150 px-5 py-2.5 text-sm font-semibold shadow-xs"
          >
            + Add property
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4 sm:p-5 transition-colors hover:border-[#D5CCB8]">
            <div className="text-xs font-medium text-[#5E6A64]">Total lands</div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#12332A] mt-1 tabular-nums">{totalLands}</div>
          </div>
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4 sm:p-5 transition-colors hover:border-[#D5CCB8]">
            <div className="text-xs font-medium text-[#5E6A64]">Available</div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#12332A] mt-1 tabular-nums">{availableLands}</div>
          </div>
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4 sm:p-5 transition-colors hover:border-[#D5CCB8]">
            <div className="text-xs font-medium text-[#5E6A64]">New enquiries</div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#12332A] mt-1 tabular-nums">{newEnquiries.length}</div>
          </div>
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-4 sm:p-5 transition-colors hover:border-[#D5CCB8]">
            <div className="text-xs font-medium text-[#5E6A64]">Visits this week</div>
            <div className="text-2xl sm:text-3xl font-semibold text-[#12332A] mt-1 tabular-nums">{upcomingVisits.length}</div>
          </div>
          <Link
            to="/admin/customers?filter=follow_up_due"
            className="group col-span-2 lg:col-span-4 bg-white border border-[#E7E2D6] rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors hover:border-[#12332A]"
          >
            <div className="text-sm font-semibold text-[#1B1F1D]">Customers with follow-up due</div>
            <div className="text-sm font-semibold text-[#12332A] tabular-nums inline-flex items-center gap-1">
              {custFollowUpDue} due <span aria-hidden="true" className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
            </div>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 sm:p-6 flex flex-col gap-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1B1F1D]">Needs action today</h2>

            {newEnquiries.slice(0, 2).map((enq) => (
              <div
                key={enq.id}
                className="flex items-center justify-between gap-3 pt-3 border-t border-[#EFEADD]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    Call {enq.customer_name} · {enq.purpose === 'sell' ? 'Seller' : 'Buyer'}
                  </div>
                  <div className="text-xs text-[#5E6A64]">
                    New enquiry · {enq.sell_location || 'Coimbatore'}
                  </div>
                </div>
                <a
                  href={buildTelLink(enq.phone)}
                  className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#12332A] shrink-0"
                >
                  Call
                </a>
              </div>
            ))}

            {overdueFollowUps.slice(0, 2).map((enq) => (
              <div
                key={`over-${enq.id}`}
                className="flex items-center justify-between gap-3 pt-3 border-t border-[#EFEADD]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    Follow up with {enq.customer_name} · {enq.purpose === 'sell' ? 'Seller' : 'Buyer'}
                  </div>
                  <div className="text-xs text-[#9A3B2E]">
                    Overdue follow-up ({enq.next_follow_up_date})
                  </div>
                </div>
                <a
                  href={buildTelLink(enq.phone)}
                  className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#12332A] shrink-0"
                >
                  Call
                </a>
              </div>
            ))}

            {listingsNeedingUpdate.slice(0, 3).map(({ prop, reasons }) => (
              <div
                key={`stale-${prop.id}`}
                className="flex items-center justify-between gap-3 pt-3 border-t border-[#EFEADD]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">Update · {prop.title}</div>
                  <div className="text-xs text-[#9A3B2E]">{reasons.join(' · ')}</div>
                </div>
                <Link
                  to={`/admin/properties/${prop.id}/edit`}
                  className="hidden md:inline-flex min-h-[44px] items-center text-sm font-semibold text-[#12332A] shrink-0"
                >
                  Edit
                </Link>
              </div>
            ))}

            {newEnquiries.length === 0 &&
              overdueFollowUps.length === 0 &&
              listingsNeedingUpdate.length === 0 && (
                <p className="text-sm text-[#5E6A64] pt-2 border-t border-[#EFEADD]">
                  All caught up for today.
                </p>
              )}
          </div>

          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 sm:p-6 flex flex-col gap-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1B1F1D]">Upcoming site visits</h2>
            <UpcomingVisitsList visits={upcomingVisits} properties={properties} />
          </div>
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 sm:p-6">
          <h2 className="font-serif text-2xl font-semibold text-[#1B1F1D] mb-3.5">Seller pipeline</h2>
          <div className="flex flex-wrap gap-2">
            {SELLER_PIPELINE_STAGES.map((stage) => {
              const cnt = sellerCount(stage);
              return (
                <Link
                  key={stage}
                  to="/admin/enquiries"
                  className={`px-3.5 py-2 rounded-full text-xs sm:text-sm ${
                    cnt > 0 ? 'bg-[#12332A] text-[#FAF8F3]' : 'bg-[#F2EEE3] text-[#1B1F1D]'
                  }`}
                >
                  {stage}
                  {cnt > 0 ? ` · ${cnt}` : ''}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1B1F1D]">Latest enquiries</h2>
            <Link to="/admin/enquiries" className="text-sm font-semibold text-[#12332A]">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-[#EFEADD]">
            {adminEnquiries.slice(0, 4).map((enq) => (
              <div key={enq.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-sm mr-2">{enq.customer_name}</span>
                  <Badge status={enq.purpose} />
                  <div className="text-xs text-[#5E6A64] mt-0.5">
                    {enq.sell_location || enq.message || 'Property enquiry'}
                  </div>
                </div>
                <Badge status={enq.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminSidebar>
  );
}

