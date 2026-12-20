import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';

export default function NotFoundPage() {
  const { settings } = useApp();

  return (
    <PageShell className="flex flex-col items-center justify-center px-4 py-20 text-center">
      <Helmet>
        <title>Page Not Found | {settings.business_name}</title>
      </Helmet>
      <h1 className="font-serif text-5xl font-medium text-[#12332A] mb-3">404</h1>
      <p className="text-base text-[#5E6A64] mb-6">
        The page or land listing you are looking for could not be found.
      </p>
      <Link
        to="/"
        className="min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#12332A] text-[#FAF8F3] px-7 py-3 text-sm font-semibold"
      >
        Back to home
      </Link>
    </PageShell>
  );
}

