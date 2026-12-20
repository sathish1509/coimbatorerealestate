import React from 'react';

const VARIANTS = {
  primary: 'bg-[#12332A] text-[#FAF8F3] hover:bg-[#0D2720]',
  gold: 'bg-[#B08D4A] text-[#12332A] hover:bg-[#9C7B3E]',
  outline: 'border border-[#12332A] text-[#12332A] hover:bg-[#12332A]/5',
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
      className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full font-semibold text-sm px-6 py-3 transition-colors disabled:opacity-60 cursor-pointer ${
        VARIANTS[variant] || VARIANTS.primary
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

