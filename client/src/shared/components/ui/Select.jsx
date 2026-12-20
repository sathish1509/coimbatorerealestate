import React from 'react';

export function Select({ label, options = [], className = '', children, ...props }) {
  return (
    <label className="text-xs text-[#5E6A64] block">
      {label}
      <select
        className={`mt-1 block w-full px-3.5 py-3 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D] ${className}`}
        {...props}
      >
        {children ||
          options.map((opt) =>
            typeof opt === 'string' ? (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ) : (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            )
          )}
      </select>
    </label>
  );
}

