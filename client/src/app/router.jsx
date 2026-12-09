import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ENQUIRY_PURPOSES } from '@/config/constants';
import { AdminRoute } from '@/app/AdminRoute';
import { ProtectedRoute } from '@/app/ProtectedRoute';
import {
  AboutPage,
  ContactPage,
  HomePage,
  NotFoundPage,
  PrivacyPage,
} from '@/features/content';
import { PropertiesPage, PropertyDetailsPage } from '@/features/properties';
import { LoginPage, SignupPage } from '@/features/customers';

// Lazy-loaded account & admin chunks so guests never download admin code
const AccountPage = lazy(() => import('@/features/customers/pages/AccountPage'));
const AdminLoginPage = lazy(() => import('@/features/admin/pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('@/features/admin/pages/AdminDashboardPage'));
const AdminPropertiesPage = lazy(() => import('@/features/admin/pages/AdminPropertiesPage'));
const AdminAddPropertyPage = lazy(() => import('@/features/admin/pages/AdminAddPropertyPage'));
const AdminEnquiriesPage = lazy(() => import('@/features/admin/pages/AdminEnquiriesPage'));
const AdminVisitsPage = lazy(() => import('@/features/admin/pages/AdminVisitsPage'));
const AdminViewsPage = lazy(() => import('@/features/admin/pages/AdminViewsPage'));
const AdminCustomersPage = lazy(() => import('@/features/admin/pages/AdminCustomersPage'));
const AdminSettingsPage = lazy(() => import('@/features/admin/pages/AdminSettingsPage'));

function RouteLoader() {
  return (
    <div className="min-h-dvh bg-[#FAF8F3] flex items-center justify-center text-[#5E6A64] text-base">
      Loading...
    </div>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        {/* Public Storefront */}
        <Route path="/" element={<HomePage />} />
        <Route path="/lands" element={<PropertiesPage />} />
        <Route path="/lands/:slug" element={<PropertyDetailsPage />} />
        <Route path="/sell" element={<ContactPage defaultIntent={ENQUIRY_PURPOSES.SELL} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage defaultIntent={ENQUIRY_PURPOSES.BUY} />} />
        <Route path="/privacy" element={<PrivacyPage />} />

        {/* Customer Auth & Account */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountPage defaultTab="enquiries" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/saved"
          element={
            <ProtectedRoute>
              <AccountPage defaultTab="saved" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account/profile"
          element={
            <ProtectedRoute>
              <AccountPage defaultTab="profile" />
            </ProtectedRoute>
          }
        />

        {/* Isolated Admin Area (lazy-loaded) */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/properties"
          element={
            <AdminRoute>
              <AdminPropertiesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/properties/new"
          element={
            <AdminRoute>
              <AdminAddPropertyPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/properties/:id/edit"
          element={
            <AdminRoute>
              <AdminAddPropertyPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/enquiries"
          element={
            <AdminRoute>
              <AdminEnquiriesPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/visits"
          element={
            <AdminRoute>
              <AdminVisitsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/views"
          element={
            <AdminRoute>
              <AdminViewsPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/customers"
          element={
            <AdminRoute>
              <AdminCustomersPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <AdminRoute>
              <AdminSettingsPage />
            </AdminRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

