import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/shared/context/AppContext';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { authService } from '@/shared/services/authService';

export function ProfileForm() {
  const { customerProfile, profileLoading, updateProfile, deleteAccount, showToast } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState(customerProfile?.name || '');
  const [email, setEmail] = useState(customerProfile?.email || '');
  const [purpose, setPurpose] = useState(customerProfile?.purpose || ENQUIRY_PURPOSES.BUY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (customerProfile) {
      setName(customerProfile.name || '');
      setEmail(customerProfile.email || '');
      setPurpose(customerProfile.purpose || ENQUIRY_PURPOSES.BUY);
    }
  }, [customerProfile]);

  if (profileLoading) {
    return <div className="text-sm text-[#5E6A64]">Loading profile...</div>;
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateProfile({ name: name.trim(), email: email.trim(), purpose });
    setSaving(false);
  };

  const handleSignOut = async () => {
    await authService.signOut();
    showToast('Signed out');
    navigate('/login');
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        'Delete your account, profile, saved lands, and view history? Your enquiry records will be anonymised. This cannot be undone.'
      )
    ) {
      return;
    }
    setDeleting(true);
    const ok = await deleteAccount();
    setDeleting(false);
    if (ok) navigate('/');
  };

  return (
    <form onSubmit={handleSave} className="max-w-[440px] flex flex-col gap-4">
      <div className="flex gap-2 bg-[#F2EEE3] p-1 rounded-full">
        <button
          type="button"
          onClick={() => setPurpose(ENQUIRY_PURPOSES.BUY)}
          className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
            purpose === ENQUIRY_PURPOSES.BUY
              ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
              : 'text-[#5E6A64]'
          }`}
        >
          I want to buy
        </button>
        <button
          type="button"
          onClick={() => setPurpose(ENQUIRY_PURPOSES.SELL)}
          className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
            purpose === ENQUIRY_PURPOSES.SELL
              ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
              : 'text-[#5E6A64]'
          }`}
        >
          I want to sell
        </button>
      </div>

      <label className="text-xs text-[#5E6A64] block">
        Full name
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
        />
      </label>

      <label className="text-xs text-[#5E6A64] block">
        Phone
        <input
          type="tel"
          readOnly
          value={customerProfile?.phone || ''}
          className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-[#F2EEE3] text-[#5E6A64] cursor-not-allowed text-base"
        />
        <span className="mt-1 block text-[11px] text-[#5E6A64]">Verified number</span>
      </label>

      <label className="text-xs text-[#5E6A64] block">
        Email (optional)
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
        />
      </label>

      <button
        type="submit"
        disabled={saving}
        className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
      >
        {saving ? 'Saving...' : 'Save'}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
        <button
          type="button"
          onClick={handleSignOut}
          className="min-h-[44px] text-[#12332A] font-semibold cursor-pointer"
        >
          Sign out
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={handleDelete}
          className="min-h-[44px] text-[#9A3B2E] cursor-pointer"
        >
          {deleting ? 'Deleting...' : 'Delete my account'}
        </button>
      </div>
    </form>
  );
}

