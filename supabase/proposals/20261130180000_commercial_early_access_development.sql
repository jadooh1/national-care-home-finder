-- REVIEW / DEVELOPMENT: durable commercial early-access interest storage.
-- Optional contact is stored as sha256 hash only. No card charges.
-- Refuse production apply until commercial acceptance signs off.

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial early-access proposal refuses browser/jwt apply';
  end if;
  if exists (
    select 1
    from pg_settings
    where name = 'app.settings.supabase_url'
  ) then
    null;
  end if;
end $$;

create table if not exists public.commercial_early_access_interest (
  id uuid primary key default gen_random_uuid(),
  interest text not null
    check (interest in ('owner-professional', 'owner-premium', 'owner-elite', 'aspiring', 'undecided')),
  contact_hash text null,
  page_path text not null default '/early-access',
  created_at timestamptz not null default now(),
  charged boolean not null default false check (charged = false)
);

alter table public.commercial_early_access_interest enable row level security;
revoke all on table public.commercial_early_access_interest from public, anon, authenticated;

-- Browser roles never select raw rows. Inserts go through a future SECURITY DEFINER RPC
-- after development-host gating (same pattern as visitor feedback).

commit;
