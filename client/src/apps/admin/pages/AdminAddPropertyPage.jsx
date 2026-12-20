import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import {
  APPROVAL_TYPES,
  AREA_UNITS,
  FACING_OPTIONS,
  MAX_PHOTOS_PER_PROPERTY,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  UTILITY_STATUSES,
} from '@/shared/config/constants';
import { formatINR, formatShortDate, slugify, unitLabel } from '@/shared/lib/formatters';
import { buildMapsDirectionsUrl, parseGoogleMapsCoords } from '@/shared/lib/linkBuilders';
import { isValidPincode, isValidYouTubeUrl } from '@/shared/lib/validators';
import { adminEnquiryService as enquiryService } from '@/apps/admin/services/adminEnquiryService';
import { adminPropertyService as propertyService } from '@/apps/admin/services/adminPropertyService';
import { PropertyFormSection } from '@/apps/admin/components/PropertyFormSection';

const INPUT_CLS =
  'mt-1 block w-full px-3.5 py-2.5 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D]';

function normalizeStatus(val) {
  if (!val) return 'draft';
  const low = String(val).toLowerCase();
  if (['draft', 'available', 'under_negotiation', 'sold'].includes(low)) return low;
  return 'draft';
}

export default function AdminAddPropertyPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromEnquiryId = searchParams.get('fromEnquiry');
  const navigate = useNavigate();
  const {
    properties,
    adminEnquiries,
    refreshProperties,
    refreshAdminEnquiries,
    showToast,
    settings,
    beginUpload,
    endUpload,
  } = useApp();

  const existing = id ? properties.find((p) => p.id === id) : null;
  const sourceEnquiry = fromEnquiryId
    ? adminEnquiries.find((e) => e.id === fromEnquiryId)
    : null;

  const existingPrivLoc = existing?.property_private_location || {};
  const existingPrivDet = existing?.property_private_details || {};

  // Section 1: Basics
  const [title, setTitle] = useState(existing?.title || '');
  const [slug, setSlug] = useState(existing?.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [location, setLocation] = useState(existing?.location || sourceEnquiry?.sell_location || '');
  const [landmark, setLandmark] = useState(existing?.landmark || '');
  const [district, setDistrict] = useState(existing?.district || 'Coimbatore');
  const [pincode, setPincode] = useState(existing?.pincode || '');
  const [propertyType, setPropertyType] = useState(existing?.property_type || 'Residential');

  // Section 2: Price
  const [landArea, setLandArea] = useState(existing ? String(existing.land_area) : '');
  const [areaUnit, setAreaUnit] = useState(existing?.area_unit || 'cent');
  const [pricePerUnit, setPricePerUnit] = useState(existing ? String(existing.price_per_unit) : '');
  const [priceNegotiable, setPriceNegotiable] = useState(Boolean(existing?.price_negotiable));
  const [extraCostsNote, setExtraCostsNote] = useState(existing?.extra_costs_note || '');

  // Section 3: Land details
  const [facing, setFacing] = useState(existing?.facing || 'unknown');
  const [roadAccess, setRoadAccess] = useState(
    existing ? Boolean(existing.road_access) : true
  );
  const [roadWidthFt, setRoadWidthFt] = useState(
    existing?.road_width_ft != null ? String(existing.road_width_ft) : ''
  );
  const [isCornerPlot, setIsCornerPlot] = useState(Boolean(existing?.is_corner_plot));
  const [plotDimensions, setPlotDimensions] = useState(existing?.plot_dimensions || '');
  const [approvalType, setApprovalType] = useState(existing?.approval_type || 'not_sure');
  const [waterStatus, setWaterStatus] = useState(existing?.water_status || 'not_checked');
  const [electricityStatus, setElectricityStatus] = useState(
    existing?.electricity_status || 'not_checked'
  );
  const [nearbyFacilities, setNearbyFacilities] = useState(
    Array.isArray(existing?.nearby_facilities) ? existing.nearby_facilities : []
  );
  const [facilityInput, setFacilityInput] = useState('');
  const [description, setDescription] = useState(
    existing?.description || sourceEnquiry?.message || ''
  );
  const [videoUrl, setVideoUrl] = useState(existing?.video_url || '');

  // Section 4: Legal & verification
  const [documentsVerified, setDocumentsVerified] = useState(
    Boolean(existing?.documents_verified)
  );
  const [documentsVerifiedOn, setDocumentsVerifiedOn] = useState(
    existing?.documents_verified_on || ''
  );
  const [pattaAvailable, setPattaAvailable] = useState(Boolean(existing?.patta_available));
  const [ecChecked, setEcChecked] = useState(Boolean(existing?.ec_checked));
  const [reraNumber, setReraNumber] = useState(existing?.rera_number || '');

  // Section 5: Photos
  const [images, setImages] = useState(
    (existing?.property_images || [])
      .slice()
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
  );
  const [dragIdx, setDragIdx] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Section 6: Private (admin only)
  const [mapsLink, setMapsLink] = useState(existingPrivLoc.map_link || '');
  const [latitude, setLatitude] = useState(existingPrivLoc.latitude || '');
  const [longitude, setLongitude] = useState(existingPrivLoc.longitude || '');
  const [ownerName, setOwnerName] = useState(existingPrivDet.owner_name || '');
  const [ownerPhone, setOwnerPhone] = useState(existingPrivDet.owner_phone || '');
  const [surveyNumber, setSurveyNumber] = useState(existingPrivDet.survey_number || '');
  const [subdivision, setSubdivision] = useState(existingPrivDet.subdivision || '');
  const [commissionTerms, setCommissionTerms] = useState(existingPrivDet.commission_terms || '');
  const [minAcceptablePrice, setMinAcceptablePrice] = useState(
    existingPrivDet.min_acceptable_price != null
      ? String(existingPrivDet.min_acceptable_price)
      : ''
  );
  const [internalNotes, setInternalNotes] = useState(existingPrivDet.internal_notes || '');
  const [soldDate, setSoldDate] = useState(existingPrivDet.sold_date || '');
  const [finalPrice, setFinalPrice] = useState(
    existingPrivDet.final_price != null ? String(existingPrivDet.final_price) : ''
  );

  // Section 7: Publish
  const [status, setStatus] = useState(normalizeStatus(existing?.status || 'draft'));
  const [isPublished, setIsPublished] = useState(Boolean(existing?.is_published));
  const [isFeatured, setIsFeatured] = useState(Boolean(existing?.is_featured));

  // Form UX state
  const [openSections, setOpenSections] = useState({
    basics: true,
    price: true,
    details: false,
    legal: false,
    photos: true,
    private: false,
    publish: true,
  });
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [priceHistory, setPriceHistory] = useState([]);

  useEffect(() => {
    let active = true;
    if (!existing?.id) {
      setPriceHistory([]);
      return undefined;
    }
    propertyService.listPriceHistory(existing.id).then(({ data }) => {
      if (active) setPriceHistory(data || []);
    });
    return () => {
      active = false;
    };
  }, [existing?.id]);

  const toggleSection = (key) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    if (!slugTouched && title) {
      setSlug(slugify(title));
    }
  }, [title, slugTouched]);

  useEffect(() => {
    if (sourceEnquiry && !existing) {
      if (sourceEnquiry.sell_area && !landArea) {
        const num = parseFloat(sourceEnquiry.sell_area);
        if (Number.isFinite(num)) setLandArea(String(num));
      }
      if (sourceEnquiry.sell_location && !title) {
        setTitle(`Verified Land in ${sourceEnquiry.sell_location}`);
      }
    }
  }, [sourceEnquiry, existing, landArea, title]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  const numericArea = parseFloat(landArea);
  const numericPrice = parseFloat(String(pricePerUnit).replace(/,/g, ''));
  const totalCalculated =
    (Number.isFinite(numericArea) && numericArea > 0 ? numericArea : 0) *
    (Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : 0);

  // Validation
  const fieldErrors = useMemo(() => {
    const errs = {};
    if (!title.trim()) errs.title = 'Title is required.';
    if (!location.trim()) errs.location = 'Place name is required.';
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      errs.slug = 'URL slug is required.';
    } else if (
      properties.some((p) => p.slug === cleanSlug && p.id !== existing?.id)
    ) {
      errs.slug = 'This URL slug is already used by another listing.';
    }
    if (!isValidPincode(pincode)) errs.pincode = 'Enter a valid 6-digit pincode.';
    if (!Number.isFinite(numericArea) || numericArea <= 0) {
      errs.landArea = 'Enter a positive land area.';
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      errs.pricePerUnit = 'Enter a positive price per unit.';
    }
    if (roadAccess && roadWidthFt !== '' && (!(parseFloat(roadWidthFt) > 0))) {
      errs.roadWidthFt = 'Road width must be a positive number.';
    }
    if (!isValidYouTubeUrl(videoUrl)) {
      errs.videoUrl = 'Enter a valid YouTube URL (youtube.com or youtu.be).';
    }
    if (documentsVerified && !documentsVerifiedOn) {
      errs.documentsVerifiedOn = 'Verification date is required when documents are verified.';
    }
    if (minAcceptablePrice !== '' && !(parseFloat(minAcceptablePrice) >= 0)) {
      errs.minAcceptablePrice = 'Enter a valid non-negative amount.';
    }
    if (finalPrice !== '' && !(parseFloat(finalPrice) >= 0)) {
      errs.finalPrice = 'Enter a valid non-negative amount.';
    }
    return errs;
  }, [
    title,
    location,
    slug,
    properties,
    existing?.id,
    pincode,
    numericArea,
    numericPrice,
    roadAccess,
    roadWidthFt,
    videoUrl,
    documentsVerified,
    documentsVerifiedOn,
    minAcceptablePrice,
    finalPrice,
  ]);

  // Publish completeness checklist
  const publishChecklist = useMemo(
    () => [
      { key: 'title', label: 'Property title', ok: Boolean(title.trim()) },
      { key: 'location', label: 'Place name (location)', ok: Boolean(location.trim()) },
      { key: 'area', label: 'Positive land area', ok: Number.isFinite(numericArea) && numericArea > 0 },
      {
        key: 'price',
        label: 'Positive price per unit',
        ok: Number.isFinite(numericPrice) && numericPrice > 0,
      },
      { key: 'type', label: 'Property type', ok: Boolean(propertyType) },
      { key: 'photo', label: 'At least 1 photo uploaded', ok: images.length > 0 },
      {
        key: 'verDate',
        label: 'Verification date (if Documents verified)',
        ok: !documentsVerified || Boolean(documentsVerifiedOn),
      },
    ],
    [title, location, numericArea, numericPrice, propertyType, images.length, documentsVerified, documentsVerifiedOn]
  );

  const canPublish = publishChecklist.every((item) => item.ok) && Object.keys(fieldErrors).length === 0;

  // Completeness indicators per section
  const basicsCount = [title.trim(), slug.trim(), location.trim(), district.trim(), propertyType].filter(Boolean).length;
  const priceCount = [
    Number.isFinite(numericArea) && numericArea > 0,
    Boolean(areaUnit),
    Number.isFinite(numericPrice) && numericPrice > 0,
  ].filter(Boolean).length;
  const detailsCount = [
    facing !== 'unknown',
    plotDimensions.trim(),
    approvalType !== 'not_sure',
    waterStatus !== 'not_checked',
    electricityStatus !== 'not_checked',
    description.trim(),
  ].filter(Boolean).length;
  const legalCount = [documentsVerified, pattaAvailable, ecChecked, reraNumber.trim()].filter(Boolean).length;
  const privateCount = [
    latitude.trim() && longitude.trim(),
    ownerName.trim(),
    ownerPhone.trim(),
    surveyNumber.trim(),
    internalNotes.trim(),
  ].filter(Boolean).length;

  const handleMapsPaste = (val) => {
    markDirty();
    setMapsLink(val);
    const coords = parseGoogleMapsCoords(val);
    if (coords) {
      setLatitude(coords.lat);
      setLongitude(coords.lng);
      showToast('Latitude & longitude extracted from Google Maps link');
    }
  };

  const addFacility = () => {
    const clean = facilityInput.trim();
    if (!clean) return;
    if (!nearbyFacilities.includes(clean)) {
      markDirty();
      setNearbyFacilities((prev) => [...prev, clean]);
    }
    setFacilityInput('');
  };

  const handlePhotoUpload = async (files) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_PHOTOS_PER_PROPERTY - images.length;
    if (remaining <= 0) {
      showToast(`Maximum ${MAX_PHOTOS_PER_PROPERTY} photos allowed per listing`);
      return;
    }
    setUploading(true);
    beginUpload?.();
    try {
      for (const file of Array.from(files).slice(0, remaining)) {
        const { image_url, thumb_url, error } = await propertyService.uploadCompressedPhoto(file);
        if (error) {
          showToast('Photo upload failed');
        } else if (image_url) {
          markDirty();
          setImages((prev) => [...prev, { image_url, thumb_url }]);
        }
      }
    } finally {
      endUpload?.();
      setUploading(false);
    }
  };

  const moveImage = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    markDirty();
    const copy = [...images];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setImages(copy);
  };

  const makeCover = (idx) => {
    if (idx === 0) return;
    markDirty();
    const copy = [...images];
    const [picked] = copy.splice(idx, 1);
    copy.unshift(picked);
    setImages(copy);
  };

  const handlePhotoDrop = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    markDirty();
    const copy = [...images];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, moved);
    setImages(copy);
    setDragIdx(null);
  };

  const saveProperty = async (publishTarget) => {
    setSubmittedOnce(true);

    if (publishTarget && !canPublish) {
      setOpenSections((prev) => ({ ...prev, basics: true, price: true, photos: true, publish: true }));
      showToast('Complete all required fields and upload at least 1 photo before publishing.');
      return;
    }

    if (Object.keys(fieldErrors).length > 0) {
      setOpenSections((prev) => ({
        ...prev,
        basics: Boolean(fieldErrors.title || fieldErrors.location || fieldErrors.slug || fieldErrors.pincode) || prev.basics,
        price: Boolean(fieldErrors.landArea || fieldErrors.pricePerUnit) || prev.price,
        details: Boolean(fieldErrors.roadWidthFt || fieldErrors.videoUrl) || prev.details,
        legal: Boolean(fieldErrors.documentsVerifiedOn) || prev.legal,
        private: Boolean(fieldErrors.minAcceptablePrice || fieldErrors.finalPrice) || prev.private,
      }));
      showToast('Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);

    const nextStatus = publishTarget && status === 'draft' ? 'available' : status;

    const payload = {
      title: title.trim(),
      slug: slug.trim() || slugify(`${title}-${Date.now()}`),
      location: location.trim(),
      landmark: landmark.trim() || null,
      district: district.trim(),
      pincode: pincode.trim() || null,
      land_area: numericArea,
      area_unit: areaUnit,
      price_per_unit: numericPrice,
      property_type: propertyType,
      facing,
      road_access: roadAccess,
      road_width_ft: roadAccess && roadWidthFt !== '' ? parseFloat(roadWidthFt) : null,
      is_corner_plot: isCornerPlot,
      plot_dimensions: plotDimensions.trim(),
      approval_type: approvalType,
      water_status: waterStatus,
      electricity_status: electricityStatus,
      nearby_facilities: nearbyFacilities,
      price_negotiable: priceNegotiable,
      extra_costs_note: extraCostsNote.trim(),
      is_featured: isFeatured,
      documents_verified: documentsVerified,
      documents_verified_on: documentsVerified ? documentsVerifiedOn : null,
      patta_available: pattaAvailable,
      ec_checked: ecChecked,
      rera_number: reraNumber.trim() || null,
      description: description.trim(),
      video_url: videoUrl.trim() || null,
      status: nextStatus,
      is_published: Boolean(publishTarget),
      source_enquiry_id: existing?.source_enquiry_id || fromEnquiryId || null,
    };

    const privateLocation = {
      latitude: latitude.trim() || null,
      longitude: longitude.trim() || null,
      map_link:
        mapsLink.trim() ||
        (latitude.trim() && longitude.trim()
          ? buildMapsDirectionsUrl(latitude.trim(), longitude.trim(), location.trim())
          : null),
      map_embed_url: null,
    };

    const privateDetails = {
      owner_name: ownerName.trim() || null,
      owner_phone: ownerPhone.trim() || null,
      survey_number: surveyNumber.trim() || null,
      subdivision: subdivision.trim() || null,
      commission_terms: commissionTerms.trim() || null,
      min_acceptable_price:
        minAcceptablePrice !== '' ? parseFloat(minAcceptablePrice) : null,
      internal_notes: internalNotes.trim() || null,
      sold_date: soldDate || null,
      final_price: finalPrice !== '' ? parseFloat(finalPrice) : null,
    };

    let err;
    if (existing) {
      ({ error: err } = await propertyService.update(
        existing.id,
        payload,
        images,
        privateLocation,
        privateDetails
      ));
    } else {
      ({ error: err } = await propertyService.create(
        payload,
        images,
        privateLocation,
        privateDetails
      ));
      if (!err && fromEnquiryId && publishTarget) {
        await enquiryService.updateAdmin(fromEnquiryId, { status: 'Listed' });
        await refreshAdminEnquiries();
      }
    }

    setSaving(false);
    if (err) {
      showToast(err.message || 'Could not save property (check unique slug)');
      return;
    }

    setIsDirty(false);
    showToast(
      publishTarget
        ? existing
          ? 'Property updated & published'
          : 'Property published'
        : existing
          ? 'Draft saved'
          : 'Saved as draft'
    );
    await refreshProperties();
    navigate('/properties');
  };

  const handleCancel = () => {
    if (isDirty && !window.confirm('Discard unsaved changes?')) return;
    navigate('/properties');
  };

  return (
    <AdminSidebar>
      <Helmet>
        <title>
          {existing ? 'Edit Property' : 'Add Property'} — {settings.business_name}
        </title>
      </Helmet>

      <div className="md:hidden bg-white border border-[#E7E2D6] rounded-2xl p-6 text-center text-sm text-[#5E6A64]">
        Please use a laptop to add or edit listings.
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveProperty(isPublished);
        }}
        className="hidden md:flex flex-col gap-5 max-w-[920px] pb-10"
      >
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif font-medium text-4xl text-[#1B1F1D]">
            {existing ? 'Edit property' : 'Add property'}
          </h1>
          {isDirty && (
            <span className="text-xs font-medium text-[#7A5C1E] bg-[#F3E9D2] px-3 py-1 rounded-full">
              Unsaved changes
            </span>
          )}
        </div>

        {/* 1. Basics */}
        <PropertyFormSection
          title="1. Basics"
          subtitle="Public title, locality, and land category"
          badgeText={`${basicsCount}/5`}
          badgeTone={basicsCount === 5 ? 'complete' : 'neutral'}
          isOpen={openSections.basics}
          onToggle={() => toggleSection('basics')}
        >
          <div className="grid grid-cols-2 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Title *
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  markDirty();
                  setTitle(e.target.value);
                }}
                placeholder="e.g. 5 Cent Residential Land"
                className={INPUT_CLS}
              />
              {submittedOnce && fieldErrors.title && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.title}</span>
              )}
            </label>
            <label className="text-xs text-[#5E6A64] block">
              URL Slug *
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  markDirty();
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                className={INPUT_CLS}
              />
              {fieldErrors.slug && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.slug}</span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Place name (shown to visitors) *
              <input
                type="text"
                value={location}
                onChange={(e) => {
                  markDirty();
                  setLocation(e.target.value);
                }}
                placeholder="Saravanampatti, Coimbatore"
                className={INPUT_CLS}
              />
              {submittedOnce && fieldErrors.location && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.location}</span>
              )}
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Landmark (optional, shown to visitors)
              <input
                type="text"
                value={landmark}
                onChange={(e) => {
                  markDirty();
                  setLandmark(e.target.value);
                }}
                placeholder="e.g. Near CHIL SEZ IT Park"
                className={INPUT_CLS}
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              District
              <input
                type="text"
                value={district}
                onChange={(e) => {
                  markDirty();
                  setDistrict(e.target.value);
                }}
                placeholder="Coimbatore"
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Pincode (6 digits)
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  markDirty();
                  setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                }}
                placeholder="641035"
                className={INPUT_CLS}
              />
              {fieldErrors.pincode && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.pincode}</span>
              )}
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Property type *
              <select
                value={propertyType}
                onChange={(e) => {
                  markDirty();
                  setPropertyType(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
        </PropertyFormSection>

        {/* 2. Price */}
        <PropertyFormSection
          title="2. Price"
          subtitle="Land measurement, unit rate, and extra costs"
          badgeText={`${priceCount}/3`}
          badgeTone={priceCount === 3 ? 'complete' : 'neutral'}
          isOpen={openSections.price}
          onToggle={() => toggleSection('price')}
        >
          <div className="grid grid-cols-3 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Land area *
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={landArea}
                onChange={(e) => {
                  markDirty();
                  setLandArea(e.target.value);
                }}
                className={INPUT_CLS}
              />
              {submittedOnce && fieldErrors.landArea && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.landArea}</span>
              )}
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Unit *
              <select
                value={areaUnit}
                onChange={(e) => {
                  markDirty();
                  setAreaUnit(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {AREA_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Rate per {unitLabel(areaUnit, 1)} (₹) *
              <input
                type="number"
                min="1"
                value={pricePerUnit}
                onChange={(e) => {
                  markDirty();
                  setPricePerUnit(e.target.value);
                }}
                className={INPUT_CLS}
              />
              {submittedOnce && fieldErrors.pricePerUnit && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.pricePerUnit}</span>
              )}
            </label>
          </div>

          <div className="bg-[#F2EEE3] rounded-xl px-4 py-3 text-sm text-[#5E6A64] flex items-center justify-between">
            <span>
              Total price (auto-calculated):{' '}
              <strong className="text-[#12332A]">
                {totalCalculated > 0 ? formatINR(totalCalculated) : '₹ [area × price]'}
              </strong>
            </span>
            <label className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
              <input
                type="checkbox"
                checked={priceNegotiable}
                onChange={(e) => {
                  markDirty();
                  setPriceNegotiable(e.target.checked);
                }}
                className="w-4 h-4"
              />
              Price negotiable
            </label>
          </div>

          <label className="text-xs text-[#5E6A64] block">
            Extra costs note
            <input
              type="text"
              value={extraCostsNote}
              onChange={(e) => {
                markDirty();
                setExtraCostsNote(e.target.value);
              }}
              placeholder="e.g. Registration and stamp duty extra"
              className={INPUT_CLS}
            />
          </label>
        </PropertyFormSection>

        {existing && (
          <div className="bg-white border border-[#E7E2D6] rounded-2xl px-5 py-4">
            <div className="text-xs font-semibold text-[#5E6A64] uppercase tracking-wide mb-2">
              Price history
            </div>
            {priceHistory.length === 0 ? (
              <p className="text-xs text-[#5E6A64]">No price changes recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[#EFEADD] text-xs">
                {priceHistory.map((row) => (
                  <li key={row.id} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-[#5E6A64]">{formatShortDate(row.changed_at)}</span>
                    <span className="font-medium text-[#1B1F1D]">
                      {formatINR(row.old_price_per_unit)} →{' '}
                      <strong className="text-[#12332A]">{formatINR(row.new_price_per_unit)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 3. Land details */}
        <PropertyFormSection
          title="3. Land details"
          subtitle="Facing, road access, utilities, nearby facilities, and description"
          badgeText={`${detailsCount}/6`}
          badgeTone={detailsCount >= 4 ? 'complete' : 'neutral'}
          isOpen={openSections.details}
          onToggle={() => toggleSection('details')}
        >
          <div className="grid grid-cols-3 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Facing
              <select
                value={facing}
                onChange={(e) => {
                  markDirty();
                  setFacing(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {FACING_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Approval type
              <select
                value={approvalType}
                onChange={(e) => {
                  markDirty();
                  setApprovalType(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {APPROVAL_TYPES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Plot dimensions
              <input
                type="text"
                value={plotDimensions}
                onChange={(e) => {
                  markDirty();
                  setPlotDimensions(e.target.value);
                }}
                placeholder="e.g. 30 x 50 ft"
                className={INPUT_CLS}
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4 items-end">
            <div className="flex flex-col gap-2 py-2">
              <label className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={roadAccess}
                  onChange={(e) => {
                    markDirty();
                    setRoadAccess(e.target.checked);
                  }}
                  className="w-4 h-4"
                />
                Road access available
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCornerPlot}
                  onChange={(e) => {
                    markDirty();
                    setIsCornerPlot(e.target.checked);
                  }}
                  className="w-4 h-4"
                />
                Corner plot
              </label>
            </div>
            <label className="text-xs text-[#5E6A64] block">
              Road width (ft)
              <input
                type="number"
                min="1"
                disabled={!roadAccess}
                value={roadWidthFt}
                onChange={(e) => {
                  markDirty();
                  setRoadWidthFt(e.target.value);
                }}
                placeholder="e.g. 30"
                className={`${INPUT_CLS} disabled:opacity-50`}
              />
              {fieldErrors.roadWidthFt && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.roadWidthFt}</span>
              )}
            </label>
            <div />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Water status
              <select
                value={waterStatus}
                onChange={(e) => {
                  markDirty();
                  setWaterStatus(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {UTILITY_STATUSES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Electricity status
              <select
                value={electricityStatus}
                onChange={(e) => {
                  markDirty();
                  setElectricityStatus(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {UTILITY_STATUSES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <div className="text-xs text-[#5E6A64] mb-1">Nearby facilities</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={facilityInput}
                onChange={(e) => setFacilityInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFacility();
                  }
                }}
                placeholder="e.g. IT Park (5 min), CBSE School, Bus Stop"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
              <button
                type="button"
                onClick={addFacility}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl border border-[#12332A] text-[#12332A] text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            {nearbyFacilities.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2.5">
                {nearbyFacilities.map((fac) => (
                  <span
                    key={fac}
                    className="inline-flex items-center gap-1.5 bg-[#F2EEE3] text-[#1B1F1D] px-3 py-1 rounded-full text-xs font-medium"
                  >
                    {fac}
                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setNearbyFacilities((prev) => prev.filter((item) => item !== fac));
                      }}
                      aria-label={`Remove ${fac}`}
                      className="text-[#5E6A64] hover:text-[#9A3B2E] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="text-xs text-[#5E6A64] block">
            Description
            <textarea
              rows={4}
              value={description}
              onChange={(e) => {
                markDirty();
                setDescription(e.target.value);
              }}
              className={INPUT_CLS}
            />
          </label>

          <label className="text-xs text-[#5E6A64] block">
            YouTube video link (optional)
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => {
                markDirty();
                setVideoUrl(e.target.value);
              }}
              placeholder="https://youtube.com/watch?v=..."
              className={INPUT_CLS}
            />
            {fieldErrors.videoUrl && (
              <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.videoUrl}</span>
            )}
          </label>
        </PropertyFormSection>

        {/* 4. Legal and verification */}
        <PropertyFormSection
          title="4. Legal and verification"
          subtitle="Verified badges appear on the website only for checked items"
          badgeText={`${legalCount}/4`}
          badgeTone={documentsVerified ? 'complete' : 'neutral'}
          isOpen={openSections.legal}
          onToggle={() => toggleSection('legal')}
        >
          <p className="text-xs text-[#7A5C1E] bg-[#F3E9D2] px-3.5 py-2.5 rounded-xl">
            Show a verified badge only after you have checked the documents yourself.
          </p>

          <div className="grid grid-cols-2 gap-4 items-start">
            <div className="space-y-2.5 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={documentsVerified}
                  onChange={(e) => {
                    markDirty();
                    setDocumentsVerified(e.target.checked);
                  }}
                  className="w-4 h-4"
                />
                Documents verified
              </label>
              <label className="block">
                <span className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pattaAvailable}
                    onChange={(e) => {
                      markDirty();
                      setPattaAvailable(e.target.checked);
                    }}
                    className="w-4 h-4"
                  />
                  Patta available
                </span>
              </label>
              <label className="block">
                <span className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ecChecked}
                    onChange={(e) => {
                      markDirty();
                      setEcChecked(e.target.checked);
                    }}
                    className="w-4 h-4"
                  />
                  EC checked
                </span>
              </label>
            </div>

            <div className="space-y-3">
              <label className="text-xs text-[#5E6A64] block">
                Documents verified on {documentsVerified ? '*' : ''}
                <input
                  type="date"
                  disabled={!documentsVerified}
                  value={documentsVerifiedOn}
                  onChange={(e) => {
                    markDirty();
                    setDocumentsVerifiedOn(e.target.value);
                  }}
                  className={`${INPUT_CLS} disabled:opacity-50`}
                />
                {fieldErrors.documentsVerifiedOn && (
                  <span className="text-xs text-[#9A3B2E] mt-1 block">
                    {fieldErrors.documentsVerifiedOn}
                  </span>
                )}
              </label>
              <label className="text-xs text-[#5E6A64] block">
                RERA number (optional)
                <input
                  type="text"
                  value={reraNumber}
                  onChange={(e) => {
                    markDirty();
                    setReraNumber(e.target.value);
                  }}
                  placeholder="e.g. TN/11/Layout/0012/2025"
                  className={INPUT_CLS}
                />
              </label>
            </div>
          </div>
        </PropertyFormSection>

        {/* 5. Photos */}
        <PropertyFormSection
          title="5. Photos"
          subtitle="Upload up to 10 photos, drag to reorder, and choose cover"
          badgeText={`${images.length}/${MAX_PHOTOS_PER_PROPERTY}`}
          badgeTone={images.length > 0 ? 'complete' : 'warning'}
          isOpen={openSections.photos}
          onToggle={() => toggleSection('photos')}
        >
          <div className="border-2 border-dashed border-[#B9B19C] rounded-2xl p-6 text-center bg-[#FAF8F3]/60">
            <label className="cursor-pointer block text-sm text-[#5E6A64]">
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files)}
              />
              {uploading
                ? 'Stripping EXIF, compressing & uploading photos...'
                : `Click to upload photos (EXIF GPS stripped & compressed to ~1600px / 250KB, max ${MAX_PHOTOS_PER_PROPERTY}). Drag photos to reorder.`}
            </label>
            <p className="text-xs text-[#5E6A64] mt-2">
              Videos or photos that show signboards or landmarks can reveal the exact location.
            </p>

            {images.length > 0 && (
              <div className="grid grid-cols-5 gap-3 mt-4">
                {images.map((img, idx) => (
                  <div
                    key={img.id || `${idx}-${img.image_url?.slice(0, 24)}`}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handlePhotoDrop(idx)}
                    className={`relative rounded-xl overflow-hidden border bg-white cursor-move ${
                      dragIdx === idx ? 'border-[#12332A] opacity-60' : 'border-[#E7E2D6]'
                    }`}
                  >
                    <img
                      src={img.thumb_url || img.image_url}
                      alt=""
                      className="w-full h-24 object-cover"
                    />
                    {idx === 0 ? (
                      <span className="absolute top-1 left-1 bg-[#12332A] text-[#FAF8F3] text-[10px] px-2 py-0.5 rounded-full">
                        Cover
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => makeCover(idx)}
                        className="absolute top-1 left-1 bg-white/90 text-[#12332A] text-[10px] px-2 py-0.5 rounded-full font-semibold cursor-pointer"
                      >
                        Set cover
                      </button>
                    )}
                    <div className="flex items-center justify-between p-1 bg-[#FAF8F3]">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        className="p-1 cursor-pointer"
                        title="Move left"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          markDirty();
                          setImages((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="p-1 text-[#9A3B2E] cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        className="p-1 cursor-pointer"
                        title="Move right"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </PropertyFormSection>

        {/* 6. Private (admin only) */}
        <PropertyFormSection
          title="6. Private (admin only)"
          subtitle="Exact map pin, owner contact, survey number, commission, and sale closure"
          badgeText={`${privateCount}/5`}
          badgeTone="neutral"
          isOpen={openSections.private}
          onToggle={() => toggleSection('private')}
        >
          <p className="text-xs font-semibold text-[#12332A] bg-[#DCE8DF] px-3.5 py-2.5 rounded-xl">
            Only you can see this section.
          </p>

          <div className="grid grid-cols-3 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Paste Google Maps link
              <input
                type="text"
                placeholder="https://maps.google.com/@11.0797,77.0046,16z"
                value={mapsLink}
                onChange={(e) => handleMapsPaste(e.target.value)}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Latitude
              <input
                type="text"
                value={latitude}
                onChange={(e) => {
                  markDirty();
                  setLatitude(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Longitude
              <input
                type="text"
                value={longitude}
                onChange={(e) => {
                  markDirty();
                  setLongitude(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Owner name
              <input
                type="text"
                value={ownerName}
                onChange={(e) => {
                  markDirty();
                  setOwnerName(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Owner phone
              <input
                type="text"
                value={ownerPhone}
                onChange={(e) => {
                  markDirty();
                  setOwnerPhone(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Survey number
              <input
                type="text"
                value={surveyNumber}
                onChange={(e) => {
                  markDirty();
                  setSurveyNumber(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Subdivision
              <input
                type="text"
                value={subdivision}
                onChange={(e) => {
                  markDirty();
                  setSubdivision(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Minimum acceptable price (₹)
              <input
                type="number"
                min="0"
                value={minAcceptablePrice}
                onChange={(e) => {
                  markDirty();
                  setMinAcceptablePrice(e.target.value);
                }}
                className={INPUT_CLS}
              />
              {fieldErrors.minAcceptablePrice && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">
                  {fieldErrors.minAcceptablePrice}
                </span>
              )}
            </label>
          </div>

          <label className="text-xs text-[#5E6A64] block">
            Commission terms
            <input
              type="text"
              value={commissionTerms}
              onChange={(e) => {
                markDirty();
                setCommissionTerms(e.target.value);
              }}
              placeholder="e.g. 2% on final sale price"
              className={INPUT_CLS}
            />
          </label>

          <label className="text-xs text-[#5E6A64] block">
            Internal notes
            <textarea
              rows={3}
              value={internalNotes}
              onChange={(e) => {
                markDirty();
                setInternalNotes(e.target.value);
              }}
              className={INPUT_CLS}
            />
          </label>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#EFEADD]">
            <label className="text-xs text-[#5E6A64] block">
              Sold date (when sold)
              <input
                type="date"
                value={soldDate}
                onChange={(e) => {
                  markDirty();
                  setSoldDate(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Final sale price (₹, when sold)
              <input
                type="number"
                min="0"
                value={finalPrice}
                onChange={(e) => {
                  markDirty();
                  setFinalPrice(e.target.value);
                }}
                className={INPUT_CLS}
              />
              {fieldErrors.finalPrice && (
                <span className="text-xs text-[#9A3B2E] mt-1 block">{fieldErrors.finalPrice}</span>
              )}
            </label>
          </div>
        </PropertyFormSection>

        {/* 7. Publish */}
        <PropertyFormSection
          title="7. Publish"
          subtitle="Status, featured placement, and publish readiness checklist"
          badgeText={canPublish ? 'Ready to publish' : 'Incomplete'}
          badgeTone={canPublish ? 'complete' : 'warning'}
          isOpen={openSections.publish}
          onToggle={() => toggleSection('publish')}
        >
          <div className="grid grid-cols-3 gap-4 items-center">
            <label className="text-xs text-[#5E6A64] block">
              Status
              <select
                value={status}
                onChange={(e) => {
                  markDirty();
                  setStatus(e.target.value);
                }}
                className={INPUT_CLS}
              >
                {PROPERTY_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="pt-5">
              <label className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => {
                    markDirty();
                    setIsFeatured(e.target.checked);
                  }}
                  className="w-4 h-4"
                />
                Featured on homepage
              </label>
            </div>

            <div className="pt-5 text-xs text-[#5E6A64]">
              Last verified:{' '}
              <strong className="text-[#1B1F1D]">
                {documentsVerified && documentsVerifiedOn ? documentsVerifiedOn : 'Not verified'}
              </strong>
            </div>
          </div>

          {status === 'sold' && (
            <div className="bg-[#F3E9D2]/60 border border-[#E7E2D6] rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-[#7A5C1E]">
                Sold details (optional — keeps listing visible with a Sold badge)
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label className="text-xs text-[#5E6A64] block">
                  Sold date
                  <input
                    type="date"
                    value={soldDate}
                    onChange={(e) => {
                      markDirty();
                      setSoldDate(e.target.value);
                    }}
                    className={INPUT_CLS}
                  />
                </label>
                <label className="text-xs text-[#5E6A64] block">
                  Final price (₹)
                  <input
                    type="number"
                    min="0"
                    value={finalPrice}
                    onChange={(e) => {
                      markDirty();
                      setFinalPrice(e.target.value);
                    }}
                    className={INPUT_CLS}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="bg-[#FAF8F3] border border-[#E7E2D6] rounded-xl p-4">
            <div className="text-xs font-semibold text-[#1B1F1D] mb-2">
              Publish checklist
            </div>
            <ul className="grid grid-cols-2 gap-2 text-xs">
              {publishChecklist.map((item) => (
                <li
                  key={item.key}
                  className={`flex items-center gap-2 ${
                    item.ok ? 'text-[#12332A]' : 'text-[#5E6A64]'
                  }`}
                >
                  {item.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-[#12332A] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#B9B19C] shrink-0" />
                  )}
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[#1B1F1D] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              disabled={!canPublish}
              onChange={(e) => {
                markDirty();
                setIsPublished(e.target.checked);
              }}
              className="w-4 h-4 disabled:opacity-50"
            />
            Publish on website
          </label>
        </PropertyFormSection>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => saveProperty(false)}
            className="min-h-[44px] rounded-full border border-[#12332A] text-[#12332A] px-6 py-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={saving || uploading || !canPublish}
            onClick={() => saveProperty(true)}
            className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-7 py-3 text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save and publish'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="min-h-[44px] rounded-full px-5 py-3 text-sm font-medium text-[#5E6A64] hover:text-[#1B1F1D] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    </AdminSidebar>
  );
}
