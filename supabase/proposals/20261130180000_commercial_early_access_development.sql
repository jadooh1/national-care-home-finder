-- DEVELOPMENT ONLY (ajjsyloyihcqdomywhik): durable commercial early-access interest storage.
-- Optional contact stored as sha256 hash only. charged must remain false.
-- Do not apply on production. Refuse browser/jwt apply.

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial early-access proposal refuses browser/jwt apply';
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

create or replace function public.submit_commercial_early_access(
  p_interest text,
  p_contact_hash text,
  p_page_path text,
  p_honeypot text,
  p_opened_ms integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if coalesce(p_honeypot, '') <> '' then
    raise exception 'spam';
  end if;
  if p_opened_ms is not null and p_opened_ms < 800 then
    raise exception 'too-fast';
  end if;
  if p_interest not in ('owner-professional', 'owner-premium', 'owner-elite', 'aspiring', 'undecided') then
    raise exception 'invalid-interest';
  end if;
  if p_contact_hash is not null and char_length(p_contact_hash) not between 32 and 128 then
    raise exception 'invalid-contact-hash';
  end if;
  insert into public.commercial_early_access_interest (interest, contact_hash, page_path, charged)
  values (
    p_interest,
    nullif(p_contact_hash, ''),
    coalesce(nullif(p_page_path, ''), '/early-access'),
    false
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.commercial_early_access_counts()
returns table (interest text, registration_count bigint)
language sql
security definer
set search_path = public
as $$
  select interest, count(*)::bigint
  from public.commercial_early_access_interest
  group by interest
  order by interest;
$$;

revoke all on function public.submit_commercial_early_access(text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.commercial_early_access_counts() from public, anon, authenticated;
grant execute on function public.submit_commercial_early_access(text, text, text, text, integer) to anon, authenticated;
-- Aggregate counts: authenticated only (admin session on development).
grant execute on function public.commercial_early_access_counts() to authenticated;

commit;
