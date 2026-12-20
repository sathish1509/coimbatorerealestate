import React, { useCallback, useEffect, useState } from 'react';
import { OTP_COOLDOWN_SECONDS } from '@/shared/config/constants';
import { IS_MOCK_MODE } from '@/shared/config/env';
import { mapOtpError } from '@/shared/lib/validators';
import { authService } from '@/shared/services/authService';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export function OtpVerificationStep({ phoneE164, onChangeNumber, onVerified, onResend }) {
  const [token, setToken] = useState('');
  const [countdown, setCountdown] = useState(OTP_COOLDOWN_SECONDS);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendToken, setResendToken] = useState('');
  const [resendReset, setResendReset] = useState(0);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  const handleTurnstileVerify = useCallback((tok) => setResendToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setResendToken(''), []);

  const handleVerify = async (e) => {
    e.preventDefault();
    const cleaned = token.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    const { user, error } = await authService.verifyOtp(phoneE164, cleaned);

    if (error || !user) {
      setErrorMsg(mapOtpError(error));
      setVerifying(false);
      return;
    }

    await onVerified(user.id);
    setVerifying(false);
  };

  const handleResend = async () => {
    if (countdown > 0 || resending || !resendToken) {
      if (countdown === 0 && !resendToken) {
        setErrorMsg('Please confirm you are not a robot and try again.');
      }
      return;
    }
    setResending(true);
    setErrorMsg(null);
    const ok = await onResend(resendToken);
    setResendToken('');
    setResendReset((k) => k + 1);
    if (ok) setCountdown(OTP_COOLDOWN_SECONDS);
    setResending(false);
  };

  const canResend = countdown === 0 && !resending && Boolean(resendToken);

  return (
    <form onSubmit={handleVerify} className="w-full max-w-[400px] flex flex-col gap-4">
      <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1B1F1D] leading-tight">
        Verify your number
      </h1>
      <p className="text-sm text-[#5E6A64] leading-relaxed">
        Enter the 6-digit code sent to <strong className="text-[#1B1F1D]">{phoneE164}</strong>.
        {IS_MOCK_MODE && (
          <span className="block mt-1 text-xs text-[#7A5C1E] bg-[#F3E9D2] px-2.5 py-1 rounded-lg">
            Demo mode: enter <strong>123456</strong>
          </span>
        )}
      </p>

      {errorMsg && (
        <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
          {errorMsg}
        </div>
      )}

      <label className="text-sm text-[#5E6A64] block">
        6-digit code
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          placeholder="••••••"
          value={token}
          onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="mt-1.5 block w-full px-4 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-2xl font-semibold tracking-[0.4em] text-center focus:outline-2 focus:outline-[#12332A]"
        />
      </label>

      <button
        type="submit"
        disabled={verifying || token.length !== 6}
        className="w-full min-h-[44px] rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
      >
        {verifying ? 'Verifying...' : 'Verify'}
      </button>

      {countdown === 0 && (
        <TurnstileWidget
          onVerify={handleTurnstileVerify}
          onExpire={handleTurnstileExpire}
          resetKey={resendReset}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={handleResend}
          disabled={!canResend}
          className={`min-h-[44px] py-2 font-semibold ${
            canResend ? 'text-[#12332A] cursor-pointer' : 'text-[#5E6A64] cursor-default'
          }`}
        >
          {countdown > 0
            ? `Resend code in ${countdown}s`
            : resending
              ? 'Sending...'
              : 'Resend code'}
        </button>

        <button
          type="button"
          onClick={onChangeNumber}
          className="min-h-[44px] py-2 font-semibold text-[#12332A] cursor-pointer"
        >
          Change number
        </button>
      </div>
    </form>
  );
}

