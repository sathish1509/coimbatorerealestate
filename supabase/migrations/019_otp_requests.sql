-- 019_otp_requests.sql — Service-role-only OTP request tracking and daily global counter for DiOTP Edge Functions.
-- Stores ONLY hashed phone numbers (phone_hash), hashed IPs (ip_hash), and hashed one-time completion tokens (completion_token_hash).
-- Never stores raw OTP codes, plaintext phone numbers, or plaintext passwords.

create table if not exists public.otp_requests (
  id uuid primary key default gen_random_uuid(),
  request_id text not null unique,
  phone_hash text not null,
  ip_hash text not null,
  purpose text not null check (purpose in ('signup', 'reset')),
  status text not null default 'sent' check (status in ('sent', 'verified', 'used', 'expired', 'blocked', 'suppressed')),
  attempts int not null default 0 check (attempts >= 0),
  completion_token_hash text unique,
  expires_at timestamptz not null,
  completion_expires_at timestamptz,
  verified_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_requests_phone_created
  on public.otp_requests (phone_hash, created_at desc);

create index if not exists idx_otp_requests_ip_created
  on public.otp_requests (ip_hash, created_at desc);

create index if not exists idx_otp_requests_created_at
  on public.otp_requests (created_at);

create table if not exists public.otp_daily_counters (
  day date primary key,
  sent_count int not null default 0 check (sent_count >= 0),
  updated_at timestamptz not null default now()
);

-- Enable RLS with NO policies for anon or authenticated (service role bypasses RLS).
alter table public.otp_requests enable row level security;
alter table public.otp_daily_counters enable row level security;

revoke all on public.otp_requests from public, anon, authenticated;
revoke all on public.otp_daily_counters from public, anon, authenticated;

-- Ensure neither table is ever in supabase_realtime publication.
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    for t in
      select tablename
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename in ('otp_requests', 'otp_daily_counters')
    loop
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end loop;
  end if;
end $$;

-- Atomic daily counter increment helper (service role only).
create or replace function public.increment_otp_daily_counter(
  p_day date,
  p_cap int
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  insert into public.otp_daily_counters (day, sent_count, updated_at)
  values (p_day, 1, now())
  on conflict (day) do update
    set sent_count = public.otp_daily_counters.sent_count + 1,
        updated_at = now()
    where public.otp_daily_counters.sent_count < p_cap
  returning sent_count into v_count;

  return v_count is not null;
end;
$$;

revoke all on function public.increment_otp_daily_counter(date, int) from public, anon, authenticated;

-- Cleanup rows older than 7 days (schedule via pg_cron or service-role job).
create or replace function public.cleanup_old_otp_requests()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  delete from public.otp_requests
  where created_at < now() - interval '7 days';
  get diagnostics v_deleted = row_count;

  delete from public.otp_daily_counters
  where day < current_date - 30;

  return v_deleted;
end;
$$;

revoke all on function public.cleanup_old_otp_requests() from public, anon, authenticated;
