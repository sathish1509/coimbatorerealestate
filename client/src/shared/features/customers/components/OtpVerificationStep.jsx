import React, { useCallback, useEffect, useState } from 'react';
import {
  OTP_EXPIRY_SECONDS,
  OTP_MAX_WRONG_ATTEMPTS,
  OTP_RESEND_SECONDS,
  TURNSTILE_TOKEN_SINGLE_USE,
} from '@/shared/config/timing';
import { IS_MOCK_MODE } from '@/shared/config/env';
import { mapOtpError } from '@/shared/lib/validators';
import { authService } from '@/shared/services/authService';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export function OtpVerificationStep({
  phoneE164,
  requestId,
  onChangeNumber,
  onVerified,
  onResend,
}) {
  const [token, setToken] = useState('');
  const [countdown, setCountdown] = useState(OTP_RESEND_SECONDS);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendToken, setResendToken] = useState('');
  const [resendReset, setResendReset] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [codeLocked, setCodeLocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const expiryMinutes = Math.max(1, Math.round(OTP_EXPIRY_SECONDS / 60));

  useEffect(() => {
    if (countdown <= 0) return;
    const t = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  const handleTurnstileVerify = useCallback((tok) => setResendToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setResendToken(''), []);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (codeLocked) {
      setErrorMsg('Please tap Send a new code to continue.');
      return;
    }

    const cleaned = token.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    const { completionToken, error } = await authService.verifyOtp(requestId, cleaned);

    if (error || !completionToken) {
      const rawMsg = String(error?.message || '').toLowerCase();
      const isExpired = rawMsg.includes('expired') || rawMsg.includes('otp_expired');
      const nextAttempts = wrongAttempts + 1;
      setWrongAttempts(nextAttempts);

      if (isExpired || nextAttempts >= OTP_MAX_WRONG_ATTEMPTS) {
        setCodeLocked(true);
        if (TURNSTILE_TOKEN_SINGLE_USE) {
          setResendToken('');
          setResendReset((k) => k + 1);
        }
        setErrorMsg(
          isExpired
            ? 'This verification code has expired. Please tap Send a new code.'
            : 'Too many wrong attempts. Please tap Send a new code.'
        );
      } else {
        setErrorMsg(mapOtpError(error));
      }
      setVerifying(false);
      return;
    }

    await onVerified(completionToken);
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
    if (TURNSTILE_TOKEN_SINGLE_USE) {
      setResendToken('');
      setResendReset((k) => k + 1);
    }
    if (ok) {
      setCountdown(OTP_RESEND_SECONDS);
      setWrongAttempts(0);
      setCodeLocked(false);
      setToken('');
    }
    setResending(false);
  };

  const canResend = countdown === 0 && !resending && Boolean(resendToken);

  return (
    <form onSubmit={handleVerify} className="w-full max-w-[400px] flex flex-col gap-4">
      <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1B1F1D] leading-tight">
        Verify your number
      </h1>
      <p className="text-sm text-[#5E6A64] leading-relaxed">
        If <strong className="text-[#1B1F1D]">{phoneE164}</strong> is eligible, a 6-digit code has been sent.
        {' '}Code valid for {expiryMinutes} minutes.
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
          disabled={codeLocked}
          placeholder="••••••"
          value={token}
          onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
            if (pasted) {
              e.preventDefault();
              setToken(pasted);
            }
          }}
          className="mt-1.5 block w-full px-4 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-2xl font-semibold tracking-[0.4em] text-center focus:outline-2 focus:outline-[#12332A] disabled:opacity-60"
        />
      </label>

      <button
        type="submit"
        disabled={verifying || codeLocked || token.length !== 6}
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
              : codeLocked
                ? 'Send a new code'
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
