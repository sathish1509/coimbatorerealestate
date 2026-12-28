-- 019_otp_requests.down.sql — Rollback for 019_otp_requests.sql.
-- Drops OTP request tracking tables and helpers.

drop function if exists public.cleanup_old_otp_requests();
drop function if exists public.increment_otp_daily_counter(date, int);
drop table if exists public.otp_daily_counters;
drop table if exists public.otp_requests;
