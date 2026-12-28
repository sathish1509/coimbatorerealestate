import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ENQUIRY_PURPOSES, REQUIRE_LOGIN_FOR_SITE } from '@/shared/config/constants';
import { ProtectedRoute } from '@/apps/public/ProtectedRoute';
import {
  AboutPage,
  ContactPage,
  HomePage,
  NotFoundPage,
  PrivacyPage,
} from '@/shared/features/content';
import { PropertiesPage, PropertyDetailsPage } from '@/shared/features/properties';
import { ForgotPasswordPage, LoginPage, SignupPage } from '@/shared/features/customers';

const AccountPage = lazy(() => import('@/shared/features/customers/pages/AccountPage'));

function RouteLoader() {
  return (
    <div className="min-h-dvh bg-[#FAF8F3] flex items-center justify-center text-[#5E6A64] text-base">
      Loading...
    </div>
  );
}

function MaybeProtected({ children }) {
  if (!REQUIRE_LOGIN_FOR_SITE) return children;
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

export function PublicRouter() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        {/* Always open without login */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/contact" element={<ContactPage defaultIntent={ENQUIRY_PURPOSES.BUY} />} />
        <Route path="/privacy" element={<PrivacyPage />} />

        {/* Gated when REQUIRE_LOGIN_FOR_SITE is true; open browsing when false */}
        <Route
          path="/lands"
          element={
            <MaybeProtected>
              <PropertiesPage />
            </MaybeProtected>
          }
        />
        <Route
          path="/lands/:slug"
          element={
            <MaybeProtected>
              <PropertyDetailsPage />
            </MaybeProtected>
          }
        />
        <Route
          path="/sell"
          element={
            <MaybeProtected>
              <ContactPage defaultIntent={ENQUIRY_PURPOSES.SELL} />
            </MaybeProtected>
          }
        />
        <Route
          path="/about"
          element={
            <MaybeProtected>
              <AboutPage />
            </MaybeProtected>
          }
        />

        {/* Always protected customer account routes */}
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
