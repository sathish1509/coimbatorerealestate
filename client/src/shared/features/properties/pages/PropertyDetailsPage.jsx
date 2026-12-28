import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { MapPin, ArrowLeft, Play, ShieldCheck } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';
import { MobileBar } from '@/shared/components/layout/MobileBar';
import { Badge } from '@/shared/components/ui/Badge';
import { ENQUIRY_TYPES, REQUIRE_LOGIN_TO_VIEW_LAND } from '@/shared/config/constants';
import { useAuth } from '@/shared/hooks/useAuth';
import { formatINR, unitLabel } from '@/shared/lib/formatters';
import { buildTelLink, buildWhatsAppLink, extractYouTubeId } from '@/shared/lib/linkBuilders';
import { approvalLabel, facingLabel, utilityLabel } from '@/shared/lib/propertyHelpers';
import { pushRecentlyViewed } from '@/shared/lib/recentlyViewed';
import { propertyService } from '@/shared/services/propertyService';
import { propertyViewService } from '@/shared/services/propertyViewService';
import { EnquiryForm } from '@/shared/features/enquiries';
import { LandLoginGateModal } from '@/shared/features/properties/components/LandLoginGateModal';
import { PropertyCard } from '@/shared/features/properties/components/PropertyCard';
import { PropertyGallery } from '@/shared/features/properties/components/PropertyGallery';

export default function PropertyDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role, loading: authLoading } = useAuth();
  const {
    properties,
    propertiesLoading,
    settings,
    userEnquiries,
    requestExactLocation,
    requestViewLand,
  } = useApp();

  const cardProperty = properties.find((p) => p.slug === slug && p.is_published);
  const [fullProperty, setFullProperty] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const recordedRef = useRef(null);

  const isGatedGuest = REQUIRE_LOGIN_TO_VIEW_LAND && !authLoading && !user;

  useEffect(() => {
    let active = true;
    if (!REQUIRE_LOGIN_TO_VIEW_LAND || authLoading || !user || !slug) {
      setFullProperty(null);
      return undefined;
    }
    setDetailLoading(true);
    propertyService.getBySlug(slug).then(({ data }) => {
      if (active) {
        setFullProperty(data || null);
        setDetailLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [slug, user, authLoading]);

  const property =
    REQUIRE_LOGIN_TO_VIEW_LAND && user ? fullProperty || cardProperty : cardProperty;
  const related = properties
    .filter((p) => p.is_published && p.slug !== slug)
    .slice(0, 3);

  const [showVideo, setShowVideo] = useState(false);
  const [requestingLoc, setRequestingLoc] = useState(false);
  const [locRequestedMsg, setLocRequestedMsg] = useState(false);

  useEffect(() => {
    setShowVideo(false);
    setLocRequestedMsg(false);
    if (property?.id && !isGatedGuest) {
      pushRecentlyViewed(property.id);
    }
  }, [property?.id, isGatedGuest]);

  useEffect(() => {
    if (!user?.id || !property?.id || !property?.is_published) return;
    if (recordedRef.current === property.id) return;
    recordedRef.current = property.id;
    const params = new URLSearchParams(location.search);
    const viewSource =
      location.state?.viewSource ||
      params.get('source') ||
      null;
    propertyViewService.recordView(property.id, viewSource, user.id, role);
  }, [user?.id, role, property?.id, property?.is_published, location.search, location.state]);

  if (propertiesLoading || authLoading || (REQUIRE_LOGIN_TO_VIEW_LAND && user && detailLoading && !fullProperty)) {
    return (
      <PageShell>
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 text-[#5E6A64]">
          Loading land details...
        </div>
      </PageShell>
    );
  }

  if (!property) {
    return (
      <PageShell>
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 text-center">
          <h1 className="font-serif text-3xl text-[#1B1F1D] mb-3">Property not found</h1>
          <Link to="/lands" className="text-[#12332A] font-semibold underline">
            Back to all lands
          </Link>
        </div>
      </PageShell>
    );
  }

  const total = Number(property.total_price || property.land_area * property.price_per_unit);
  const waMessage = `Hi ${settings.business_name}, I am interested in "${property.title}" (${property.land_area} ${unitLabel(property.area_unit, property.land_area)}, ${formatINR(total)}) at ${property.location}.`;

  if (isGatedGuest) {
    const cover = property.property_images?.[0]?.image_url || property.property_images?.[0]?.thumb_url;
    const returnTo = location.pathname + location.search;

    return (
      <PageShell>
        <Helmet>
          <title>{property.title} | {settings.business_name}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>

        <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 pb-20">
          <Link
            to="/lands"
            className="inline-flex items-center gap-1.5 text-sm text-[#5E6A64] hover:text-[#12332A] min-h-[44px] mb-4"
          >
            <ArrowLeft className="w-4 h-4" /> Back to all lands
          </Link>

          <div className="bg-white border border-[#E7E2D6] rounded-2xl overflow-hidden">
            <div className="aspect-[16/10] w-full bg-gradient-to-br from-[#7E9A86] to-[#2F5443]">
              {cover && (
                <img
                  src={cover}
                  alt={property.title}
                  className="w-full h-full object-cover block"
                />
              )}
            </div>
            <div className="p-6">
              <div className="text-xs text-[#5E6A64]">{property.location}</div>
              <h1 className="font-serif text-3xl font-medium text-[#1B1F1D] mt-1">
                {property.title}
              </h1>
            </div>
          </div>
        </div>

        <LandLoginGateModal
          property={property}
          phone={settings.phone}
          whatsapp={settings.whatsapp}
          waMessage={waMessage}
          onContinue={() => {
            requestViewLand(property.id, returnTo);
            navigate(`/login?next=${encodeURIComponent(returnTo)}`);
          }}
          onClose={() => navigate('/lands')}
        />
      </PageShell>
    );
  }

  const images = (property.property_images || [])
    .slice()
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  const mediaList =
    images.length > 0
      ? images.map((i) => i.image_url)
      : ['linear-gradient(135deg,#7E9A86,#2F5443)'];
  const mainMedia = mediaList[0];
  const isImg = mainMedia?.startsWith('data:') || mainMedia?.startsWith('http');

  const ytId = extractYouTubeId(property.video_url);

  const alreadyRequested = userEnquiries.some(
    (e) => e.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST && e.property_id === property.id
  );

  const handleRequestLocation = async () => {
    if (alreadyRequested || requestingLoc) return;
    const returnTo = location.pathname + location.search;
    setRequestingLoc(true);
    const res = await requestExactLocation(property, returnTo);
    setRequestingLoc(false);
    if (res === 'deferred') {
      navigate(`/login?next=${encodeURIComponent(returnTo)}`);
      return;
    }
    if (res === 'sent') {
      setLocRequestedMsg(true);
    }
  };

  const verifiedBadges = [
    property.documents_verified ? 'Documents verified' : null,
    property.patta_available ? 'Patta available' : null,
    property.ec_checked ? 'EC checked' : null,
    property.rera_number ? `RERA no. ${property.rera_number}` : null,
  ].filter(Boolean);

  const facts = [
    {
      label: 'Area',
      value: `${property.land_area} ${unitLabel(property.area_unit, property.land_area)}`,
    },
    { label: 'Type', value: property.property_type },
    property.facing && property.facing !== 'unknown'
      ? { label: 'Facing', value: facingLabel(property.facing) }
      : null,
    property.road_access
      ? {
          label: 'Road access',
          value: property.road_width_ft ? `Yes · ${property.road_width_ft} ft` : 'Yes',
        }
      : null,
    property.is_corner_plot ? { label: 'Corner plot', value: 'Yes' } : null,
    property.plot_dimensions ? { label: 'Dimensions', value: property.plot_dimensions } : null,
    property.approval_type && property.approval_type !== 'not_sure'
      ? { label: 'Approval', value: approvalLabel(property.approval_type) }
      : null,
    property.water_status && property.water_status !== 'not_checked'
      ? { label: 'Water', value: utilityLabel(property.water_status) }
      : null,
    property.electricity_status && property.electricity_status !== 'not_checked'
      ? { label: 'Electricity', value: utilityLabel(property.electricity_status) }
      : null,
    property.price_negotiable ? { label: 'Price', value: 'Negotiable' } : null,
    property.extra_costs_note
      ? { label: 'Extra costs', value: property.extra_costs_note }
      : null,
  ].filter(Boolean);

  return (
    <PageShell>
      <Helmet>
        <title>{property.title} — {settings.business_name}</title>
        <meta
          name="description"
          content={`${property.title} in ${property.location} · ${property.land_area} ${unitLabel(property.area_unit, property.land_area)} · ${formatINR(total)}`}
        />
        <meta property="og:title" content={`${property.title} — ${settings.business_name}`} />
        <meta property="og:description" content={property.description} />
        {isImg && <meta property="og:image" content={mainMedia} />}
      </Helmet>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 pb-28 lg:pb-20">
        <Link
          to="/lands"
          className="inline-flex items-center gap-1.5 text-sm text-[#5E6A64] hover:text-[#12332A] min-h-[44px] mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> Back to all lands
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-9">
          <PropertyGallery property={property} mediaList={mediaList} />

          <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 sm:p-7 self-start shadow-[0_8px_24px_-12px_rgba(18,51,42,0.08)]">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-[#5E6A64]">
                {property.location}
                {property.landmark ? ` · ${property.landmark}` : ''}
              </div>
              <Badge status={property.status} />
            </div>
            <h1 className="font-serif font-medium text-[clamp(28px,4vw,36px)] leading-tight tracking-[-0.01em] text-[#1B1F1D] mt-1">
              {property.title}
            </h1>

            {verifiedBadges.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {verifiedBadges.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#DCE8DF] text-[#12332A]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {label}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-3 my-5 pb-5 border-b border-[#EFEADD]">
              <div>
                <div className="text-xs text-[#5E6A64]">
                  Price per {unitLabel(property.area_unit, 1)}
                </div>
                <div className="text-3xl font-semibold text-[#12332A] tabular-nums">
                  {formatINR(property.price_per_unit)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#5E6A64]">Total</div>
                <div className="text-lg font-semibold text-[#1B1F1D] tabular-nums">{formatINR(total)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
              {facts.map((fact) => (
                <div key={fact.label} className="bg-[#F2EEE3]/85 border border-[#E7E2D6]/60 rounded-xl p-3.5">
                  <div className="text-xs text-[#5E6A64]">{fact.label}</div>
                  <div className="text-sm sm:text-[15px] font-semibold break-words tabular-nums">
                    {fact.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <a
                href={buildTelLink(settings.phone)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full border border-[#12332A] text-[#12332A] hover:bg-[#12332A]/5 transition-colors text-sm font-semibold py-3 px-4"
              >
                Call
              </a>
              <a
                href={buildWhatsAppLink(settings.whatsapp, waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#B08D4A] text-[#12332A] text-sm font-semibold py-3 px-4"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-9 mt-10">
          <div className="flex flex-col gap-4 min-w-0">
            <h2 className="font-serif text-[28px] font-semibold text-[#1B1F1D]">About this land</h2>
            <p className="text-base text-[#5E6A64] leading-relaxed">{property.description}</p>

            {Array.isArray(property.nearby_facilities) && property.nearby_facilities.length > 0 && (
              <div>
                <div className="text-xs text-[#5E6A64] mb-2">Nearby facilities</div>
                <div className="flex flex-wrap gap-2">
                  {property.nearby_facilities.map((fac) => (
                    <span
                      key={fac}
                      className="px-3 py-1 rounded-full bg-[#F2EEE3] text-xs font-medium text-[#1B1F1D]"
                    >
                      {fac}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {ytId && (
              <div className="rounded-2xl overflow-hidden border border-[#E7E2D6] bg-black aspect-video">
                {showVideo ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                    title={`${property.title} video`}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowVideo(true)}
                    className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#12332A] text-[#FAF8F3] cursor-pointer"
                  >
                    <Play className="w-10 h-10 text-[#B08D4A]" />
                    <span className="text-sm font-medium">Watch site video</span>
                  </button>
                )}
              </div>
            )}

            {/* Private Location Panel (no coordinates or map links exposed to public) */}
            <div className="bg-white border border-[#E7E2D6] rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#F2EEE3] text-[#12332A] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1B1F1D]">{property.location}</div>
                  {property.landmark && (
                    <div className="text-xs text-[#5E6A64] mt-0.5">{property.landmark}</div>
                  )}
                </div>
              </div>

              {locRequestedMsg && (
                <div className="bg-[#DCE8DF] text-[#12332A] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium">
                  Thanks, I will share the exact location when we arrange a visit.
                </div>
              )}

              <button
                type="button"
                disabled={alreadyRequested || requestingLoc}
                onClick={handleRequestLocation}
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-full border border-[#12332A] text-[#12332A] text-sm font-semibold py-3 px-6 disabled:opacity-60 disabled:cursor-default cursor-pointer"
              >
                {alreadyRequested
                  ? 'Request sent'
                  : requestingLoc
                    ? 'Sending request...'
                    : 'Request exact location'}
              </button>
            </div>
          </div>

          <EnquiryForm
            property={property}
            defaultPurpose="buy"
            showPurposeToggle={false}
            title="Enquire about this land"
          />
        </div>

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif text-[28px] font-semibold text-[#1B1F1D] mb-6">
              More verified lands
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {related.map((item) => (
                <PropertyCard key={item.id} property={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      <MobileBar
        phone={settings.phone}
        whatsapp={settings.whatsapp}
        whatsappMessage={waMessage}
      />
    </PageShell>
  );
}
