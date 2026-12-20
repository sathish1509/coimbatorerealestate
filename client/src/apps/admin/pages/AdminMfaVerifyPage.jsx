import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';
import { adminAuthService } from '@/apps/admin/services/adminAuthService';

export default function AdminMfaVerifyPage() {
  const { settings, showToast } = useApp();
  const { user, isAdmin, mfaStatus, mfaRequired, refreshMfa, loading } = useAdminAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';
  const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/dashboard';

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (loading) return;
    if (!user || !isAdmin) {
      navigate('/login', { replace: true });
      return;
    }
    if (!mfaRequired) {
      navigate(safeNext, { replace: true });
    }
  }, [loading, user, isAdmin, mfaRequired, navigate, safeNext]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const factorId = mfaStatus.factors?.find(
      (f) => f.factor_type === 'totp' && f.status === 'verified'
    )?.id;
    if (!factorId) {
      setErrorMsg('No TOTP factor found for this account.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const { error } = await adminAuthService.verifyTotpChallenge(factorId, code);
    if (error) {
      setSubmitting(false);
      setErrorMsg(error.message || 'Invalid verification code.');
      return;
    }
    await refreshMfa();
    setSubmitting(false);
    showToast('Two-factor verification complete');
    navigate(safeNext, { replace: true });
  };

  const handleSignOut = async () => {
    await adminAuthService.signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#12332A]">
      <Helmet>
        <title>Two-Factor Verification — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <form
          onSubmit={handleSubmit}
          className="bg-[#FAF8F3] rounded-[20px] p-7 sm:p-10 w-full max-w-[400px] flex flex-col gap-4"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo
              logoUrl={settings.logo_url}
              businessName={settings.business_name}
              className="h-9 w-auto object-contain shrink-0"
              textClassName="font-serif font-semibold leading-none truncate text-[18px] sm:text-[22px] text-[#12332A]"
            />
          </div>
          <div className="text-sm text-[#5E6A64] -mt-1">
            Enter the 6-digit code from your authenticator app to continue.
          </div>

          {errorMsg && (
            <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-2.5 rounded-xl text-sm">
              {errorMsg}
            </div>
          )}

          <label className="text-xs text-[#5E6A64] block">
            Authenticator code
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base tracking-[0.25em] text-center font-mono"
            />
          </label>

          <button
            type="submit"
            disabled={submitting || code.length !== 6}
            className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Verifying...' : 'Verify & continue'}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="text-center text-xs text-[#5E6A64] hover:text-[#12332A] cursor-pointer"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

