-- 007_price_history.sql — Admin-only price_history audit table + automatic trigger on properties.price_per_unit changes

-- 1. Create price_history table
create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  old_price_per_unit numeric not null,
  new_price_per_unit numeric not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists idx_price_history_property_changed_at
  on public.price_history (property_id, changed_at desc);

-- 2. Trigger function (SECURITY DEFINER so only the trigger inserts rows, never direct client writes)
create or replace function public.log_property_price_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.price_per_unit is distinct from old.price_per_unit then
    insert into public.price_history (
      property_id,
      old_price_per_unit,
      new_price_per_unit,
      changed_by,
      changed_at
    ) values (
      new.id,
      coalesce(old.price_per_unit, 0),
      coalesce(new.price_per_unit, 0),
      auth.uid(),
      now()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_properties_price_history on public.properties;
create trigger trg_properties_price_history
  after update of price_per_unit on public.properties
  for each row execute function public.log_property_price_change();

-- 3. RLS on price_history: ONLY admin can read; nobody writes directly except the trigger
alter table public.price_history enable row level security;

drop policy if exists "price_history_admin_select" on public.price_history;
create policy "price_history_admin_select"
  on public.price_history for select
  using (public.is_admin());

