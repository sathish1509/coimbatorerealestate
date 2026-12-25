import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { useAuth } from '@/shared/hooks/useAuth';
import { buildTelLink } from '@/shared/lib/linkBuilders';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';

export function Navbar() {
  const { settings } = useApp();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const backFallback = resolveBackFallback(location.pathname);

  const linkCls = ({ isActive }) =>
    `text-[15px] py-1 border-b-2 transition-colors duration-150 ${
      isActive
        ? 'text-[#12332A] font-semibold border-[#B08D4A]'
        : 'text-[#5E6A64] border-transparent hover:text-[#12332A]'
    }`;

  const mobileLinkCls = ({ isActive }) =>
    `min-h-[44px] flex items-center text-[17px] rounded-lg px-2 transition-colors ${
      isActive ? 'text-[#12332A] font-semibold bg-[#F2EEE3]/70' : 'text-[#5E6A64] hover:text-[#12332A]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E7E2D6]/80">
      <DemoBanner />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          {backFallback !== null && (
            <BackButton fallback={backFallback} className="text-[#12332A]" />
          )}
          <Link
            to="/"
            aria-label={settings.business_name}
            className="flex items-center min-h-[44px] min-w-0 text-[#12332A]"
          >
            <BrandLogo
              logoUrl={settings.logo_url}
              businessName={settings.short_name || settings.business_name}
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
              textClassName="font-serif font-semibold leading-none truncate text-[clamp(13px,4vw,16px)] sm:text-[22px] text-[#12332A]"
              eager
            />
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-7 lg:gap-8">
          <NavLink to="/lands" className={linkCls}>Lands</NavLink>
          <NavLink to="/sell" className={linkCls}>Sell your land</NavLink>
          <NavLink to="/about" className={linkCls}>About</NavLink>
          <NavLink to="/contact" className={linkCls}>Contact</NavLink>
          <NavLink to={user ? '/account' : '/login'} className={linkCls}>
            {user ? 'My account' : 'Sign in'}
          </NavLink>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <a
            href={buildTelLink(settings.phone)}
            className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] px-6 py-2.5 text-sm font-medium hover:bg-[#0D2720] transition-colors"
          >
            Call now
          </a>
        </div>

        <button
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
          className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#12332A]"
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-[#E7E2D6] bg-[#FAF8F3] px-4 pb-6 pt-2 flex flex-col gap-1">
          <NavLink to="/lands" className={mobileLinkCls} onClick={() => setOpen(false)}>
            Lands
          </NavLink>
          <NavLink to="/sell" className={mobileLinkCls} onClick={() => setOpen(false)}>
            Sell your land
          </NavLink>
          <NavLink to="/about" className={mobileLinkCls} onClick={() => setOpen(false)}>
            About
          </NavLink>
          <NavLink to="/contact" className={mobileLinkCls} onClick={() => setOpen(false)}>
            Contact
          </NavLink>
          <NavLink
            to={user ? '/account' : '/login'}
            className={mobileLinkCls}
            onClick={() => setOpen(false)}
          >
            {user ? 'My account' : 'Sign in'}
          </NavLink>
          <a
            href={buildTelLink(settings.phone)}
            className="mt-2 min-h-[44px] w-full inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] text-sm font-semibold px-6 py-3"
          >
            Call now · {settings.phone}
          </a>
        </div>
      )}
    </header>
  );
}

