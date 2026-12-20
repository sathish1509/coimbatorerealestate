import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '@/shared/context/AppContext';
import { AREA_UNITS, ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { isValidIndianPhone, toE164IndianPhone } from '@/shared/lib/validators';

export function EnquiryForm({
  property = null,
  defaultPurpose = ENQUIRY_PURPOSES.BUY,
  showPurposeToggle = true,
  title = null,
}) {
  const { submitEnquiry, customerProfile } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [purpose, setPurpose] = useState(defaultPurpose);
  const [name, setName] = useState(customerProfile?.name || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [email, setEmail] = useState(customerProfile?.email || '');
  const [budget, setBudget] = useState('');
  const [preferredArea, setPreferredArea] = useState('');
  const [sellLocation, setSellLocation] = useState('');
  const [sellSize, setSellSize] = useState('');
  const [sellUnit, setSellUnit] = useState('cent');
  const [expectedPrice, setExpectedPrice] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [phoneError, setPhoneError] = useState(null);

  useEffect(() => {
    setPurpose(defaultPurpose);
  }, [defaultPurpose]);

  useEffect(() => {
    if (customerProfile) {
      if (!name && customerProfile.name) setName(customerProfile.name);
      if (!phone && customerProfile.phone) setPhone(customerProfile.phone);
      if (!email && customerProfile.email) setEmail(customerProfile.email);
    }
  }, [customerProfile, name, phone, email]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPhoneError(null);
    if (!name.trim()) return;
    if (!isValidIndianPhone(phone)) {
      setPhoneError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    const returnTo = location.pathname + location.search;
    const composedMessage = [
      preferredArea.trim() ? `Preferred area: ${preferredArea.trim()}` : '',
      message.trim(),
    ]
      .filter(Boolean)
      .join(' · ');

    setSubmitting(true);
    const res = await submitEnquiry(
      {
        property_id: property?.id || null,
        purpose,
        customer_name: name.trim(),
        phone: toE164IndianPhone(phone),
        email: email.trim() || null,
        budget: purpose === ENQUIRY_PURPOSES.BUY ? budget.trim() || null : null,
        sell_location: purpose === ENQUIRY_PURPOSES.SELL ? sellLocation.trim() : null,
        sell_area: purpose === ENQUIRY_PURPOSES.SELL ? `${sellSize.trim()} ${sellUnit}` : null,
        sell_expected_price: purpose === ENQUIRY_PURPOSES.SELL ? expectedPrice.trim() || null : null,
        message: composedMessage || (property ? `Interested in ${property.title}` : null),
      },
      returnTo
    );
    setSubmitting(false);

    if (res === 'deferred') {
      navigate(`/login?next=${encodeURIComponent(returnTo)}`);
      return;
    }
    if (res === 'sent') {
      setSubmitted(true);
      setSellLocation('');
      setSellSize('');
      setExpectedPrice('');
      setBudget('');
      setPreferredArea('');
      setMessage('');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#E7E2D6] rounded-2xl p-6 sm:p-7 flex flex-col gap-3.5 self-start"
    >
      {title && <h2 className="font-serif text-[28px] font-semibold text-[#1B1F1D]">{title}</h2>}

      {showPurposeToggle && (
        <div className="flex gap-2 bg-[#F2EEE3] p-1 rounded-full">
          <button
            type="button"
            onClick={() => setPurpose(ENQUIRY_PURPOSES.BUY)}
            className={`flex-1 min-h-[44px] rounded-full text-sm transition-colors cursor-pointer ${
              purpose === ENQUIRY_PURPOSES.BUY
                ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                : 'text-[#5E6A64]'
            }`}
          >
            I want to buy
          </button>
          <button
            type="button"
            onClick={() => setPurpose(ENQUIRY_PURPOSES.SELL)}
            className={`flex-1 min-h-[44px] rounded-full text-sm transition-colors cursor-pointer ${
              purpose === ENQUIRY_PURPOSES.SELL
                ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                : 'text-[#5E6A64]'
            }`}
          >
            I want to sell
          </button>
        </div>
      )}

      {phoneError && (
        <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-2.5 rounded-xl text-sm">
          {phoneError}
        </div>
      )}

      {submitted && (
        <div className="bg-[#DCE8DF] text-[#12332A] px-3.5 py-3 rounded-xl text-sm font-medium">
          Enquiry submitted! {settings.business_name} will contact you shortly.
        </div>
      )}

      <label className="text-xs text-[#5E6A64] block">
        Name
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
        />
      </label>

      <label className="text-xs text-[#5E6A64] block">
        Phone (10-digit Indian mobile)
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          required
          placeholder="9842200000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
        />
      </label>

      {!property && (
        <label className="text-xs text-[#5E6A64] block">
          Email (optional)
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
          />
        </label>
      )}

      {purpose === ENQUIRY_PURPOSES.BUY ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-[#5E6A64] block">
            Budget (optional)
            <input
              type="text"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="e.g. ₹45 Lakhs"
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
          {property && (
            <label className="text-xs text-[#5E6A64] block">
              Preferred area (optional)
              <input
                type="text"
                value={preferredArea}
                onChange={(e) => setPreferredArea(e.target.value)}
                placeholder="e.g. Saravanampatti"
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>
          )}
        </div>
      ) : (
        <>
          <label className="text-xs text-[#5E6A64] block">
            Land location
            <input
              type="text"
              required
              placeholder="e.g. Saravanampatti, Coimbatore"
              value={sellLocation}
              onChange={(e) => setSellLocation(e.target.value)}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>

          <div className="flex gap-3">
            <label className="flex-1 text-xs text-[#5E6A64] block">
              Size
              <input
                type="text"
                required
                placeholder="e.g. 5"
                value={sellSize}
                onChange={(e) => setSellSize(e.target.value)}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>
            <label className="flex-1 text-xs text-[#5E6A64] block">
              Unit
              <select
                value={sellUnit}
                onChange={(e) => setSellUnit(e.target.value)}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              >
                {AREA_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="text-xs text-[#5E6A64] block">
            Expected price (optional)
            <input
              type="text"
              placeholder="e.g. ₹ 8,00,000 / cent"
              value={expectedPrice}
              onChange={(e) => setExpectedPrice(e.target.value)}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
        </>
      )}

      <label className="text-xs text-[#5E6A64] block">
        Message {purpose === ENQUIRY_PURPOSES.SELL ? '(optional)' : ''}
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Preferred time for a site visit or any questions..."
          className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
        />
      </label>

      {!property && (
        <p className="text-xs text-[#5E6A64]">
          By submitting, you agree to be contacted about this enquiry.
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
      >
        {submitting ? 'Sending...' : 'Send enquiry'}
      </button>
    </form>
  );
}

