-- Notifications. Run in the Supabase SQL Editor after tools/supabase.sql, once the "notify" function is deployed.
-- Running it again is safe and changes nothing.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- One row per phone or laptop that wants notifications.
create table if not exists public.push_devices (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint   text not null unique check (endpoint ~ '^https://' and length(endpoint) < 2000),
  p256dh     text not null check (length(p256dh) < 200),
  auth       text not null check (length(auth) < 100),
  tz         text not null default 'UTC' check (length(tz) < 100),
  hide       boolean not null default false,
  test_at    timestamptz,
  tested_at  timestamptz,
  next_at    timestamptz,
  seen_rev   bigint,
  created_at timestamptz not null default now()
);
-- What was sent, so nothing is sent twice. Emptied after three days.
create table if not exists public.push_sent (
  device_id uuid not null references public.push_devices (id) on delete cascade,
  key       text not null,
  at        timestamptz not null default now(),
  primary key (device_id, key)
);
-- The sending key, made by the function on its first run, and the password that lets the database wake the function.
create table if not exists public.push_keys (
  id     boolean primary key default true check (id),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  pub    text,
  priv   jsonb
);
insert into public.push_keys (id) values (true) on conflict do nothing;

alter table public.push_devices enable row level security;
alter table public.push_sent enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.push_devices, public.push_sent, public.push_keys from public, anon, authenticated;
grant all on public.push_devices, public.push_sent, public.push_keys to service_role;
grant select on public.planner to service_role;

-- Someone signed in manages their own devices. The other two tables have no rule, so only the function can open them.
grant select, delete on public.push_devices to authenticated;
grant insert (endpoint, p256dh, auth, tz, hide, test_at), update (endpoint, p256dh, auth, tz, hide, test_at) on public.push_devices to authenticated;
drop policy if exists "own devices" on public.push_devices;
create policy "own devices" on public.push_devices for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The public half of the key, which a device needs to sign up.
create or replace function public.push_key() returns text language sql stable security definer set search_path = '' as
  $$ select pub from public.push_keys $$;
revoke all on function public.push_key() from public, anon;
grant execute on function public.push_key() to authenticated;

-- Looks once a minute, inside the database. It wakes the function only when there is something to do.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.push_tick() returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_keys where pub is null) or exists (
    select 1 from public.push_devices d left join public.planner p on p.user_id = d.user_id
    where d.next_at is null or d.next_at <= now() or d.seen_rev is distinct from p.rev or d.test_at > coalesce(d.tested_at, '-infinity')
  ) then
    perform net.http_post(
      url := 'https://rwkbzgaihiyabkvpmpry.supabase.co' || '/functions/v1/notify',
      headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_jAmuHKbfyn1_a9fykuYWrw_ftC53QC5', 'x-planner-key', (select secret from public.push_keys)),
      timeout_milliseconds := 20000);
  end if;
end $$;
revoke all on function private.push_tick() from public, anon, authenticated;

-- A new device, or "Send a test", does not wait for the minute.
create or replace function private.push_wake() returns trigger language plpgsql security definer set search_path = '' as
  $$ begin perform private.push_tick(); return null; end $$;
revoke all on function private.push_wake() from public, anon, authenticated;
drop trigger if exists push_wake on public.push_devices;
create trigger push_wake after insert or update of test_at on public.push_devices for each statement execute function private.push_wake();

select cron.schedule('planner-notify', '* * * * *', 'select private.push_tick()');
select private.push_tick();
