import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { ProtectedRoute } from '@/apps/public/ProtectedRoute';
import {
  AboutPage,
  ContactPage,
  HomePage,
  NotFoundPage,
  PrivacyPage,
} from '@/shared/features/content';
import { PropertiesPage, PropertyDetailsPage } from '@/shared/features/properties';
import { LoginPage, SignupPage } from '@/shared/features/customers';

const AccountPage = lazy(() => import('@/shared/features/customers/pages/AccountPage'));

function RouteLoader() {
  return (
    <div className="min-h-dvh bg-[#FAF8F3] flex items-center justify-center text-[#5E6A64] text-base">
      Loading...
    </div>
  );
}

export function PublicRouter() {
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

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
