import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { IS_MOCK_MODE } from '@/shared/config/env';
import { SIGNIN_MAX_ATTEMPTS_UI, TURNSTILE_TOKEN_SINGLE_USE } from '@/shared/config/timing';
import { useAuth } from '@/shared/hooks/useAuth';
import { isValidIndianPhone, toE164IndianPhone } from '@/shared/lib/validators';
import { authService, GENERIC_SIGNIN_ERROR } from '@/shared/services/authService';
import { PasswordInput } from '@/shared/features/customers/components/PasswordInput';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export default function LoginPage() {
  const { settings, showToast, completePendingAction } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next') || '/lands';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/lands';
  const backFallback = resolveBackFallback(location.pathname);

  const [phoneInput, setPhoneInput] = useState('');
  const [password, setPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (user) {
      navigate(nextPath, { replace: true });
    }
  }, [user, nextPath, navigate]);

  const handleTurnstileVerify = useCallback((tok) => setTurnstileToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidIndianPhone(phoneInput)) {
      setErrorMsg(GENERIC_SIGNIN_ERROR);
      return;
    }
    if (!password) {
      setErrorMsg(GENERIC_SIGNIN_ERROR);
      return;
    }
    if (!IS_MOCK_MODE && !turnstileToken) {
      setErrorMsg('Please confirm you are not a robot and try again.');
      return;
    }

    setSubmitting(true);
    const e164 = toE164IndianPhone(phoneInput);
    const { user: signedInUser, error } = await authService.signInWithPassword(
      e164,
      password,
      turnstileToken
    );
    setSubmitting(false);

    if (TURNSTILE_TOKEN_SINGLE_USE) {
      setTurnstileToken('');
      setTurnstileReset((k) => k + 1);
    }

    if (error || !signedInUser) {
      setFailedAttempts((n) => n + 1);
      setErrorMsg(GENERIC_SIGNIN_ERROR);
      return;
    }

    setFailedAttempts(0);
    const pending = await completePendingAction(signedInUser.id);
    showToast(pending.completed && pending.message ? pending.message : 'Signed in successfully');
    navigate(pending.returnTo || nextPath, { replace: true });
  };

  const canSubmit =
    isValidIndianPhone(phoneInput) &&
    password.length > 0 &&
    (IS_MOCK_MODE || Boolean(turnstileToken)) &&
    !submitting;

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3]">
      <Helmet>
        <title>Log in — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex flex-wrap">
        <div className="bg-[#12332A] text-[#FAF8F3] flex-1 basis-[300px] min-w-0 px-5 py-9 md:p-16 flex flex-col justify-center gap-4">
          <div className="flex items-center gap-1 min-w-0">
            <BackButton fallback={backFallback} className="text-[#FAF8F3]" />
            <Link
              to="/"
              aria-label={settings.business_name}
              className="inline-flex items-center min-w-0 text-[#FAF8F3]"
            >
              <BrandLogo
                lightBadge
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
            Log in with your mobile number and password to view available lands and enquiries.
          </p>
        </div>

        <div className="flex-1 basis-[300px] min-w-0 flex items-center justify-center px-4 py-8 md:p-12">
          <form onSubmit={handleSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
            <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
              Welcome back
            </h1>
            <p className="text-sm text-[#5E6A64] leading-relaxed">
              Log in using your 10-digit mobile number and password.
            </p>

            {errorMsg && (
              <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
                {errorMsg}
              </div>
            )}

            {failedAttempts >= SIGNIN_MAX_ATTEMPTS_UI && (
              <div className="bg-[#F3E9D2] text-[#7A5C1E] px-3.5 py-2.5 rounded-xl text-xs">
                Having trouble signing in? Use{' '}
                <Link to="/forgot-password" className="font-semibold underline">
                  Forgot password
                </Link>{' '}
                to reset it with an OTP.
              </div>
            )}

            <label className="text-xs text-[#5E6A64] block">
              Phone number
              <div className="mt-1 flex rounded-xl border border-[#D8D2C3] bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#12332A]/20 focus-within:border-[#12332A]">
                <span className="inline-flex items-center px-3.5 py-3.5 bg-[#F2EEE3] border-r border-[#D8D2C3] text-base font-medium text-[#1B1F1D] select-none shrink-0">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="username"
                  maxLength={10}
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9842200000"
                  className="block w-full px-3.5 py-3.5 bg-white text-base text-[#1B1F1D] focus:outline-none"
                />
              </div>
            </label>

            <PasswordInput
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />

            <div className="text-right -mt-2">
              <Link to="/forgot-password" className="text-xs text-[#12332A] font-semibold hover:underline">
                Forgot password?
              </Link>
            </div>

            <TurnstileWidget
              onVerify={handleTurnstileVerify}
              onExpire={handleTurnstileExpire}
              resetKey={turnstileReset}
            />

            <button
              type="submit"
              disabled={!canSubmit}
              className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Logging in...' : 'Log in'}
            </button>

            <div className="text-center text-sm text-[#5E6A64]">
              New here?{' '}
              <Link
                to={`/signup${nextPath !== '/lands' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
                className="text-[#12332A] font-semibold"
              >
                Sign up
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
