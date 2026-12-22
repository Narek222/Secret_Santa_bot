-- ============================================================================
-- Secret Santa Telegram Bot - Supabase migration v4
--
-- Adds:
--   * room_exclusions: creator-defined mutual pairs that must not gift each
--     other (e.g. spouses, siblings).
--
-- How to apply:
--   1. Open the Supabase dashboard -> SQL Editor -> New query.
--   2. Paste the whole file and press "Run".
--   Alternatively, with the Supabase CLI: `supabase db push` / `psql -f`.
--
-- The script is idempotent and safe to run more than once.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- room_exclusions: per-room mutual gifting exclusions
-- ----------------------------------------------------------------------------
create table if not exists public.room_exclusions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_a_telegram_id bigint not null,
  user_b_telegram_id bigint not null,
  created_at timestamptz not null default now(),
  constraint room_exclusions_room_pair_unique
    unique (room_id, user_a_telegram_id, user_b_telegram_id),
  constraint room_exclusions_distinct_users_check
    check (user_a_telegram_id <> user_b_telegram_id)
);

comment on table public.room_exclusions is
  'Mutual exclusion pairs: the two participants must not be matched as giver and receiver in either direction.';
comment on column public.room_exclusions.user_a_telegram_id is
  'First Telegram user ID of the excluded pair (normalized as min of the two IDs).';
comment on column public.room_exclusions.user_b_telegram_id is
  'Second Telegram user ID of the excluded pair (normalized as max of the two IDs).';

create index if not exists room_exclusions_room_id_idx
  on public.room_exclusions (room_id);

-- ----------------------------------------------------------------------------
-- Row Level Security: enabled, with a deny-all policy for anon/authenticated.
-- Only the service role (used exclusively by the server) can access the table.
-- ----------------------------------------------------------------------------
alter table public.room_exclusions enable row level security;

revoke all on table public.room_exclusions from anon;
revoke all on table public.room_exclusions from authenticated;
grant all privileges on table public.room_exclusions to service_role;

drop policy if exists "deny_all_exclusions" on public.room_exclusions;
create policy "deny_all_exclusions"
  on public.room_exclusions
  for all
  using (false);
