import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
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

export default function ForgotPasswordPage() {
  const { settings, showToast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const backFallback = resolveBackFallback(location.pathname);

  const [step, setStep] = useState('phone'); // 'phone' | 'otp' | 'password'
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneE164, setPhoneE164] = useState('');
  const [requestId, setRequestId] = useState('');
  const [completionToken, setCompletionToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [resetting, setResetting] = useState(false);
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
      'reset'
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
    // Identical message whether or not an account exists (anti-enumeration)
    showToast('If an account exists for this number, a verification code has been sent.');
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

  const handleOtpVerified = async (token) => {
    setCompletionToken(token);
    setErrorMsg(null);
    setStep('password');
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.ok) {
      setErrorMsg(pwCheck.error);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setResetting(true);
    const { error } = await authService.resetPassword({
      completionToken,
      phoneE164,
      newPassword,
    });
    if (error) {
      setResetting(false);
      setErrorMsg(error.message || 'Unable to reset password. Please try again.');
      return;
    }

    const { user: signedInUser } = await authService.signInWithPassword(phoneE164, newPassword);
    setResetting(false);
    if (signedInUser) {
      showToast('Password updated and signed in');
      navigate('/lands', { replace: true });
    } else {
      showToast('Password updated. Please log in with your new password.');
      navigate('/login', { replace: true });
    }
  };

  const canSend =
    isValidIndianPhone(phoneInput) && Boolean(turnstileToken) && !sending && cooldown === 0;
  const canReset =
    validatePassword(newPassword).ok && newPassword === confirmPassword && !resetting;

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3]">
      <Helmet>
        <title>Reset Password — {settings.business_name}</title>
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
            Reset your password.
          </h1>
          <p className="text-base text-[#C9D3CD] leading-relaxed max-w-[420px]">
            Verify your mobile number to set a new password and sign back in safely.
          </p>
        </div>

        <div className="flex-1 basis-[300px] min-w-0 flex items-center justify-center px-4 py-8 md:p-12">
          {step === 'phone' && (
            <form onSubmit={handleSendSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Forgot password
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Enter your 10-digit mobile number. If an account exists, we will send a verification code.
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
                disabled={!canSend}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {sending ? 'Sending OTP...' : cooldown > 0 ? `Wait ${cooldown}s` : 'Send OTP'}
              </button>

              <div className="text-center text-sm text-[#5E6A64]">
                Remember your password?{' '}
                <Link to="/login" className="text-[#12332A] font-semibold">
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
                setStep('phone');
                setErrorMsg(null);
                setTurnstileToken('');
                setTurnstileReset((k) => k + 1);
              }}
              onVerified={handleOtpVerified}
              onResend={(tok) => sendOtp(phoneE164, tok)}
            />
          )}

          {step === 'password' && (
            <form onSubmit={handleResetSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Set new password
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Choose a new password of at least {PASSWORD_MIN_LENGTH} characters. Other active sessions will be signed out.
              </p>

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
                label="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                showStrength
              />

              <PasswordInput
                label="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />

              {confirmPassword && newPassword !== confirmPassword && (
                <p className="text-xs text-[#9A3B2E] -mt-2">Passwords do not match.</p>
              )}

              <button
                type="submit"
                disabled={!canReset}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {resetting ? 'Updating...' : 'Update password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
