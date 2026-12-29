import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { IS_MOCK_MODE, PUBLIC_SITE_URL } from '@/shared/config/env';
import { OTP_RESEND_SECONDS } from '@/shared/config/timing';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';
import { ADMIN_BACK_FALLBACKS } from '@/apps/admin/config/adminConstants';
import { useAdminAuth as useAuth } from '@/apps/admin/hooks/useAdminAuth';
import { adminAuthService as authService } from '@/apps/admin/services/adminAuthService';

export default function AdminLoginPage() {
  const { settings, showToast } = useApp();
  const { user, isAdmin, mfaRequired, refreshMfa, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const backFallback = resolveBackFallback(location.pathname, ADMIN_BACK_FALLBACKS, '/dashboard');

  const rawNext = searchParams.get('next') || '/dashboard';
  const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard';

  const [step, setStep] = useState('credentials'); // 'credentials' | 'email-otp'
  const [email, setEmail] = useState(IS_MOCK_MODE ? 'admin@example.com' : '');
  const [password, setPassword] = useState(IS_MOCK_MODE ? 'admin123' : '');
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleTurnstileVerify = useCallback((tok) => setTurnstileToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (!loading && user && isAdmin && step === 'credentials') {
      if (mfaRequired) {
        navigate(`/mfa-verify?next=${encodeURIComponent(safeNext)}`, { replace: true });
      } else {
        navigate(safeNext, { replace: true });
      }
    }
  }, [user, isAdmin, mfaRequired, loading, navigate, safeNext, step]);

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    if (!IS_MOCK_MODE && !turnstileToken) {
      setErrorMsg('Please complete the security verification.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await authService.adminSignIn(email.trim(), password, turnstileToken);
    setSubmitting(false);

    if (res.error) {
      setTurnstileToken('');
      setTurnstileReset((k) => k + 1);
      setErrorMsg(res.error.message || 'Invalid email or password.');
      return;
    }

    if (res.emailOtpRequired) {
      setEmail(res.email || email.trim());
      setPassword('');
      setOtpCode('');
      setCountdown(OTP_RESEND_SECONDS);
      setStep('email-otp');
      showToast('Verification code sent to your admin email');
      return;
    }

    const mfa = await refreshMfa();
    const needsMfa = mfa.nextLevel === 'aal2' && mfa.currentLevel !== 'aal2';
    if (needsMfa) {
      navigate(`/mfa-verify?next=${encodeURIComponent(safeNext)}`, { replace: true });
      return;
    }
    showToast('Signed in to Admin Workspace');
    navigate(safeNext, { replace: true });
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    const cleaned = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setErrorMsg('Please enter the 6-digit code sent to your email.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const { user: verifiedUser, error } = await authService.verifyAdminEmailOtp(email, cleaned);

    if (error || !verifiedUser) {
      setSubmitting(false);
      setErrorMsg(error?.message || 'Invalid or expired code.');
      return;
    }

    const mfa = await refreshMfa();
    setSubmitting(false);
    const needsMfa = mfa.nextLevel === 'aal2' && mfa.currentLevel !== 'aal2';
    if (needsMfa) {
      navigate(`/mfa-verify?next=${encodeURIComponent(safeNext)}`, { replace: true });
      return;
    }

    showToast('Signed in to Admin Workspace');
    navigate(safeNext, { replace: true });
  };

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setErrorMsg(null);
    const { error } = await authService.resendAdminEmailOtp(email);
    setResending(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setCountdown(OTP_RESEND_SECONDS);
    showToast('New code sent to your email');
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#12332A]">
      <Helmet>
        <title>Admin Sign In — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        {step === 'credentials' ? (
          <form
            onSubmit={handleCredentialsSubmit}
            className="bg-[#FAF8F3] rounded-[20px] p-7 sm:p-10 w-full max-w-[400px] flex flex-col gap-4"
          >
            <div className="flex items-center gap-2 min-w-0">
              {backFallback !== null && (
                <BackButton fallback={backFallback} className="text-[#12332A]" />
              )}
              <div className="inline-flex items-center min-w-0 text-[#12332A]">
                <BrandLogo
                  logoUrl={settings.logo_url}
                  businessName={settings.business_name}
                  className="h-9 w-auto object-contain shrink-0"
                  textClassName="font-serif font-semibold leading-none truncate text-[18px] sm:text-[22px] text-[#12332A]"
                />
              </div>
            </div>
            <div className="text-sm text-[#5E6A64] -mt-2">Admin sign in</div>

            {errorMsg && (
              <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-2.5 rounded-xl text-sm">
                {errorMsg}
              </div>
            )}

            <label className="text-xs text-[#5E6A64] block">
              Email
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>

            <label className="text-xs text-[#5E6A64] block">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
              disabled={submitting || (!IS_MOCK_MODE && !turnstileToken)}
              className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Sending email code...' : 'Continue'}
            </button>

            {PUBLIC_SITE_URL && (
              <div className="text-center text-xs text-[#5E6A64]">
                <a href={PUBLIC_SITE_URL} className="text-[#12332A] font-medium hover:underline">
                  ← Back to public website
                </a>
              </div>
            )}
          </form>
        ) : (
          <form
            onSubmit={handleOtpSubmit}
            className="bg-[#FAF8F3] rounded-[20px] p-7 sm:p-10 w-full max-w-[400px] flex flex-col gap-4"
          >
            <div className="inline-flex items-center min-w-0 text-[#12332A]">
              <BrandLogo
                logoUrl={settings.logo_url}
                businessName={settings.business_name}
                className="h-9 w-auto object-contain shrink-0"
                textClassName="font-serif font-semibold leading-none truncate text-[18px] sm:text-[22px] text-[#12332A]"
              />
            </div>
            <div className="space-y-1">
              <h1 className="font-serif text-2xl font-medium text-[#1B1F1D]">Enter email code</h1>
              <p className="text-xs text-[#5E6A64] leading-relaxed">
                We sent a 6-digit verification code to <strong className="text-[#1B1F1D]">{email}</strong>.
                {IS_MOCK_MODE && (
                  <span className="block mt-1 text-[#7A5C1E] bg-[#F3E9D2] px-2 py-1 rounded">
                    Demo mode: enter <strong>123456</strong>
                  </span>
                )}
              </p>
            </div>

            {errorMsg && (
              <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-2.5 rounded-xl text-sm">
                {errorMsg}
              </div>
            )}

            <label className="text-xs text-[#5E6A64] block">
              6-digit code
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                placeholder="••••••"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="mt-1 block w-full px-4 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-2xl font-semibold tracking-[0.4em] text-center"
              />
            </label>

            <button
              type="submit"
              disabled={submitting || otpCode.length !== 6}
              className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Verifying...' : 'Verify & sign in'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={handleResend}
                disabled={countdown > 0 || resending}
                className={`min-h-[40px] font-semibold ${
                  countdown > 0 || resending ? 'text-[#5E6A64]' : 'text-[#12332A] cursor-pointer'
                }`}
              >
                {countdown > 0 ? `Resend in ${countdown}s` : resending ? 'Sending...' : 'Resend code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setErrorMsg(null);
                  setOtpCode('');
                  setTurnstileToken('');
                  setTurnstileReset((k) => k + 1);
                }}
                className="min-h-[40px] text-[#5E6A64] hover:text-[#12332A] font-medium cursor-pointer"
              >
                Change account
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
