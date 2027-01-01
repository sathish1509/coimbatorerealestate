import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { IS_MOCK_MODE, PUBLIC_SITE_URL } from '@/shared/config/env';
import { TURNSTILE_TOKEN_SINGLE_USE } from '@/shared/config/timing';
import { PasswordInput } from '@/shared/features/customers/components/PasswordInput';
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

  const [email, setEmail] = useState(IS_MOCK_MODE ? 'admin@example.com' : '');
  const [password, setPassword] = useState(IS_MOCK_MODE ? 'admin123' : '');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleTurnstileVerify = useCallback((tok) => setTurnstileToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      if (mfaRequired) {
        navigate(`/mfa-verify?next=${encodeURIComponent(safeNext)}`, { replace: true });
      } else {
        navigate(safeNext, { replace: true });
      }
    }
  }, [user, isAdmin, mfaRequired, loading, navigate, safeNext]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!IS_MOCK_MODE && !turnstileToken) {
      setErrorMsg('Please complete the security verification.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const { error } = await authService.adminSignIn(email.trim(), password, turnstileToken);

    if (error) {
      setSubmitting(false);
      if (TURNSTILE_TOKEN_SINGLE_USE) {
        setTurnstileToken('');
        setTurnstileReset((k) => k + 1);
      }
      setErrorMsg(error.message || 'Invalid email or password.');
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

  return (
    <div className="min-h-dvh flex flex-col bg-[#12332A]">
      <Helmet>
        <title>Admin Sign In — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <form
          onSubmit={handleSubmit}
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
            Admin email
            <input
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>

          <PasswordInput
            label="Password / Passkey"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />

          <TurnstileWidget
            onVerify={handleTurnstileVerify}
            onExpire={handleTurnstileExpire}
            resetKey={turnstileReset}
          />

          <button
            type="submit"
            disabled={submitting || !email.trim() || !password || (!IS_MOCK_MODE && !turnstileToken)}
            className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>

          {PUBLIC_SITE_URL && (
            <div className="text-center text-xs text-[#5E6A64]">
              <a href={PUBLIC_SITE_URL} className="text-[#12332A] font-medium hover:underline">
                ← Back to public website
              </a>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
