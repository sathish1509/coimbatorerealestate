import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/app/AppProviders';
import { DemoBanner } from '@/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/components/ui/BackButton';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { IS_MOCK_MODE } from '@/config/env';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/authService';

export default function AdminLoginPage() {
  const { settings, showToast } = useApp();
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const backFallback = resolveBackFallback(location.pathname);

  const [email, setEmail] = useState(IS_MOCK_MODE ? 'admin@example.com' : '');
  const [password, setPassword] = useState(IS_MOCK_MODE ? 'admin123' : '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [user, isAdmin, loading, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    const { error } = await authService.adminSignIn(email.trim(), password);
    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message || 'Sign in failed.');
      return;
    }

    showToast('Signed in to Admin Workspace');
    navigate('/admin', { replace: true });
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
            <BackButton fallback={backFallback} className="text-[#12332A]" />
            <Link
              to="/"
              aria-label={settings.business_name}
              className="inline-flex items-center min-w-0 text-[#12332A]"
            >
              <BrandLogo
                logoUrl={settings.logo_url}
                businessName={settings.business_name}
                className="h-9 w-auto object-contain shrink-0"
                textClassName="font-serif font-semibold leading-none truncate text-[18px] sm:text-[22px] text-[#12332A]"
              />
            </Link>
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
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>

          <div className="text-center text-xs text-[#5E6A64]">
            <Link to="/" className="text-[#12332A] font-medium">
              ← Back to public website
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

