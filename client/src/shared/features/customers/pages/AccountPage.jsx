import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Phone, MessageCircle } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatINR, unitLabel } from '@/shared/lib/formatters';
import { buildTelLink, buildWhatsAppLink } from '@/shared/lib/linkBuilders';
import { statusLabel } from '@/shared/lib/propertyHelpers';
import { MyEnquiriesList } from '@/shared/features/enquiries';
import { ProfileForm } from '@/shared/features/customers/components/ProfileForm';

export default function AccountPage({ defaultTab = 'enquiries' }) {
  const {
    customerProfile,
    properties,
    savedIds,
    savedLoading,
    toggleSaveProperty,
    settings,
  } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState(defaultTab);

  useEffect(() => setTab(defaultTab), [defaultTab]);

  const tabCls = (active) =>
    `min-h-[44px] px-4 sm:px-5 py-2.5 rounded-full text-sm cursor-pointer transition-colors ${
      active
        ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
        : 'bg-[#F2EEE3] text-[#5E6A64] hover:text-[#12332A]'
    }`;

  return (
    <PageShell>
      <Helmet>
        <title>My Account | {settings.business_name}</title>
      </Helmet>

      <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 pt-8 pb-20">
        <div className="flex flex-col gap-6">
          <h1 className="font-serif font-medium text-[clamp(30px,5vw,42px)] leading-tight text-[#1B1F1D]">
            Hi, {customerProfile?.name || 'there'}
          </h1>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={tabCls(tab === 'enquiries')}
              onClick={() => {
                setTab('enquiries');
                navigate('/account');
              }}
            >
              My enquiries
            </button>
            <button
              type="button"
              className={tabCls(tab === 'saved')}
              onClick={() => {
                setTab('saved');
                navigate('/account/saved');
              }}
            >
              Saved lands ({savedIds.length})
            </button>
            <button
              type="button"
              className={tabCls(tab === 'profile')}
              onClick={() => {
                setTab('profile');
                navigate('/account/profile');
              }}
            >
              Profile
            </button>
          </div>

          {tab === 'enquiries' && <MyEnquiriesList />}

          {tab === 'saved' && (
            <div>
              {savedLoading ? (
                <div className="text-sm text-[#5E6A64]">Loading saved lands...</div>
              ) : savedIds.length === 0 ? (
                <EmptyState
                  title="No saved lands yet"
                  description="Tap the heart icon on any listing to save it here."
                  action={
                    <Link
                      to="/lands"
                      className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] px-7 py-3 text-sm font-semibold"
                    >
                      Browse lands
                    </Link>
                  }
                />
              ) : (
                <div className="flex flex-col gap-4">
                  {savedIds.map((id) => {
                    const prop = properties.find((p) => p.id === id && p.is_published);
                    if (!prop) {
                      return (
                        <div
                          key={id}
                          className="bg-white border border-[#E7E2D6] rounded-2xl p-5 flex items-center justify-between gap-3"
                        >
                          <div className="text-sm font-medium text-[#5E6A64]">
                            No longer available
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSaveProperty(id, '/account/saved')}
                            className="min-h-[44px] px-4 rounded-full border border-[#D8D2C3] text-xs font-semibold text-[#1B1F1D] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      );
                    }

                    const cover =
                      prop.property_images?.[0]?.thumb_url || prop.property_images?.[0]?.image_url;
                    const total = Number(prop.total_price || prop.land_area * prop.price_per_unit);

                    return (
                      <div
                        key={prop.id}
                        className="bg-white border border-[#E7E2D6] rounded-2xl overflow-hidden flex flex-col sm:flex-row"
                      >
                        <Link
                          to={`/lands/${prop.slug}`}
                          state={{ viewSource: 'saved' }}
                          className="sm:w-44 aspect-[4/3] sm:aspect-auto bg-gradient-to-br from-[#7E9A86] to-[#2F5443] shrink-0 block"
                        >
                          {cover && (
                            <img
                              src={cover}
                              alt={prop.title}
                              loading="lazy"
                              className="w-full h-full object-cover block"
                            />
                          )}
                        </Link>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3 min-w-0">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs text-[#5E6A64] truncate">{prop.location}</div>
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                                  prop.status === 'sold'
                                    ? 'bg-[#B08D4A] text-[#12332A]'
                                    : 'bg-[#F2EEE3] text-[#12332A]'
                                }`}
                              >
                                {statusLabel(prop.status)}
                              </span>
                            </div>
                            <Link
                              to={`/lands/${prop.slug}`}
                              state={{ viewSource: 'saved' }}
                              className="font-serif text-xl font-semibold text-[#1B1F1D] mt-0.5 block break-words"
                            >
                              {prop.title}
                            </Link>
                            <div className="text-sm font-semibold text-[#12332A] mt-1">
                              {formatINR(prop.price_per_unit)} / {unitLabel(prop.area_unit, 1)}
                            </div>
                            <div className="text-xs text-[#5E6A64]">Total {formatINR(total)}</div>
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => toggleSaveProperty(prop.id, '/account/saved')}
                              className="min-h-[44px] px-4 rounded-full border border-[#D8D2C3] text-xs font-semibold text-[#5E6A64] hover:text-[#9A3B2E] cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && <ProfileForm />}

          <div className="mt-4 pt-6 border-t border-[#E7E2D6] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5E6A64]">
            <span>Need help?</span>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={buildTelLink(settings.phone)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-[#12332A] font-semibold"
              >
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
              <a
                href={buildWhatsAppLink(settings.whatsapp, 'Hi, I need help with my account.')}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 text-[#12332A] font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
              <Link to="/privacy" className="min-h-[44px] inline-flex items-center underline">
                Privacy policy
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
