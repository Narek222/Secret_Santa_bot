-- ============================================================================
-- Secret Santa Telegram Bot - Supabase migration v6
--
-- Adds:
--   * participants.gift_received: recipient confirmation that the gift arrived.
--   * user_states support for AWAITING_CARD_MESSAGE (personalized holiday gift
--     card wish message flow) and AWAITING_THANK_YOU_NOTE (anonymous thank-you
--     note after the recipient confirms the gift was received).
--
-- How to apply:
--   1. Open the Supabase dashboard -> SQL Editor -> New query.
--   2. Paste the whole file and press "Run".
--   Alternatively, with the Supabase CLI: `supabase db push` / `psql -f`.
--
-- The script is idempotent and safe to run more than once.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- participants: whether the recipient has confirmed receiving their gift
-- ----------------------------------------------------------------------------
alter table public.participants
  add column if not exists gift_received boolean not null default false;

comment on column public.participants.gift_received is
  'Whether the recipient confirmed that their Secret Santa gift was received.';

-- ----------------------------------------------------------------------------
-- user_states: document the new conversation states.
-- user_states.state is free text, so no constraint changes are needed.
-- ----------------------------------------------------------------------------
comment on column public.user_states.state is
  'Conversation state: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY, AWAITING_CARD_MESSAGE, AWAITING_THANK_YOU_NOTE.';

comment on table public.user_states is
  'Conversation state of each Telegram user: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY, AWAITING_CARD_MESSAGE, AWAITING_THANK_YOU_NOTE.';
