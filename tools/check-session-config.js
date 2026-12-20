import * as timing from '../client/src/shared/config/timing.js';

const CHECKS = [
  { key: 'OTP_RESEND_SECONDS', min: 30, max: 300 },
  { key: 'OTP_EXPIRY_SECONDS', min: 120, max: 900 },
  { key: 'OTP_MAX_WRONG_ATTEMPTS', min: 3, max: 10 },
  { key: 'CUSTOMER_SESSION_MAX_DAYS', min: 1, max: 90 },
  { key: 'ADMIN_IDLE_TIMEOUT_MINUTES', min: 5, max: 60 },
  { key: 'ADMIN_IDLE_WARNING_SECONDS', min: 15, max: 180 },
  { key: 'ADMIN_SESSION_MAX_HOURS', min: 1, max: 24 },
  { key: 'PENDING_ACTION_MAX_MINUTES', min: 5, max: 120 },
  { key: 'VIEW_DEDUPE_MINUTES', min: 5, max: 240 },
  { key: 'VIEW_RETENTION_MONTHS', min: 3, max: 36 },
  { key: 'PRICE_CHANGE_CONFIRM_PERCENT', min: 5, max: 80 },
  { key: 'RECENTLY_VIEWED_MAX', min: 3, max: 30 },
];

console.log('=== Session & Timing Configuration (timing.js) ===');
for (const [k, v] of Object.entries(timing)) {
  console.log(`  ${k.padEnd(30)} = ${String(v)}`);
}

const warnings = [];
for (const rule of CHECKS) {
  const val = timing[rule.key];
  if (typeof val !== 'number' || Number.isNaN(val)) {
    warnings.push(`${rule.key} is not a number (${val})`);
    continue;
  }
  if (val < rule.min || val > rule.max) {
    warnings.push(`${rule.key}=${val} is outside safe range [${rule.min}..${rule.max}]`);
  }
}

if (timing.CUSTOMER_IDLE_LOGOUT_MINUTES !== null) {
  warnings.push(
    `CUSTOMER_IDLE_LOGOUT_MINUTES=${timing.CUSTOMER_IDLE_LOGOUT_MINUTES} (expected null to keep customers signed in)`
  );
}
if (timing.TURNSTILE_TOKEN_SINGLE_USE !== true) {
  warnings.push('TURNSTILE_TOKEN_SINGLE_USE should be true');
}

console.log('\n=== Range & Safety Check ===');
if (warnings.length > 0) {
  warnings.forEach((w) => console.warn(`  WARN: ${w}`));
  process.exit(1);
}

console.log('PASS: All timing values are within safe bounds.');

