import React from 'react';
import { X } from 'lucide-react';

export function Modal({ open, title, onClose, children }) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#12332A]/35 backdrop-blur-[2px] p-4"
    >
      <div className="bg-[#FAF8F3] border border-[#E7E2D6] rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-2xl font-semibold text-[#1B1F1D]">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#5E6A64] hover:text-[#12332A] hover:bg-[#F2EEE3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

