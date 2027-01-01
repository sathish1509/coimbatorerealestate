import React, { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { MessageCircle, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';
import { DemoBanner } from '@/shared/components/layout/DemoBanner';
import { BackButton, resolveBackFallback } from '@/shared/components/ui/BackButton';
import { BrandLogo } from '@/shared/components/ui/BrandLogo';
import { ENQUIRY_PURPOSES } from '@/shared/config/constants';
import { IS_MOCK_MODE } from '@/shared/config/env';
import { PASSWORD_MIN_LENGTH, TURNSTILE_TOKEN_SINGLE_USE } from '@/shared/config/timing';
import { buildWhatsAppLink } from '@/shared/lib/linkBuilders';
import {
  isValidIndianPhone,
  toE164IndianPhone,
  validatePassword,
} from '@/shared/lib/validators';
import { authService } from '@/shared/services/authService';
import { PasswordInput } from '@/shared/features/customers/components/PasswordInput';
import { TurnstileWidget } from '@/shared/features/customers/components/TurnstileWidget';

export default function SignupPage() {
  const { settings, showToast, completePendingAction } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next') || '/lands';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/lands';
  const backFallback = resolveBackFallback(location.pathname);

  const [step, setStep] = useState('form'); // 'form' | 'welcome'
  const [name, setName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneE164, setPhoneE164] = useState('');
  const [intent, setIntent] = useState(ENQUIRY_PURPOSES.BUY);
  const [agreed, setAgreed] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [redirectTo, setRedirectTo] = useState(nextPath);

  const handleTurnstileVerify = useCallback((tok) => setTurnstileToken(tok), []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(''), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(phoneInput)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!agreed) {
      setErrorMsg('Please agree to the Privacy policy to continue.');
      return;
    }
    const pwCheck = validatePassword(password);
    if (!pwCheck.ok) {
      setErrorMsg(pwCheck.error);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!IS_MOCK_MODE && !turnstileToken) {
      setErrorMsg('Please confirm you are not a robot and try again.');
      return;
    }

    const e164 = toE164IndianPhone(phoneInput);
    setPhoneE164(e164);
    setCreating(true);

    const { error: signupErr } = await authService.completeSignup({
      phoneE164: e164,
      password,
      name: name.trim(),
      purpose: intent,
      turnstileToken,
    });

    if (TURNSTILE_TOKEN_SINGLE_USE) {
      setTurnstileToken('');
      setTurnstileReset((k) => k + 1);
    }

    if (signupErr) {
      setCreating(false);
      setErrorMsg(signupErr.message || 'Unable to create account. Please try again.');
      return;
    }

    const { user: signedInUser, error: loginErr } = await authService.signInWithPassword(
      e164,
      password
    );
    setCreating(false);

    if (loginErr || !signedInUser) {
      showToast('Account created. Please log in with your password.');
      navigate('/login', { replace: true });
      return;
    }

    const pending = await completePendingAction(signedInUser.id);
    setRedirectTo(pending.returnTo || nextPath);
    showToast(pending.completed && pending.message ? pending.message : 'Account created');
    setStep('welcome');
  };

  const canCreate =
    name.trim().length > 0 &&
    isValidIndianPhone(phoneInput) &&
    agreed &&
    validatePassword(password).ok &&
    password === confirmPassword &&
    (IS_MOCK_MODE || Boolean(turnstileToken)) &&
    !creating;

  const welcomeMessage = `Welcome! Thanks for registering on ${settings.business_name}. My name is ${name.trim() || 'Customer'} (${phoneE164}). I am interested in ${intent === ENQUIRY_PURPOSES.SELL ? 'selling' : 'buying'} land in Coimbatore.`;

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F3]">
      <Helmet>
        <title>Create Account — {settings.business_name}</title>
      </Helmet>
      <DemoBanner />
      <div className="flex-1 flex flex-wrap">
        <div className="bg-[#12332A] text-[#FAF8F3] flex-1 basis-[300px] min-w-0 px-5 py-9 md:p-16 flex flex-col justify-center gap-4">
          <div className="flex items-center gap-1 min-w-0">
            <BackButton fallback={backFallback} className="text-[#FAF8F3]" />
            <Link
              to="/"
              aria-label={settings.business_name}
              className="inline-flex items-center min-w-0 text-[#FAF8F3]"
            >
              <BrandLogo
                lightBadge
                logoUrl={settings.logo_url}
                businessName={settings.business_name}
                className="h-9 sm:h-10 w-auto object-contain shrink-0"
                textClassName="font-serif font-semibold leading-none truncate text-[clamp(15px,4.5vw,18px)] sm:text-[24px] text-[#FAF8F3]"
              />
            </Link>
          </div>
          <h1 className="font-serif font-medium text-[clamp(32px,5vw,44px)] leading-tight">
            Verified land in Coimbatore.
          </h1>
          <p className="text-base text-[#C9D3CD] leading-relaxed max-w-[420px]">
            Create your account in seconds with your phone number and a password.
          </p>
        </div>

        <div className="flex-1 basis-[300px] min-w-0 flex items-center justify-center px-4 py-8 md:p-12">
          {step === 'form' && (
            <form onSubmit={handleSubmit} className="w-full max-w-[400px] flex flex-col gap-4">
              <h1 className="font-serif font-medium text-[clamp(30px,5vw,36px)] leading-tight text-[#1B1F1D]">
                Create your account
              </h1>
              <p className="text-sm text-[#5E6A64] leading-relaxed">
                Enter your name, mobile number, and choose a password (min {PASSWORD_MIN_LENGTH} characters).
              </p>

              {errorMsg && (
                <div role="alert" className="bg-[#F5E1DE] text-[#9A3B2E] px-3.5 py-3 rounded-xl text-sm">
                  {errorMsg}
                </div>
              )}

              <label className="text-xs text-[#5E6A64] block">
                Full name
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 block w-full px-3.5 py-3.5 rounded-xl border border-[#D8D2C3] bg-white text-base"
                />
              </label>

              <label className="text-xs text-[#5E6A64] block">
                Phone number
                <div className="mt-1 flex rounded-xl border border-[#D8D2C3] bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#12332A]/20 focus-within:border-[#12332A]">
                  <span className="inline-flex items-center px-3.5 py-3.5 bg-[#F2EEE3] border-r border-[#D8D2C3] text-base font-medium text-[#1B1F1D] select-none shrink-0">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="username"
                    maxLength={10}
                    required
                    placeholder="9842200000"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="block w-full px-3.5 py-3.5 bg-white text-base text-[#1B1F1D] focus:outline-none"
                  />
                </div>
              </label>

              <div className="flex gap-2 bg-[#F2EEE3] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setIntent(ENQUIRY_PURPOSES.BUY)}
                  className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
                    intent === ENQUIRY_PURPOSES.BUY
                      ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                      : 'text-[#5E6A64]'
                  }`}
                >
                  I want to buy
                </button>
                <button
                  type="button"
                  onClick={() => setIntent(ENQUIRY_PURPOSES.SELL)}
                  className={`flex-1 min-h-[44px] rounded-full text-sm cursor-pointer ${
                    intent === ENQUIRY_PURPOSES.SELL
                      ? 'bg-[#12332A] text-[#FAF8F3] font-semibold'
                      : 'text-[#5E6A64]'
                  }`}
                >
                  I want to sell
                </button>
              </div>

              <PasswordInput
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                showStrength
              />

              <PasswordInput
                label="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />

              {confirmPassword && password !== confirmPassword && (
                <p className="text-xs text-[#9A3B2E] -mt-2">Passwords do not match.</p>
              )}

              <label className="text-xs text-[#5E6A64] leading-relaxed flex items-start gap-2.5 min-h-[44px]">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-[18px] h-[18px] shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <Link to="/privacy" className="text-[#12332A] font-semibold">
                    Privacy policy
                  </Link>{' '}
                  and to be contacted about my enquiries. We record which lands you view so we can follow up about them.
                </span>
              </label>

              <TurnstileWidget
                onVerify={handleTurnstileVerify}
                onExpire={handleTurnstileExpire}
                resetKey={turnstileReset}
              />

              <button
                type="submit"
                disabled={!canCreate}
                className="min-h-[44px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 disabled:opacity-60 cursor-pointer"
              >
                {creating ? 'Creating account...' : 'Create account'}
              </button>

              <div className="text-center text-sm text-[#5E6A64]">
                Already have an account?{' '}
                <Link
                  to={`/login${nextPath !== '/lands' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
                  className="text-[#12332A] font-semibold"
                >
                  Log in
                </Link>
              </div>
            </form>
          )}

          {step === 'welcome' && (
            <div className="w-full max-w-[420px] flex flex-col items-center text-center gap-5 bg-white border border-[#E7E2D6] rounded-2xl p-8">
              <CheckCircle2 className="w-12 h-12 text-[#2E7D5B]" />
              <div className="space-y-2">
                <h1 className="font-serif text-3xl font-medium text-[#1B1F1D]">
                  Welcome, {name.trim()}!
                </h1>
                <p className="text-sm text-[#5E6A64] leading-relaxed">
                  Thanks for registering with <strong className="text-[#1B1F1D]">{settings.business_name}</strong>. Tap below to confirm your number on WhatsApp and receive updates, or continue straight to available lands.
                </p>
              </div>

              {settings.whatsapp && (
                <a
                  href={buildWhatsAppLink(settings.whatsapp, welcomeMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] text-[#12332A] font-semibold text-sm px-6 py-3.5 hover:brightness-95 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Confirm on WhatsApp
                </a>
              )}

              <button
                type="button"
                onClick={() => navigate(redirectTo, { replace: true })}
                className="min-h-[48px] w-full rounded-full bg-[#12332A] text-[#FAF8F3] font-semibold text-sm px-6 py-3.5 cursor-pointer"
              >
                Continue to available lands
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
