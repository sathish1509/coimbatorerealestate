import React from 'react';
import { Modal } from '@/shared/components/ui/Modal';

export function AdminSessionEndedModal({ open, onSignIn, onDismiss }) {
  return (
    <Modal open={open} onClose={onDismiss} title="Your session ended">
      <div className="space-y-4">
        <p className="text-sm text-[#5E6A64] leading-relaxed">
          Your admin session has ended. Please sign in again to continue. Any unsaved form changes on
          this page remain intact until you leave.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] rounded-full border border-[#D8D2C3] text-[#5E6A64] px-5 py-2.5 text-sm font-medium cursor-pointer"
          >
            Stay on page
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] px-6 py-2.5 text-sm font-semibold cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </div>
    </Modal>
  );
}

