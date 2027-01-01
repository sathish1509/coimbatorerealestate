import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ExternalLink, LogOut } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { adminAuthService as authService } from '@/apps/admin/services/adminAuthService';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { PUBLIC_SITE_URL } from '@/shared/config/env';
import { ADMIN_BACK_FALLBACKS } from '@/apps/admin/config/adminConstants';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';
import { hasVerifiedTotpFactor } from '@/apps/admin/lib/mfaHelpers';

export function AdminSidebar({ children }) {
  const { settings, showToast, backGuard, clearAdminMemory } = useApp();
  const { isAdmin, mfaStatus, loading: authLoading } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const needsMfaEnrollment =
    isAdmin && !authLoading && !hasVerifiedTotpFactor(mfaStatus?.factors);
  const backFallback = resolveBackFallback(location.pathname, ADMIN_BACK_FALLBACKS, '/dashboard');

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', end: true },
    { to: '/properties', label: 'Properties' },
    { to: '/enquiries', label: 'Enquiries' },
    { to: '/customers', label: 'Customers' },
    { to: '/visits', label: 'Site visits' },
    { to: '/views', label: 'Land views' },
    { to: '/settings', label: 'Settings' },
  ];

  const linkCls = ({ isActive }) =>
    `block px-3.5 py-2.5 rounded-xl text-sm transition-colors duration-150 ${
      isActive
        ? 'bg-[#FAF8F3]/15 text-[#FAF8F3] font-medium shadow-xs'
        : 'text-[#C9D3CD] hover:bg-[#FAF8F3]/6 hover:text-[#FAF8F3]'
    }`;

  const handleLogout = async () => {
    await authService.signOut();
    clearAdminMemory?.();
    showToast('Signed out of Admin');
    navigate('/login');
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3] text-[#1B1F1D]">
      <DemoBanner />
      <div className="flex-1 flex flex-col md:flex-row">
        <aside className="hidden md:flex w-[220px] shrink-0 bg-[#12332A] text-[#C9D3CD] px-5 py-7 flex-col justify-between">
          <div className="flex flex-col gap-1.5">
            <Link
              to="/dashboard"
              aria-label={settings.business_name}
              className="mb-6 inline-flex items-center min-w-0 text-[#FAF8F3]"
            >
              <BrandLogo
                lightBadge
                logoUrl={settings.logo_url}
                businessName={settings.short_name || settings.business_name}
                className="h-8 w-auto object-contain shrink-0"
                textClassName="font-serif font-semibold leading-tight text-lg text-[#FAF8F3]"
                eager
              />
            </Link>
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkCls}>
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="flex flex-col gap-2 border-t border-[#FAF8F3]/15 pt-4 text-xs">
            {PUBLIC_SITE_URL && (
              <a
                href={PUBLIC_SITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 py-2 text-[#C9D3CD] hover:text-[#FAF8F3]"
              >
                <ExternalLink className="w-4 h-4" /> View public site
              </a>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-[#C9D3CD] hover:text-[#FAF8F3] text-left cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="md:hidden bg-[#12332A] text-[#FAF8F3] px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 min-w-0">
              {backFallback !== null && (
                <BackButton
                  fallback={backFallback}
                  onBeforeBack={backGuard}
                  className="text-[#FAF8F3]"
                />
              )}
              <Link
                to="/dashboard"
                aria-label={settings.business_name}
                className="inline-flex items-center min-h-[44px] min-w-0 text-[#FAF8F3]"
              >
                <BrandLogo
                  lightBadge
                  logoUrl={settings.logo_url}
                  businessName={settings.short_name || settings.business_name}
                  className="h-8 w-auto object-contain shrink-0"
                  textClassName="font-serif font-semibold leading-none truncate text-[clamp(13px,4vw,16px)] text-[#FAF8F3]"
                  eager
                />
              </Link>
            </div>
            <button
              type="button"
              aria-label="Toggle admin menu"
              onClick={() => setOpen((v) => !v)}
              className="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center"
            >
              {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </header>

          {open && (
            <div className="md:hidden bg-[#12332A] px-4 pb-4 flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={linkCls}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}
              {PUBLIC_SITE_URL && (
                <a
                  href={PUBLIC_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-3 text-sm text-[#B08D4A]"
                  onClick={() => setOpen(false)}
                >
                  View public site →
                </a>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-3 text-sm text-[#C9D3CD] text-left"
              >
                Sign out
              </button>
            </div>
          )}

          {needsMfaEnrollment && (
            <div
              role="status"
              className="bg-[#F3E9D2] text-[#7A5C1E] border-b border-[#E7E2D6] px-4 sm:px-6 lg:px-10 py-2.5 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                Set up your authenticator now. Admin data is not fully protected until you do.
              </span>
              {location.pathname !== '/settings' && (
                <Link
                  to="/settings"
                  className="font-semibold text-[#12332A] underline shrink-0"
                >
                  Open Settings
                </Link>
              )}
            </div>
          )}

          <main className="flex-1 p-4 sm:p-6 lg:p-10 max-w-6xl w-full min-w-0">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

