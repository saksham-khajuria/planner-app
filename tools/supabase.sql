-- Run once in the Supabase SQL Editor. One row per account, readable and writable only by its owner.
-- Then add your user under Authentication, and turn off new sign-ups.
create table public.planner (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  rev        bigint not null default 1,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.planner enable row level security;

revoke all on public.planner from anon, authenticated;
grant select, insert, update on public.planner to authenticated;

create policy "read own planner" on public.planner
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "create own planner" on public.planner
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "update own planner" on public.planner
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
