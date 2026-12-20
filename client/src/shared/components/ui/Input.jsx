import React from 'react';

export function Input({ label, className = '', ...props }) {
  return (
    <label className="text-xs text-[#5E6A64] block">
      {label}
      <input
        className={`mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D] ${className}`}
        {...props}
      />
    </label>
  );
}

