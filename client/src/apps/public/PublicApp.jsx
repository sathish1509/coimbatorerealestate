import React, { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { PublicProviders } from '@/apps/public/PublicProviders';
import { PublicRouter } from '@/apps/public/router';
import { EnvErrorPage } from '@/shared/components/layout/EnvErrorPage';
import { Toast } from '@/shared/components/ui/Toast';
import { ENV_ISSUES, IS_MOCK_MODE } from '@/shared/config/env';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function PublicApp() {
  if (!IS_MOCK_MODE && ENV_ISSUES.length > 0) {
    return <EnvErrorPage issues={ENV_ISSUES} />;
  }

  return (
    <PublicProviders>
      <BrowserRouter>
        <ScrollToTop />
        <PublicRouter />
        <Toast />
      </BrowserRouter>
    </PublicProviders>
  );
}
