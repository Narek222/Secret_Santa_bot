-- ============================================================================
-- Secret Santa Telegram Bot - Supabase migration v2
--
-- Adds support for anonymous chat (Santa <-> Recipient) and room dashboards.
--
-- How to apply:
--   1. Open the Supabase dashboard -> SQL Editor -> New query.
--   2. Paste the whole file and press "Run".
--   Alternatively, with the Supabase CLI: `supabase db push` / `psql -f`.
--
-- The script is idempotent and safe to run more than once.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- user_states: store who the user is currently messaging anonymously
-- ----------------------------------------------------------------------------
alter table public.user_states
  add column if not exists target_user_id bigint;

comment on column public.user_states.target_user_id is
  'Telegram user ID the user is currently sending an anonymous message to (used by the anonymous chat states).';

comment on table public.user_states is
  'Conversation state of each Telegram user (AWAITING_BUDGET, AWAITING_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA).';

-- ----------------------------------------------------------------------------
-- Index to quickly find pending anonymous conversations targeting a user.
-- ----------------------------------------------------------------------------
create index if not exists user_states_target_user_id_idx
  on public.user_states (target_user_id);
