import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import {
  OTP_RESEND_SECONDS,
  PASSWORD_MIN_LENGTH,
  TURNSTILE_TOKEN_SINGLE_USE,
} from '@/shared/config/timing';
import {
  isValidIndianPhone,
  mapOtpError,
  toE164IndianPhone,
  validatePassword,
} from '@/shared/lib/validators';
import { authService } from '@/shared/services/authService';
import { OtpVerificationStep } from '@/shared/features/customers/components/OtpVerificationStep';
import { PasswordInput } from '@/shared/features/customers/components/PasswordInput';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export default function SignupPage() {
  const { settings, showToast, completePendingAction } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next') || '/lands';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/lands';
  const backFallback = resolveBackFallback(location.pathname);

  const [step, setStep] = useState('form'); // 'form' | 'otp' | 'password'
  const [name, setName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [intent, setIntent] = useState(ENQUIRY_PURPOSES.BUY);
  const [agreed, setAgreed] = useState(false);
  const [phoneE164, setPhoneE164] = useState('');
  const [requestId, setRequestId] = useState('');
  const [completionToken, setCompletionToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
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
    const { requestId: newReqId, error } = await authService.sendOtp(
      targetE164,
      captchaTok,
      'signup'
    );
    setSending(false);
    if (TURNSTILE_TOKEN_SINGLE_USE) {
      setTurnstileToken('');
      setTurnstileReset((k) => k + 1);
    }

    if (error || !newReqId) {
      setErrorMsg(mapOtpError(error));
      return false;
    }

    setRequestId(newReqId);
    setCooldown(OTP_RESEND_SECONDS);
    showToast('If this number is eligible, a verification code has been sent.');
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

  const handleOtpVerified = async (token) => {
    setCompletionToken(token);
    setErrorMsg(null);
    setStep('password');
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    const pwCheck = validatePassword(password);
    if (!pwCheck.ok) {
      setErrorMsg(pwCheck.error);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setCreating(true);
    const { error: signupErr } = await authService.completeSignup({
      completionToken,
      phoneE164,
      password,
      name: name.trim(),
      purpose: intent,
    });

    if (signupErr) {
      setCreating(false);
      setErrorMsg(signupErr.message || 'Unable to create account. Please try again.');
      return;
    }

    const { user: signedInUser, error: loginErr } = await authService.signInWithPassword(
      phoneE164,
      password
    );
    setCreating(false);

    if (loginErr || !signedInUser) {
      showToast('Account created. Please sign in with your password.');
      navigate('/login', { replace: true });
      return;
    }

    const pending = await completePendingAction(signedInUser.id);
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

  const canCreate =
    validatePassword(password).ok && password === confirmPassword && !creating;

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
                if (step === 'otp' || step === 'password') {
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
          {step === 'form' && (
            <form onSubmit={handleSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Create your account
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Verify your mobile number once, then set a password for fast sign-in.
              </p>

              {errorMsg && (
                <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
                  {errorMsg}
                </div>
              )}

              <label className="text-xs text-[#5E6A64] block">
                Full name
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
                />
              </label>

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
                Already have an account?{' '}
                <Link
                  to={`/login${nextPath !== '/lands' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
                  className="text-[#12332A] font-semibold"
                >
                  Log in
                </Link>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <OtpVerificationStep
              phoneE164={phoneE164}
              requestId={requestId}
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

          {step === 'password' && (
            <form onSubmit={handleCreateAccount} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Set your password
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Choose a password of at least {PASSWORD_MIN_LENGTH} characters for{' '}
                <strong className="text-[#1B1F1D]">{phoneE164}</strong>.
              </p>

              {/* Hidden username field so browsers associate and offer to save phone + password */}
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={phoneE164}
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />

              {errorMsg && (
                <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
                  {errorMsg}
                </div>
              )}

              <PasswordInput
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                showStrength
              />

              <PasswordInput
                label="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />

              {confirmPassword && password !== confirmPassword && (
                <p className="text-xs text-[#9A3B2E] -mt-2">Passwords do not match.</p>
              )}

              <button
                type="submit"
                disabled={!canCreate}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {creating ? 'Creating account...' : 'Create account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
