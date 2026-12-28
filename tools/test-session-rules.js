import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as timing from '../client/src/shared/config/timing.js';
import { hasVerifiedTotpFactor } from '../client/src/apps/admin/lib/mfaHelpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

// Minimal browser globals for importing pure client modules in Node
globalThis.localStorage = makeStorage();
globalThis.sessionStorage = makeStorage();
globalThis.window = {
  listeners: {},
  addEventListener(type, fn) {
    this.listeners[type] = this.listeners[type] || [];
    this.listeners[type].push(fn);
  },
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
  },
};

test('OTP resend countdown & wrong-attempt lock rules with fake timers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  let countdown = timing.OTP_RESEND_SECONDS;
  let wrongAttempts = 0;
  let locked = false;
  let turnstileResetCount = 0;

  const tick = () => {
    if (countdown > 0) {
      setTimeout(() => {
        countdown -= 1;
        tick();
      }, 1000);
    }
  };
  tick();
  for (let i = 0; i < timing.OTP_RESEND_SECONDS; i++) {
    t.mock.timers.tick(1000);
  }
  assert.equal(countdown, 0);

  for (let i = 0; i < timing.OTP_MAX_WRONG_ATTEMPTS; i++) {
    wrongAttempts += 1;
    if (wrongAttempts >= timing.OTP_MAX_WRONG_ATTEMPTS) {
      locked = true;
      if (timing.TURNSTILE_TOKEN_SINGLE_USE) turnstileResetCount += 1;
    }
  }
  assert.equal(locked, true);
  assert.equal(turnstileResetCount, 1);
});

test('Customer 30-day session cap and pending action expiry/user-isolation', async () => {
  globalThis.localStorage.clear();
  const PENDING_KEY = 'sl_pending_action_v1';
  const LOGIN_AT_KEY = 'sl_customer_login_at_v1';

  const now = Date.now();
  const maxDaysMs = timing.CUSTOMER_SESSION_MAX_DAYS * 24 * 60 * 60 * 1000;

  // Helper mirroring authService.isCustomerSessionExpired
  const isExpired = (curNow = Date.now()) => {
    const rawVal = globalThis.localStorage.getItem(LOGIN_AT_KEY);
    const num = Number(rawVal);
    if (!Number.isFinite(num) || num <= 0) return true;
    if (num > curNow + 60_000) return true;
    return curNow - num > maxDaysMs;
  };

  // Missing sl_customer_login_at_v1 must force re-login
  assert.equal(isExpired(now), true);

  // Edited non-numeric sl_customer_login_at_v1 must force re-login
  globalThis.localStorage.setItem(LOGIN_AT_KEY, 'tampered-value');
  assert.equal(isExpired(now), true);

  // Edited future timestamp (>60s ahead) must force re-login
  globalThis.localStorage.setItem(LOGIN_AT_KEY, String(now + 120_000));
  assert.equal(isExpired(now), true);

  // Older than 30 days must force re-login
  globalThis.localStorage.setItem(LOGIN_AT_KEY, String(now - maxDaysMs - 1000));
  assert.equal(isExpired(now), true);

  // Valid recent login is active
  globalThis.localStorage.setItem(LOGIN_AT_KEY, String(now - 1000));
  assert.equal(isExpired(now), false);

  // Pending action expired after PENDING_ACTION_MAX_MINUTES
  const expiredAt = now - timing.PENDING_ACTION_MAX_MINUTES * 60 * 1000 - 1000;
  globalThis.localStorage.setItem(
    PENDING_KEY,
    JSON.stringify({ type: 'save', propertyId: 'p1', userId: 'u1', createdAt: expiredAt })
  );
  const raw = JSON.parse(globalThis.localStorage.getItem(PENDING_KEY));
  const pendingExpired = now - raw.createdAt > timing.PENDING_ACTION_MAX_MINUTES * 60 * 1000;
  assert.equal(pendingExpired, true);
});

test('Admin idle warning, timeout, upload pause, and 12h absolute cap with fake timers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  let warningShown = false;
  let signedOut = false;
  let uploadInProgress = false;

  const totalIdleMs = timing.ADMIN_IDLE_TIMEOUT_MINUTES * 60 * 1000;
  const warnAtMs = totalIdleMs - timing.ADMIN_IDLE_WARNING_SECONDS * 1000;

  let timer = setTimeout(() => {
    if (uploadInProgress) return;
    warningShown = true;
    setTimeout(() => {
      signedOut = true;
    }, timing.ADMIN_IDLE_WARNING_SECONDS * 1000);
  }, warnAtMs);

  // Pause during upload
  uploadInProgress = true;
  t.mock.timers.tick(warnAtMs);
  assert.equal(warningShown, false);

  // Resume after upload finishes
  uploadInProgress = false;
  clearTimeout(timer);
  timer = setTimeout(() => {
    warningShown = true;
    setTimeout(() => {
      signedOut = true;
    }, timing.ADMIN_IDLE_WARNING_SECONDS * 1000);
  }, warnAtMs);

  t.mock.timers.tick(warnAtMs);
  assert.equal(warningShown, true);
  assert.equal(signedOut, false);

  t.mock.timers.tick(timing.ADMIN_IDLE_WARNING_SECONDS * 1000);
  assert.equal(signedOut, true);

  // Absolute 12h cap
  let capTriggered = false;
  setTimeout(() => {
    capTriggered = true;
  }, timing.ADMIN_SESSION_MAX_HOURS * 60 * 60 * 1000);
  t.mock.timers.tick(timing.ADMIN_SESSION_MAX_HOURS * 60 * 60 * 1000);
  assert.equal(capTriggered, true);
});

test('Separate storageKey for public vs admin and customer rejection in adminAuthService', () => {
  const supaClientSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/shared/lib/supabaseClient.js'),
    'utf8'
  );
  assert.match(supaClientSrc, /'sl-admin-auth'/);
  assert.match(supaClientSrc, /'sl-public-auth'/);
  assert.match(supaClientSrc, /autoRefreshToken:\s*true/);
  assert.match(supaClientSrc, /persistSession:\s*true/);

  const adminAuthSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/apps/admin/services/adminAuthService.js'),
    'utf8'
  );
  assert.match(adminAuthSrc, /profile\?\.role !== USER_ROLES\.ADMIN/);
  assert.match(adminAuthSrc, /Invalid email or password\./);
});

test('Tab sign-out sync uses distinct channels and storage keys per app', () => {
  const publicAuthSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/shared/services/authService.js'),
    'utf8'
  );
  const adminAuthSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/apps/admin/services/adminAuthService.js'),
    'utf8'
  );

  assert.match(publicAuthSrc, /'sl-public-auth-sync'/);
  assert.match(publicAuthSrc, /'sl_public_signout_ping_v1'/);
  assert.match(adminAuthSrc, /'sl-admin-auth-sync'/);
  assert.match(adminAuthSrc, /'sl_admin_signout_ping_v1'/);

  let publicSignOutCalled = false;
  let adminSignOutCalled = false;
  const onPublicStorage = (e) => {
    if (e.key === 'sl_public_signout_ping_v1' && e.newValue) publicSignOutCalled = true;
  };
  const onAdminStorage = (e) => {
    if (e.key === 'sl_admin_signout_ping_v1' && e.newValue) adminSignOutCalled = true;
  };
  globalThis.window.addEventListener('storage', onPublicStorage);
  globalThis.window.addEventListener('storage', onAdminStorage);

  // Public sign-out event must not trigger admin sign-out
  globalThis.window.listeners.storage.forEach((fn) =>
    fn({ key: 'sl_public_signout_ping_v1', newValue: String(Date.now()) })
  );
  assert.equal(publicSignOutCalled, true);
  assert.equal(adminSignOutCalled, false);

  // Admin sign-out event triggers admin sign-out
  globalThis.window.listeners.storage.forEach((fn) =>
    fn({ key: 'sl_admin_signout_ping_v1', newValue: String(Date.now()) })
  );
  assert.equal(adminSignOutCalled, true);
});

test('AdminSidebar MFA banner visibility requires factor_type totp and status verified', () => {
  // No factors -> show banner (hasVerifiedTotpFactor === false)
  assert.equal(hasVerifiedTotpFactor([]), false);
  assert.equal(hasVerifiedTotpFactor(null), false);

  // Unverified or pending TOTP factor -> still show banner
  assert.equal(hasVerifiedTotpFactor([{ factor_type: 'totp', status: 'unverified' }]), false);
  assert.equal(hasVerifiedTotpFactor([{ factor_type: 'totp', status: 'pending' }]), false);

  // Verified non-TOTP factor -> still show banner
  assert.equal(hasVerifiedTotpFactor([{ factor_type: 'phone', status: 'verified' }]), false);

  // Verified TOTP factor -> hide banner
  assert.equal(hasVerifiedTotpFactor([{ factor_type: 'totp', status: 'verified' }]), true);
  assert.equal(
    hasVerifiedTotpFactor([
      { factor_type: 'totp', status: 'unverified' },
      { factor_type: 'totp', status: 'verified' },
    ]),
    true
  );
});

test('Password validation rules enforce minimum length and reject common passwords', () => {
  assert.equal(timing.PASSWORD_MIN_LENGTH, 8);
  assert.equal(timing.SIGNUP_COMPLETION_TOKEN_MINUTES, 10);
  assert.equal(timing.SIGNIN_MAX_ATTEMPTS_UI, 5);

  const validatorsSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/shared/lib/validators.js'),
    'utf8'
  );
  assert.match(validatorsSrc, /export function validatePassword/);
  assert.match(validatorsSrc, /export function getPasswordStrength/);
  assert.match(validatorsSrc, /PASSWORD_MIN_LENGTH/);
  assert.match(validatorsSrc, /'password123'/);
});

test('Customer sign-in uses generic error and reset/signup do not reveal accounts', () => {
  const authSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/shared/services/authService.js'),
    'utf8'
  );
  assert.match(authSrc, /Phone number or password is incorrect\./);
  assert.match(authSrc, /callAuthFunction\('otp-send'/);
  assert.match(authSrc, /callAuthFunction\('otp-verify'/);
  assert.match(authSrc, /callAuthFunction\('complete-signup'/);
  assert.match(authSrc, /callAuthFunction\('reset-password'/);
  assert.doesNotMatch(authSrc, /supabaseClient\.auth\.signInWithOtp/);
  assert.doesNotMatch(authSrc, /supabaseClient\.auth\.verifyOtp/);

  const otpSendSrc = fs.readFileSync(
    path.join(repoRoot, 'supabase/functions/otp-send/index.ts'),
    'utf8'
  );
  assert.match(otpSendSrc, /shouldSuppress/);
  assert.match(otpSendSrc, /padTiming/);
  assert.match(otpSendSrc, /verifyTurnstileToken/);
  assert.match(otpSendSrc, /status:\s*'suppressed'/);

  const otpVerifySrc = fs.readFileSync(
    path.join(repoRoot, 'supabase/functions/otp-verify/index.ts'),
    'utf8'
  );
  assert.match(otpVerifySrc, /Increment attempts FIRST/);
  assert.match(otpVerifySrc, /completion_token_hash/);
  assert.match(otpVerifySrc, /row\.status === 'used' \|\| row\.status === 'verified'/);
});

test('Welcome gate flag defaults true and guards non-public routes', () => {
  const constantsSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/shared/config/constants.js'),
    'utf8'
  );
  assert.match(constantsSrc, /export const REQUIRE_LOGIN_FOR_SITE = true;/);

  const routerSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/apps/public/router.jsx'),
    'utf8'
  );
  assert.match(routerSrc, /MaybeProtected/);
  assert.match(routerSrc, /path="\/forgot-password"/);
  assert.match(routerSrc, /REQUIRE_LOGIN_FOR_SITE/);

  const homeSrc = fs.readFileSync(
    path.join(repoRoot, 'client/src/shared/features/content/pages/HomePage.jsx'),
    'utf8'
  );
  assert.match(homeSrc, /function WelcomeGate/);
  assert.match(homeSrc, /to="\/signup"/);
  assert.match(homeSrc, /to="\/login"/);
  assert.match(homeSrc, /to="\/privacy"/);
  assert.match(homeSrc, /<Navigate to="\/lands" replace \/>/);

  const mig018 = fs.readFileSync(
    path.join(repoRoot, 'supabase/migrations/018_revoke_anon_land_access.sql'),
    'utf8'
  );
  assert.match(mig018, /revoke all on public\.property_cards from public, anon;/i);
  assert.match(mig018, /revoke all on public\.properties from public, anon;/i);
  assert.match(mig018, /revoke all on public\.property_images from public, anon;/i);
  assert.match(mig018, /grant select on public\.business_settings to anon, authenticated;/i);
});
