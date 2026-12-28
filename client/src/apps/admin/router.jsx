import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminRoute } from '@/apps/admin/AdminRoute';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';

const AdminLoginPage = lazy(() => import('@/apps/admin/pages/AdminLoginPage'));
const AdminMfaVerifyPage = lazy(() => import('@/apps/admin/pages/AdminMfaVerifyPage'));
const AdminDashboardPage = lazy(() => import('@/apps/admin/pages/AdminDashboardPage'));
const AdminPropertiesPage = lazy(() => import('@/apps/admin/pages/AdminPropertiesPage'));
const AdminAddPropertyPage = lazy(() => import('@/apps/admin/pages/AdminAddPropertyPage'));
const AdminEnquiriesPage = lazy(() => import('@/apps/admin/pages/AdminEnquiriesPage'));
const AdminVisitsPage = lazy(() => import('@/apps/admin/pages/AdminVisitsPage'));
const AdminViewsPage = lazy(() => import('@/apps/admin/pages/AdminViewsPage'));
const AdminCustomersPage = lazy(() => import('@/apps/admin/pages/AdminCustomersPage'));
const AdminSettingsPage = lazy(() => import('@/apps/admin/pages/AdminSettingsPage'));
const AdminNotFoundPage = lazy(() => import('@/apps/admin/pages/AdminNotFoundPage'));

function RouteLoader() {
  return (
    <div className="min-h-dvh bg-[#FAF8F3] flex items-center justify-center text-[#5E6A64] text-base">
      Loading...
    </div>
  );
}

function RootRedirect() {
  const { user, isAdmin, loading } = useAdminAuth();
  if (loading) return <RouteLoader />;
  return <Navigate to={user && isAdmin ? '/dashboard' : '/login'} replace />;
}

export function AdminRouter() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<AdminLoginPage />} />
        <Route path="/mfa-verify" element={<AdminMfaVerifyPage />} />
        <Route
          path="/dashboard"
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path="/properties"
          element={
            <AdminRoute>
              <AdminPropertiesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/properties/new"
          element={
            <AdminRoute>
              <AdminAddPropertyPage />
            </AdminRoute>
          }
        />
        <Route
          path="/properties/:id"
          element={
            <AdminRoute>
              <AdminAddPropertyPage />
            </AdminRoute>
          }
        />
        <Route
          path="/properties/:id/edit"
          element={
            <AdminRoute>
              <AdminAddPropertyPage />
            </AdminRoute>
          }
        />
        <Route
          path="/enquiries"
          element={
            <AdminRoute>
              <AdminEnquiriesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/customers"
          element={
            <AdminRoute>
              <AdminCustomersPage />
            </AdminRoute>
          }
        />
        <Route
          path="/visits"
          element={
            <AdminRoute>
              <AdminVisitsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/views"
          element={
            <AdminRoute>
              <AdminViewsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <AdminRoute>
              <AdminSettingsPage />
            </AdminRoute>
          }
        />
        <Route path="*" element={<AdminNotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

