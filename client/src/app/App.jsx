import React, { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { AppProviders } from '@/app/AppProviders';
import { AppRouter } from '@/app/router';
import { Toast } from '@/components/ui/Toast';
import { ENV_ISSUES, IS_MOCK_MODE } from '@/config/env';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function EnvErrorPage({ issues }) {
  return (
    <main className="min-h-dvh bg-[#FAF8F3] text-[#1B1F1D] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white border border-[#E7E2D6] rounded-2xl p-6 sm:p-8 space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#12332A]">
          Configuration required
        </h1>
        <p className="text-sm text-[#5E6A64] leading-relaxed">
          The application is running in live mode, but one or more required environment variables are
          missing or still set to dummy values:
        </p>
        <ul className="space-y-2 text-sm">
          {issues.map((item) => (
            <li
              key={item.name}
              className="bg-[#F5E1DE]/60 border border-[#E7E2D6] rounded-xl px-3.5 py-2.5"
            >
              <code className="font-semibold text-[#9A3B2E]">{item.name}</code>
              <div className="text-xs text-[#5E6A64] mt-0.5">{item.reason}</div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-[#5E6A64]">
          Update <code>client/.env</code> (or your Cloudflare Pages environment variables) and reload.
        </p>
      </div>
    </main>
  );
}

export default function App() {
  if (!IS_MOCK_MODE && ENV_ISSUES.length > 0) {
    return <EnvErrorPage issues={ENV_ISSUES} />;
  }

  return (
    <AppProviders>
      <BrowserRouter>
        <ScrollToTop />
        <AppRouter />
        <Toast />
      </BrowserRouter>
    </AppProviders>
  );
}
