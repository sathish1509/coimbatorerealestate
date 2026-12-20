import React from 'react';
import { Modal } from '@/shared/components/ui/Modal';

export function AdminIdleWarningModal({ open, secondsLeft, onStaySignedIn, onSignOutNow }) {
  return (
    <Modal open={open} onClose={onStaySignedIn} title="Session timeout warning">
      <div className="space-y-4">
        <p className="text-sm text-[#5E6A64] leading-relaxed">
          You will be signed out in <strong className="text-[#1B1F1D]">{secondsLeft} seconds</strong> due to
          inactivity.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onSignOutNow}
            className="min-h-[44px] rounded-full border border-[#D8D2C3] text-[#5E6A64] px-5 py-2.5 text-sm font-medium cursor-pointer"
          >
            Sign out now
          </button>
          <button
            type="button"
            onClick={onStaySignedIn}
            className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-6 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </Modal>
  );
}

