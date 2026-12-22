-- ============================================================================
-- Secret Santa Telegram Bot - Supabase migration v3
--
-- Adds:
--   * rooms.event_date and the "revealed" room status
--   * participants.anti_wishlist and participants.gift_status
--   * new user_states values for event date and anti-wishlist input
--
-- How to apply:
--   1. Open the Supabase dashboard -> SQL Editor -> New query.
--   2. Paste the whole file and press "Run".
--   Alternatively, with the Supabase CLI: `supabase db push` / `psql -f`.
--
-- The script is idempotent and safe to run more than once.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- rooms: optional event date and the end-of-game "revealed" status
-- ----------------------------------------------------------------------------
alter table public.rooms
  add column if not exists event_date text;

comment on column public.rooms.event_date is
  'Optional free-text event date/time, e.g. "Դեկտեմբերի 30, 19:00".';

comment on column public.rooms.status is
  'Game lifecycle status: waiting = accepting participants, matched = pairs have been drawn, revealed = Santas have been publicly revealed.';

alter table public.rooms drop constraint if exists rooms_status_check;
alter table public.rooms
  add constraint rooms_status_check check (status in ('waiting', 'matched', 'revealed'));

-- ----------------------------------------------------------------------------
-- participants: anti-wishlist ("what NOT to gift") and gift-ready tracking
-- ----------------------------------------------------------------------------
alter table public.participants
  add column if not exists anti_wishlist text;

alter table public.participants
  add column if not exists gift_status text not null default 'preparing';

update public.participants
  set gift_status = 'preparing'
  where gift_status is null;

comment on column public.participants.anti_wishlist is
  'Items the participant does NOT want to receive (allergies, unwanted gifts, etc.).';

comment on column public.participants.gift_status is
  'Whether the participant has prepared their gift: preparing | ready.';

alter table public.participants drop constraint if exists participants_gift_status_check;
alter table public.participants
  add constraint participants_gift_status_check check (gift_status in ('preparing', 'ready'));

-- ----------------------------------------------------------------------------
-- user_states: document the supported conversation states
-- ----------------------------------------------------------------------------
comment on table public.user_states is
  'Conversation state of each Telegram user: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA.';
