import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';

export function AdminRoute({ children }) {
  const { user, isAdmin, mfaRequired, loading } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F3] flex items-center justify-center text-[#5E6A64] text-base">
        Verifying admin access...
      </div>
    );
  }

  if (!user || !isAdmin) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (mfaRequired) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/mfa-verify?next=${next}`} replace />;
  }

  return children;
}
