// Seconds to wait before allowing another OTP resend in the UI (also enforced in Supabase).
export const OTP_RESEND_SECONDS = 60;

// Seconds an OTP code remains valid (shown as 5 minutes; real expiry is set in Supabase).
export const OTP_EXPIRY_SECONDS = 300;

// Maximum wrong OTP attempts allowed before the UI requires requesting a new code.
export const OTP_MAX_WRONG_ATTEMPTS = 5;

// Days since last full OTP login before forcing a customer to sign in again.
export const CUSTOMER_SESSION_MAX_DAYS = 30;

// Minutes of inactivity before customer auto-logout (null keeps customers signed in).
export const CUSTOMER_IDLE_LOGOUT_MINUTES = null;

// Minutes of admin inactivity before automatic sign-out.
export const ADMIN_IDLE_TIMEOUT_MINUTES = 30;

// Seconds before admin idle sign-out to show the Stay signed in warning dialog.
export const ADMIN_IDLE_WARNING_SECONDS = 60;

// Maximum hours an admin session can stay active before requiring re-login and MFA.
export const ADMIN_SESSION_MAX_HOURS = 12;

// Minutes a deferred Save or Send enquiry pending action remains valid before being discarded.
export const PENDING_ACTION_MAX_MINUTES = 30;

// Minutes within which repeat views of the same property by the same user are de-duplicated.
export const VIEW_DEDUPE_MINUTES = 60;

// Months to retain property_views rows before cleanup.
export const VIEW_RETENTION_MONTHS = 18;

// Percentage price change threshold that triggers a confirmation prompt in Quick edit.
export const PRICE_CHANGE_CONFIRM_PERCENT = 30;

// Maximum number of recently viewed property IDs stored per browser.
export const RECENTLY_VIEWED_MAX = 10;

// Whether Cloudflare Turnstile tokens are single-use and must be reset after each submit.
export const TURNSTILE_TOKEN_SINGLE_USE = true;

// Minimum password length for customer sign up, password reset, and change password.
export const PASSWORD_MIN_LENGTH = 8;

// Minutes a verified OTP completion token remains valid to finish sign up or password reset.
export const SIGNUP_COMPLETION_TOKEN_MINUTES = 10;

// UI-only guidance limit for consecutive failed sign-in attempts (real enforcement is Supabase rate limits + Turnstile).
export const SIGNIN_MAX_ATTEMPTS_UI = 5;

