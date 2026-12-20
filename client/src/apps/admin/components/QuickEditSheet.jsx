import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  PRICE_CHANGE_CONFIRM_PERCENT,
  PUBLIC_PROPERTY_STATUSES,
} from '@/shared/config/constants';
import { formatINR, unitLabel } from '@/shared/lib/formatters';
import { adminPropertyService as propertyService } from '@/apps/admin/services/adminPropertyService';

function isListingComplete(prop, nextPrice) {
  if (!prop) return false;
  return Boolean(
    prop.title?.trim() &&
      prop.location?.trim() &&
      Number(prop.land_area) > 0 &&
      Number(nextPrice) > 0 &&
      prop.property_type &&
      Array.isArray(prop.property_images) &&
      prop.property_images.length > 0
  );
}

export function QuickEditSheet({ property, onClose, onSaved, showToast }) {
  const privDet = property?.property_private_details || {};
  const todayStr = new Date().toISOString().slice(0, 10);

  const initialPrice = String(property?.price_per_unit ?? '');
  const initialStatus =
    property?.status && ['available', 'under_negotiation', 'sold'].includes(property.status)
      ? property.status
      : 'available';
  const initialPublished = Boolean(property?.is_published);
  const initialNegotiable = Boolean(property?.price_negotiable);
  const initialSoldDate = privDet.sold_date || (initialStatus === 'sold' ? todayStr : '');
  const initialFinalPrice = privDet.final_price != null ? String(privDet.final_price) : '';

  const [pricePerUnit, setPricePerUnit] = useState(initialPrice);
  const [status, setStatus] = useState(initialStatus);
  const [isPublished, setIsPublished] = useState(initialPublished);
  const [priceNegotiable, setPriceNegotiable] = useState(initialNegotiable);
  const [soldDate, setSoldDate] = useState(initialSoldDate);
  const [finalPrice, setFinalPrice] = useState(initialFinalPrice);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setPricePerUnit(initialPrice);
    setStatus(initialStatus);
    setIsPublished(initialPublished);
    setPriceNegotiable(initialNegotiable);
    setSoldDate(initialSoldDate);
    setFinalPrice(initialFinalPrice);
    setErrorMsg('');
  }, [property?.id]);

  const numericPrice = parseFloat(String(pricePerUnit).replace(/,/g, ''));
  const totalCalculated =
    Number.isFinite(numericPrice) && numericPrice > 0
      ? numericPrice * Number(property?.land_area || 0)
      : 0;

  const canPublish = useMemo(
    () => isListingComplete(property, numericPrice),
    [property, numericPrice]
  );

  const hasChanges =
    String(pricePerUnit) !== initialPrice ||
    status !== initialStatus ||
    isPublished !== initialPublished ||
    priceNegotiable !== initialNegotiable ||
    (status === 'sold' && (soldDate !== initialSoldDate || finalPrice !== initialFinalPrice));

  if (!property) return null;

  const handleClose = () => {
    if (saving) return;
    if (hasChanges && !window.confirm('Discard changes?')) return;
    onClose();
  };

  const handleStatusChange = (next) => {
    setStatus(next);
    if (next === 'sold' && !soldDate) {
      setSoldDate(todayStr);
    }
  };

  const handlePublishToggle = (checked) => {
    if (checked && !canPublish) {
      setErrorMsg('Finish this listing on a laptop to publish it.');
      return;
    }
    setErrorMsg('');
    setIsPublished(checked);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('No connection, not saved');
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Price per unit must be a positive number.');
      return;
    }

    if (isPublished && !canPublish) {
      setErrorMsg('Finish this listing on a laptop to publish it.');
      return;
    }

    if (status === 'sold' && finalPrice !== '' && !(parseFloat(finalPrice) >= 0)) {
      setErrorMsg('Final price must be a valid amount.');
      return;
    }

    const oldPrice = Number(property.price_per_unit || 0);
    if (
      oldPrice > 0 &&
      Math.abs(numericPrice - oldPrice) / oldPrice > PRICE_CHANGE_CONFIRM_PERCENT / 100
    ) {
      const ok = window.confirm(
        `Change price from ${formatINR(oldPrice)} to ${formatINR(numericPrice)}?`
      );
      if (!ok) return;
    }

    setSaving(true);
    const patch = {
      price_per_unit: numericPrice,
      status,
      is_published: isPublished,
      price_negotiable: priceNegotiable,
    };

    const privateDetails =
      status === 'sold'
        ? {
            sold_date: soldDate || null,
            final_price: finalPrice !== '' ? parseFloat(finalPrice) : null,
          }
        : undefined;

    const { error } = await propertyService.update(
      property.id,
      patch,
      undefined,
      undefined,
      privateDetails
    );
    setSaving(false);

    if (error) {
      const msg = String(error.message || '').toLowerCase();
      if (msg.includes('network') || msg.includes('fetch')) {
        setErrorMsg('No connection, not saved');
      } else {
        setErrorMsg(error.message || 'Could not save changes. Please try again.');
      }
      return;
    }

    showToast('Listing updated');
    await onSaved();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 md:hidden flex flex-col justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Quick edit listing"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="w-full max-h-[90dvh] flex flex-col bg-[#FAF8F3] rounded-t-2xl border-t border-[#E7E2D6] shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-[#E7E2D6] flex items-start justify-between gap-3 bg-white shrink-0">
          <div className="min-w-0">
            <div className="font-serif text-lg font-semibold text-[#1B1F1D] truncate">
              {property.title}
            </div>
            <div className="text-xs text-[#5E6A64] truncate">{property.location}</div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close quick edit"
            className="w-11 h-11 -mr-2 inline-flex items-center justify-center rounded-full text-[#5E6A64]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {errorMsg && (
            <div className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-2.5 rounded-xl text-sm font-medium">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="text-xs text-[#5E6A64] block">
              Price per {unitLabel(property.area_unit, 1)} (₹)
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D]"
              />
            </label>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#5E6A64]">
              <span>
                Previous: {formatINR(property.price_per_unit)} / {unitLabel(property.area_unit, 1)}
              </span>
              <span>
                Total:{' '}
                <strong className="text-[#12332A]">
                  {totalCalculated > 0 ? formatINR(totalCalculated) : '—'}
                </strong>
              </span>
            </div>
          </div>

          <label className="text-xs text-[#5E6A64] block">
            Status
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D]"
            >
              {PUBLIC_PROPERTY_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          {status === 'sold' && (
            <div className="bg-[#F3E9D2]/60 border border-[#E7E2D6] rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-semibold text-[#7A5C1E]">
                Sold details (optional, private)
              </div>
              <label className="text-xs text-[#5E6A64] block">
                Sold date
                <input
                  type="date"
                  value={soldDate}
                  onChange={(e) => setSoldDate(e.target.value)}
                  className="mt-1 block w-full px-3.5 py-2.5 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D]"
                />
              </label>
              <label className="text-xs text-[#5E6A64] block">
                Final price (₹)
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={finalPrice}
                  onChange={(e) => setFinalPrice(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 block w-full px-3.5 py-2.5 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D]"
                />
              </label>
            </div>
          )}

          <div className="bg-white border border-[#E7E2D6] rounded-xl p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#1B1F1D]">Published on site</div>
                {!canPublish && (
                  <div className="text-xs text-[#9A3B2E]">
                    Finish this listing on a laptop to publish it
                  </div>
                )}
              </div>
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => handlePublishToggle(e.target.checked)}
                className="w-5 h-5 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 min-h-[44px] pt-2 border-t border-[#EFEADD] cursor-pointer">
              <span className="text-sm font-medium text-[#1B1F1D]">Price negotiable</span>
              <input
                type="checkbox"
                checked={priceNegotiable}
                onChange={(e) => setPriceNegotiable(e.target.checked)}
                className="w-5 h-5 shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="shrink-0 border-t border-[#E7E2D6] bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] flex gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 min-h-[44px] rounded-full border border-[#D8D2C3] text-[#1B1F1D] text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!hasChanges || saving}
            className="flex-1 min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

