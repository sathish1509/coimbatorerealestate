import React from 'react';

const VARIANTS = {
  primary: 'bg-[#12332A] text-[#FAF8F3] hover:bg-[#0D2720] shadow-xs',
  gold: 'bg-[#B08D4A] text-[#12332A] hover:bg-[#9C7B3E] shadow-xs',
  outline: 'border border-[#12332A] text-[#12332A] hover:bg-[#12332A]/6',
  ghost: 'text-[#12332A] hover:bg-[#F2EEE3]',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full font-semibold text-sm px-6 py-3 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100 cursor-pointer ${
        VARIANTS[variant] || VARIANTS.primary
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

