-- 016_admin_mfa_aal2.sql — Enforce MFA aal2 in public.is_admin() when an admin has an enrolled factor

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and (
        not exists (
          select 1
          from auth.mfa_factors f
          where f.user_id = p.id
            and f.status = 'verified'
        )
        or coalesce((auth.jwt() ->> 'aal'), '') = 'aal2'
      )
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

