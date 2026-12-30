-- Safha (صفحة): what a signed-in reader keeps, so it follows them to their other devices. One row per reader and kind
-- ("positions", "highlights", ...), holding JSON. The app merges on its side (src/domain/sync.ts).
--
-- This project is shared with Zubda (repo Courses): the same people and passwords. Nothing of Zubda's is touched here.
-- "Delete my account" is Zubda's public.delete_my_account() (its migration 0001): these rows go with the account.
--
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to run twice.

create table if not exists public.safha_state (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  key text not null check (key in ('positions', 'highlights', 'bookmarks', 'libraries', 'reading', 'hidden')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 2000000),
  -- Goes up by one with every change. The app saves only over the copy it has read ("where rev = ..."), so two devices
  -- can't overwrite each other
  rev bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.safha_state enable row level security;

-- Signed-out visitors can touch nothing; a reader only their own rows.
revoke all on public.safha_state from anon, authenticated;
grant select, insert, update, delete on public.safha_state to authenticated;

drop policy if exists "own safha state: select" on public.safha_state;
drop policy if exists "own safha state: insert" on public.safha_state;
drop policy if exists "own safha state: update" on public.safha_state;
drop policy if exists "own safha state: delete" on public.safha_state;
create policy "own safha state: select" on public.safha_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "own safha state: insert" on public.safha_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own safha state: update" on public.safha_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own safha state: delete" on public.safha_state for delete to authenticated using ((select auth.uid()) = user_id);

-- The number and the time are the server's, never the app's.
create or replace function public.touch_safha_state() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.key := old.key;
    new.rev := old.rev + 1;
  else
    new.rev := 1;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists safha_state_touch on public.safha_state;
create trigger safha_state_touch before insert or update on public.safha_state
  for each row execute function public.touch_safha_state();
