import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { OTP_RESEND_SECONDS, TURNSTILE_TOKEN_SINGLE_USE } from '@/shared/config/timing';
import { useAuth } from '@/shared/hooks/useAuth';
import { isValidIndianPhone, mapOtpError, toE164IndianPhone } from '@/shared/lib/validators';
import { authService } from '@/shared/services/authService';
import { OtpVerificationStep } from '@/shared/features/customers/components/OtpVerificationStep';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export default function LoginPage() {
  const { settings, showToast, completePendingAction } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/account';
  const backFallback = resolveBackFallback(location.pathname);

  const [step, setStep] = useState('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneE164, setPhoneE164] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const [verifiedUserId, setVerifiedUserId] = useState(null);
  const [profileName, setProfileName] = useState('');
  const [profilePurpose, setProfilePurpose] = useState(ENQUIRY_PURPOSES.BUY);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (user && step === 'phone') {
      navigate(nextPath, { replace: true });
    }
  }, [user, step, nextPath, navigate]);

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

  const handleSendSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isValidIndianPhone(phoneInput)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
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

  const finishAndRedirect = async (userId) => {
    const pending = await completePendingAction(userId);
    showToast(pending.completed && pending.message ? pending.message : 'Signed in successfully');
    navigate(pending.returnTo || nextPath, { replace: true });
  };

  const handleOtpVerified = async (userId) => {
    const { data: profile } = await authService.getCustomerProfile(userId);
    if (!profile || !profile.name?.trim()) {
      setVerifiedUserId(userId);
      setStep('complete-profile');
      return;
    }
    await finishAndRedirect(userId);
  };

  const handleSaveMissingProfile = async (e) => {
    e.preventDefault();
    if (!verifiedUserId || !profileName.trim()) return;
    setSavingProfile(true);
    const { error } = await authService.upsertCustomerProfile({
      id: verifiedUserId,
      name: profileName.trim(),
      phone: phoneE164,
      purpose: profilePurpose,
    });
    setSavingProfile(false);
    if (error) {
      setErrorMsg('Could not save your profile. Please try again.');
      return;
    }
    await finishAndRedirect(verifiedUserId);
  };

  const canSendOtp =
    isValidIndianPhone(phoneInput) && Boolean(turnstileToken) && !sending && cooldown === 0;

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3]">
      <Helmet>
        <title>Sign in — {settings.business_name}</title>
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
                  setStep('phone');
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
          {step === 'phone' && (
            <form onSubmit={handleSendSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Welcome back
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Sign in with your mobile number to see your saved lands and enquiries.
              </p>

              {errorMsg && (
                <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
                  {errorMsg}
                </div>
              )}

              <label className="text-xs text-[#5E6A64] block">
                Phone number (10-digit Indian mobile)
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="9842200000"
                  className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
                />
              </label>

              <TurnstileWidget
                onVerify={handleTurnstileVerify}
                onExpire={handleTurnstileExpire}
                resetKey={turnstileReset}
              />

              <button
                type="submit"
                disabled={!canSendOtp}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {sending ? 'Sending OTP...' : cooldown > 0 ? `Wait ${cooldown}s` : 'Send OTP'}
              </button>

              <div className="text-center text-sm text-[#5E6A64]">
                New here?{' '}
                <Link
                  to={`/signup${nextPath !== '/account' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
                  className="text-[#12332A] font-semibold"
                >
                  Create account
                </Link>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <OtpVerificationStep
              phoneE164={phoneE164}
              onChangeNumber={() => {
                setStep('phone');
                setErrorMsg(null);
                setTurnstileToken('');
                setTurnstileReset((k) => k + 1);
              }}
              onVerified={handleOtpVerified}
              onResend={(tok) => sendOtp(phoneE164, tok)}
            />
          )}

          {step === 'complete-profile' && (
            <form onSubmit={handleSaveMissingProfile} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight">
                One last step
              </h1>
              <p className="text-sm text-[#5E6A64]">
                Tell us your name so Sathish knows who to reach out to.
              </p>

              <div className="flex gap-2 bg-[#F2EEE3] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setProfilePurpose(ENQUIRY_PURPOSES.BUY)}
                  className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
                    profilePurpose === ENQUIRY_PURPOSES.BUY
                      ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                      : 'text-[#5E6A64]'
                  }`}
                >
                  I want to buy
                </button>
                <button
                  type="button"
                  onClick={() => setProfilePurpose(ENQUIRY_PURPOSES.SELL)}
                  className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
                    profilePurpose === ENQUIRY_PURPOSES.SELL
                      ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                      : 'text-[#5E6A64]'
                  }`}
                >
                  I want to sell
                </button>
              </div>

              <label className="text-xs text-[#5E6A64] block">
                Full name
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
                />
              </label>

              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Continue'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

