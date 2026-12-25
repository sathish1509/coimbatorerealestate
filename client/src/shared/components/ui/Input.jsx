import React from 'react';

export function Input({ label, className = '', ...props }) {
  return (
    <label className="text-xs font-medium text-[#4A554F] block">
      {label}
      <input
        className={`mt-1.5 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D] placeholder:text-[#8A948E] transition-colors duration-150 hover:border-[#B8B09E] focus:outline-none focus:border-[#12332A] focus:ring-2 focus:ring-[#12332A]/12 ${className}`}
        {...props}
      />
    </label>
  );
}

