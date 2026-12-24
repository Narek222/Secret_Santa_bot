-- ============================================================================
-- Secret Santa Telegram Bot - Supabase (PostgreSQL) schema
--
-- How to apply:
--   1. Open the Supabase dashboard -> SQL Editor -> New query.
--   2. Paste the whole file and press "Run".
--   Alternatively, with the Supabase CLI: `supabase db push` / `psql -f`.
--
-- The script is idempotent and safe to run more than once.
--
-- Security model:
--   The bot talks to Supabase only from the server (Next.js route handlers) with
--   the service role key. Row Level Security is enabled on every table with no
--   policies, so the anon/authenticated roles cannot read or modify any data.
-- ============================================================================

-- gen_random_uuid() lives in pgcrypto. It is pre-installed on Supabase, this
-- line only makes the script portable to plain PostgreSQL installations.
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- rooms: one row per Secret Santa game
-- ----------------------------------------------------------------------------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  creator_id bigint not null,
  budget text,
  event_date text,
  status text not null default 'waiting',
  created_at timestamptz not null default now(),
  constraint rooms_code_format_check check (code ~ '^[A-Z0-9]{6}$'),
  constraint rooms_status_check check (status in ('waiting', 'matched', 'revealed'))
);

comment on table public.rooms is 'Secret Santa games (rooms).';
comment on column public.rooms.code is 'Unique 6-character alphanumeric invite code.';
comment on column public.rooms.creator_id is 'Telegram user ID of the room creator.';
comment on column public.rooms.budget is 'Gift budget text agreed in the room, e.g. "5,000 - 10,000 դրամ".';
comment on column public.rooms.event_date is 'Optional free-text event date/time, e.g. "Դեկտեմբերի 30, 19:00".';
comment on column public.rooms.status is 'waiting = accepting participants, matched = pairs have been drawn, revealed = Santas have been revealed.';

-- ----------------------------------------------------------------------------
-- participants: players who joined a room and their draw results
-- ----------------------------------------------------------------------------
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  telegram_id bigint not null,
  full_name text not null,
  username text,
  wishlist text,
  anti_wishlist text,
  gift_status text not null default 'preparing',
  target_telegram_id bigint,
  joined_at timestamptz not null default now(),
  constraint participants_room_telegram_unique unique (room_id, telegram_id),
  constraint participants_gift_status_check check (gift_status in ('preparing', 'ready'))
);

comment on table public.participants is 'Players of a room.';
comment on column public.participants.anti_wishlist is 'Items the participant does NOT want to receive.';
comment on column public.participants.gift_status is 'Whether the participant has prepared their gift: preparing | ready.';
comment on column public.participants.target_telegram_id is 'Telegram user ID of the recipient assigned to this participant after the draw.';

-- ----------------------------------------------------------------------------
-- user_states: lightweight conversation state for each Telegram user
-- ----------------------------------------------------------------------------
create table if not exists public.user_states (
  telegram_id bigint primary key,
  state text,
  active_room_id uuid references public.rooms (id) on delete set null,
  target_user_id bigint,
  updated_at timestamptz not null default now()
);

comment on table public.user_states is 'Conversation state of each Telegram user (AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY, AWAITING_CARD_MESSAGE).';
comment on column public.user_states.target_user_id is 'Telegram user ID the user is currently sending an anonymous message to.';

-- ----------------------------------------------------------------------------
-- Indexes for the queries used by the bot
-- ----------------------------------------------------------------------------
create index if not exists participants_room_id_idx on public.participants (room_id);
create index if not exists participants_telegram_id_idx on public.participants (telegram_id);
create index if not exists user_states_active_room_id_idx on public.user_states (active_room_id);
create index if not exists user_states_target_user_id_idx on public.user_states (target_user_id);

-- ----------------------------------------------------------------------------
-- Keep user_states.updated_at fresh on every update
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists user_states_set_updated_at on public.user_states;
create trigger user_states_set_updated_at
  before update on public.user_states
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security: enabled, with no policies.
-- Only the service role (used exclusively by the server) can access the tables.
-- ----------------------------------------------------------------------------
alter table public.rooms enable row level security;
alter table public.participants enable row level security;
alter table public.user_states enable row level security;
