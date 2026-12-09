import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/app/AppProviders';
import { AdminSidebar } from '@/components/layout/AdminSidebar';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { DEFAULT_LOGO_URL } from '@/config/business';
import { propertyService } from '@/services/propertyService';

export default function AdminSettingsPage() {
  const { settings, updateBusinessSettings, showToast } = useApp();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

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
      </form>
    </AdminSidebar>
  );
}

