import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { OTP_RESEND_SECONDS, TURNSTILE_TOKEN_SINGLE_USE } from '@/shared/config/timing';
import { isValidIndianPhone, mapOtpError, toE164IndianPhone } from '@/shared/lib/validators';
import { authService } from '@/shared/services/authService';
import { OtpVerificationStep } from '@/shared/features/customers/components/OtpVerificationStep';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export default function SignupPage() {
  const { settings, showToast, completePendingAction } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/account';
  const backFallback = resolveBackFallback(location.pathname);

  const [step, setStep] = useState('form');
  const [name, setName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [intent, setIntent] = useState(ENQUIRY_PURPOSES.BUY);
  const [agreed, setAgreed] = useState(false);
  const [phoneE164, setPhoneE164] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleTurnstileVerify = useCallback((tok) => setTurnstileToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);

  const sendOtp = async (targetE164, captchaTok) => {
    if (!captchaTok) {
      setErrorMsg('Please confirm you are not a robot and try again.');
      return false;
    }

    setSending(true);
    setErrorMsg(null);
    const { error } = await authService.sendOtp(targetE164, captchaTok);
    setSending(false);
    if (TURNSTILE_TOKEN_SINGLE_USE) {
      setTurnstileToken('');
      setTurnstileReset((k) => k + 1);
    }

    if (error) {
      setErrorMsg(mapOtpError(error));
      return false;
    }

    setCooldown(OTP_RESEND_SECONDS);
    showToast('Verification code sent');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(phoneInput)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!agreed) {
      setErrorMsg('Please agree to the Privacy policy to continue.');
      return;
    }
    if (!turnstileToken) {
      setErrorMsg('Please confirm you are not a robot and try again.');
      return;
    }
    if (cooldown > 0) {
      setErrorMsg(`Please wait ${cooldown}s before requesting another OTP.`);
      return;
    }

    const e164 = toE164IndianPhone(phoneInput);
    setPhoneE164(e164);
    const ok = await sendOtp(e164, turnstileToken);
    if (ok) setStep('otp');
  };

  const handleOtpVerified = async (userId) => {
    await authService.upsertCustomerProfile({
      id: userId,
      name: name.trim(),
      phone: phoneE164,
      purpose: intent,
    });
    const pending = await completePendingAction(userId);
    showToast(pending.completed && pending.message ? pending.message : 'Account created');
    navigate(pending.returnTo || nextPath, { replace: true });
  };

  const canSendOtp =
    name.trim().length > 0 &&
    isValidIndianPhone(phoneInput) &&
    agreed &&
    Boolean(turnstileToken) &&
    !sending &&
    cooldown === 0;

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3]">
      <Helmet>
        <title>Create Account — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex flex-wrap">
        <div className="bg-[#12332A] text-[#FAF8F3] flex-1 basis-[300px] min-w-0 px-5 py-9 md:p-16 flex flex-col justify-center gap-4">
          <div className="flex items-center gap-1 min-w-0">
            <BackButton
              fallback={backFallback}
              className="text-[#FAF8F3]"
              onBeforeBack={() => {
                if (step === 'otp') {
                  setStep('form');
                  setErrorMsg(null);
                  setTurnstileToken('');
                  setTurnstileReset((k) => k + 1);
                  return false;
                }
                return true;
              }}
            />
            <Link
              to="/"
              aria-label={settings.business_name}
              className="inline-flex items-center min-w-0 text-[#FAF8F3]"
            >
              <BrandLogo
                logoUrl={settings.logo_url}
                businessName={settings.business_name}
                className="h-9 sm:h-10 w-auto object-contain shrink-0"
                textClassName="font-serif font-semibold leading-none truncate text-[clamp(15px,4.5vw,18px)] sm:text-[24px] text-[#FAF8F3]"
              />
            </Link>
          </div>
          <h1 className="font-serif font-medium text-[clamp(32px,5vw,44px)] leading-tight">
            Verified land in Coimbatore.
          </h1>
          <p className="text-base text-[#C9D3CD] leading-relaxed max-w-[420px]">
            Save lands you like and track every enquiry in one place.
          </p>
        </div>

        <div className="flex-1 basis-[300px] min-w-0 flex items-center justify-center px-4 py-8 md:p-12">
          {step === 'form' ? (
            <form onSubmit={handleSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Create your account
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Takes a minute. Verify your phone to save favourites and send enquiries.
              </p>

              {errorMsg && (
                <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
                  {errorMsg}
                </div>
              )}

              {/* 1. Full name */}
              <label className="text-xs text-[#5E6A64] block">
                Full name
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
                />
              </label>

              {/* 2. Phone number */}
              <label className="text-xs text-[#5E6A64] block">
                Phone number (10-digit Indian mobile)
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  placeholder="9842200000"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
                />
              </label>

              {/* 3. I want to buy / sell */}
              <div className="flex gap-2 bg-[#F2EEE3] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setIntent(ENQUIRY_PURPOSES.BUY)}
                  className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
                    intent === ENQUIRY_PURPOSES.BUY
                      ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                      : 'text-[#5E6A64]'
                  }`}
                >
                  I want to buy
                </button>
                <button
                  type="button"
                  onClick={() => setIntent(ENQUIRY_PURPOSES.SELL)}
                  className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
                    intent === ENQUIRY_PURPOSES.SELL
                      ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                      : 'text-[#5E6A64]'
                  }`}
                >
                  I want to sell
                </button>
              </div>

              {/* 4. Consent checkbox */}
              <label className="text-xs text-[#5E6A64] leading-relaxed flex items-start gap-2.5 min-h-[44px]">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-[18px] h-[18px] shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <Link to="/privacy" className="text-[#12332A] font-semibold">
                    Privacy policy
                  </Link>{' '}
                  and to be contacted about my enquiries. We record which lands you view so we can follow up about them.
                </span>
              </label>

              {/* 5. Turnstile CAPTCHA */}
              <TurnstileWidget
                onVerify={handleTurnstileVerify}
                onExpire={handleTurnstileExpire}
                resetKey={turnstileReset}
              />

              {/* 6. Send OTP button */}
              <button
                type="submit"
                disabled={!canSendOtp}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {sending ? 'Sending OTP...' : cooldown > 0 ? `Wait ${cooldown}s` : 'Send OTP'}
              </button>

              <div className="text-center text-sm text-[#5E6A64]">
                Already have an account?{' '}
                <Link
                  to={`/login${nextPath !== '/account' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
                  className="text-[#12332A] font-semibold"
                >
                  Sign in
                </Link>
              </div>
            </form>
          ) : (
            <OtpVerificationStep
              phoneE164={phoneE164}
              onChangeNumber={() => {
                setStep('form');
                setErrorMsg(null);
                setTurnstileToken('');
                setTurnstileReset((k) => k + 1);
              }}
              onVerified={handleOtpVerified}
              onResend={(tok) => sendOtp(phoneE164, tok)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

