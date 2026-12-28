import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { getPasswordStrength } from '@/shared/lib/validators';

export function PasswordInput({
  label,
  value,
  onChange,
  autoComplete = 'new-password',
  placeholder = '••••••••',
  required = true,
  disabled = false,
  showStrength = false,
  id,
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <label className="text-xs text-[#5E6A64] block">
      {label}
      <div className="relative mt-1">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className="block w-full px-3.5 py-3.5 pr-12 rounded-xl border border-[#D8D2C3] bg-white text-base text-[#1B1F1D] disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#5E6A64] hover:text-[#12332A] cursor-pointer"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {showStrength && value && (
        <div className="mt-2 space-y-1">
          <div className="flex gap-1 h-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((bar) => (
              <div
                key={bar}
                className={`flex-1 rounded-full transition-colors ${
                  strength.score >= bar ? strength.color : 'bg-[#E7E2D6]'
                }`}
              />
            ))}
          </div>
          <div className="text-[11px] text-[#5E6A64]">
            Strength: <strong className="text-[#1B1F1D]">{strength.label}</strong>
          </div>
        </div>
      )}
    </label>
  );
}
