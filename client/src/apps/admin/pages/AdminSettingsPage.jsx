import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { AdminSidebar } from '@/apps/admin/components/AdminSidebar';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { DEFAULT_LOGO_URL } from '@/shared/config/business';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';
import { adminAuthService } from '@/apps/admin/services/adminAuthService';
import { adminPropertyService as propertyService } from '@/apps/admin/services/adminPropertyService';

export default function AdminSettingsPage() {
  const { settings, updateBusinessSettings, showToast, beginUpload, endUpload } = useApp();
  const { user, mfaStatus, refreshMfa } = useAdminAuth();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [sendingTestCode, setSendingTestCode] = useState(false);

  const [enrollData, setEnrollData] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateBusinessSettings(form);
    setSaving(false);
  };

  const handleUpload = async (files, field) => {
    if (!files || !files[0]) return;
    beginUpload?.();
    try {
      const res =
        field === 'logo_url'
          ? await propertyService.uploadBrandLogo(files[0])
          : await propertyService.uploadCompressedPhoto(files[0]);
      if (res.error || !res.image_url) {
        showToast(res.error?.message || 'Image upload failed');
        return;
      }
      setForm((prev) => ({ ...prev, [field]: res.image_url }));
      showToast('Image uploaded (click Save changes to apply)');
    } finally {
      endUpload?.();
    }
  };

  const activeFactor =
    mfaStatus.factors?.find((f) => f.factor_type === 'totp' && f.status === 'verified') || null;

  const handleStartEnroll = async () => {
    setMfaBusy(true);
    const { id, totp, error } = await adminAuthService.enrollTotp();
    setMfaBusy(false);
    if (error || !id) {
      showToast(error?.message || 'Could not start MFA enrollment');
      return;
    }
    setEnrollData({ factorId: id, ...totp });
    setMfaCode('');
  };

  const handleVerifyEnroll = async () => {
    if (!enrollData?.factorId) return;
    setMfaBusy(true);
    const { error } = await adminAuthService.verifyTotpEnrollment(enrollData.factorId, mfaCode);
    setMfaBusy(false);
    if (error) {
      showToast(error.message || 'Invalid verification code');
      return;
    }
    setEnrollData(null);
    setMfaCode('');
    await refreshMfa();
    showToast('Two-factor authentication enabled');
  };

  const handleDisableMfa = async () => {
    if (!activeFactor?.id) return;
    setMfaBusy(true);
    const { error } = await adminAuthService.unenrollTotp(activeFactor.id);
    setMfaBusy(false);
    if (error) {
      showToast(error.message || 'Could not disable MFA');
      return;
    }
    await refreshMfa();
    showToast('Two-factor authentication disabled');
  };

  return (
    <AdminSidebar>
      <Helmet>
        <title>Admin Settings — {settings.business_name}</title>
      </Helmet>

      <form onSubmit={handleSave} className="flex flex-col gap-6 max-w-[760px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif font-medium text-3xl sm:text-4xl text-[#1B1F1D]">Settings</h1>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-full bg-[#B08D4A] text-[#12332A] px-6 py-2.5 text-sm font-semibold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold">Business</h2>
          <label className="text-xs text-[#5E6A64] block">
            Business name
            <input
              type="text"
              value={form.business_name}
              onChange={(e) => setForm({ ...form, business_name: e.target.value })}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
          <label className="text-xs text-[#5E6A64] block">
            Short name (for tight header/sidebar spaces)
            <input
              type="text"
              value={form.short_name || ''}
              onChange={(e) => setForm({ ...form, short_name: e.target.value })}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
          <label className="text-xs text-[#5E6A64] block">
            Tagline
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
          <div className="border border-[#E7E2D6] rounded-2xl p-4 bg-[#FAF8F3] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white border border-[#E7E2D6] flex items-center justify-center p-1.5 shrink-0">
                <BrandLogo
                  logoUrl={form.logo_url}
                  businessName={form.business_name}
                  className="h-9 w-auto object-contain"
                />
              </div>
              <div className="text-xs text-[#5E6A64]">
                <div className="font-semibold text-[#1B1F1D]">Current logo</div>
                <div>
                  {form.logo_url && form.logo_url !== DEFAULT_LOGO_URL
                    ? 'Custom uploaded logo'
                    : 'Default brand logo (/brand/logo.png)'}
                </div>
              </div>
            </div>
            {form.logo_url && form.logo_url !== DEFAULT_LOGO_URL && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, logo_url: DEFAULT_LOGO_URL }))}
                className="hidden md:inline-flex text-xs font-semibold text-[#12332A] underline cursor-pointer"
              >
                Reset to default
              </button>
            )}
          </div>

          <div className="md:hidden text-xs text-[#5E6A64] bg-[#FAF8F3] border border-[#E7E2D6] rounded-xl p-3 text-center">
            Please use a laptop to upload or replace the logo.
          </div>

          <label className="hidden md:block border-2 border-dashed border-[#B9B19C] rounded-2xl p-6 text-center text-sm text-[#5E6A64] cursor-pointer">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files, 'logo_url')}
            />
            Replace logo (PNG, JPG, WebP or SVG, max 1 MB)
          </label>
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold">Contact details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs text-[#5E6A64] block">
              Phone
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              WhatsApp number
              <input
                type="tel"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Email
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>
            <label className="text-xs text-[#5E6A64] block">
              Opening hours
              <input
                type="text"
                value={form.opening_hours}
                onChange={(e) => setForm({ ...form, opening_hours: e.target.value })}
                className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
              />
            </label>
          </div>
          <label className="text-xs text-[#5E6A64] block">
            Address
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold">About page</h2>
          <label className="text-xs text-[#5E6A64] block">
            Your story
            <textarea
              rows={3}
              value={form.about_story}
              onChange={(e) => setForm({ ...form, about_story: e.target.value })}
              className="mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base"
            />
          </label>
          <label className="border-2 border-dashed border-[#B9B19C] rounded-2xl p-6 text-center text-sm text-[#5E6A64] block cursor-pointer">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files, 'about_photo_url')}
            />
            {form.about_photo_url ? 'Photo uploaded (click to replace)' : 'Upload your photo'}
          </label>
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold">Email verification (6-digit code)</h2>
              <p className="text-xs text-[#5E6A64] mt-1">
                Every time you sign in to the admin workspace, a 6-digit verification code is sent to{' '}
                <strong className="text-[#1B1F1D]">{user?.email || 'your admin email'}</strong> after your password is checked.
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#E5F2EB] text-[#12332A]">
              Active
            </span>
          </div>
          {user?.email && (
            <button
              type="button"
              disabled={sendingTestCode}
              onClick={async () => {
                setSendingTestCode(true);
                const { error } = await adminAuthService.resendAdminEmailOtp(user.email);
                setSendingTestCode(false);
                showToast(
                  error
                    ? error.message || 'Could not send test code.'
                    : `Test verification code sent to ${user.email}`
                );
              }}
              className="min-h-[44px] rounded-full border border-[#12332A] text-[#12332A] px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-60 hover:bg-[#12332A]/5"
            >
              {sendingTestCode ? 'Sending...' : 'Send test email code'}
            </button>
          )}
        </div>

        <div className="bg-white border border-[#E7E2D6] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold">Two-factor authentication (TOTP)</h2>
              <p className="text-xs text-[#5E6A64] mt-1">
                Optional extra layer: require a 6-digit authenticator app code when signing in to the admin workspace.
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-full ${
                activeFactor
                  ? 'bg-[#E5F2EB] text-[#12332A]'
                  : 'bg-[#F2EEE3] text-[#5E6A64]'
              }`}
            >
              {activeFactor ? 'Enabled' : 'Not enabled'}
            </span>
          </div>

          {activeFactor ? (
            <button
              type="button"
              disabled={mfaBusy}
              onClick={handleDisableMfa}
              className="min-h-[44px] rounded-full border border-[#9A3B2E] text-[#9A3B2E] px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {mfaBusy ? 'Updating...' : 'Disable TOTP MFA'}
            </button>
          ) : enrollData ? (
            <div className="space-y-4 border border-[#E7E2D6] rounded-xl p-4 bg-[#FAF8F3]">
              <p className="text-xs text-[#5E6A64]">
                Scan this QR code in Google Authenticator / 1Password / Authy, or enter the secret key manually:
              </p>
              {enrollData.qr_code && (
                <img
                  src={enrollData.qr_code}
                  alt="TOTP QR code"
                  className="w-40 h-40 bg-white p-2 rounded-xl border border-[#E7E2D6]"
                />
              )}
              {enrollData.secret && (
                <div className="text-xs font-mono bg-white border border-[#E7E2D6] rounded-lg px-3 py-2 break-all">
                  {enrollData.secret}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  className="px-3.5 py-2.5 rounded-xl border border-[#D8D2C3] bg-white text-base font-mono w-40"
                />
                <button
                  type="button"
                  disabled={mfaBusy || mfaCode.length !== 6}
                  onClick={handleVerifyEnroll}
                  className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {mfaBusy ? 'Verifying...' : 'Verify & enable'}
                </button>
                <button
                  type="button"
                  onClick={() => setEnrollData(null)}
                  className="text-xs text-[#5E6A64] underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={mfaBusy}
              onClick={handleStartEnroll}
              className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {mfaBusy ? 'Starting...' : 'Enable TOTP MFA'}
            </button>
          )}
        </div>
      </form>
    </AdminSidebar>
  );
}

