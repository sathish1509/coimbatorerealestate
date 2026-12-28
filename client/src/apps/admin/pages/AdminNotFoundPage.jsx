import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { ADMIN_PATHS } from '@/apps/admin/config/adminPaths';

export default function AdminNotFoundPage() {
  const { settings } = useApp();

  return (
    <div className="min-h-dvh bg-[#FAF8F3] text-[#1B1F1D] flex items-center justify-center px-5 py-12">
      <Helmet>
        <title>Page Not Found — Admin — {settings.business_name}</title>
      </Helmet>
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E7E2D6] p-8 text-center flex flex-col items-center gap-4">
        <div className="text-xs font-semibold uppercase tracking-[2px] text-[#9C7B3E]">
          404 · Not found
        </div>
        <h1 className="font-serif text-3xl font-medium text-[#12332A]">
          This admin page does not exist.
        </h1>
        <p className="text-sm text-[#5E6A64] leading-relaxed">
          The link you followed may be outdated or mistyped.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2 w-full">
          <Link
            to={ADMIN_PATHS.DASHBOARD}
            className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm px-6 py-2.5"
          >
            Go to Dashboard
          </Link>
          <Link
            to={ADMIN_PATHS.PROPERTIES}
            className="min-h-[44px] inline-flex items-center justify-center rounded-full border border-[#12332A] text-[#12332A] font-semibold text-sm px-6 py-2.5"
          >
            View Properties
          </Link>
        </div>
      </div>
    </div>
  );
}
