import React from 'react';
import { IS_MOCK_MODE } from '@/shared/config/env';

export function DemoBanner() {
  if (!import.meta.env.DEV || !IS_MOCK_MODE) return null;
  return (
    <div className="bg-[#F3E9D2] text-[#7A5C1E] text-xs sm:text-sm py-1.5 px-4 text-center border-b border-[#E7E2D6]">
      Demo mode active (localStorage). OTP code: <strong>123456</strong> · Admin: <strong>admin@example.com</strong> / <strong>admin123</strong>
    </div>
  );
}

