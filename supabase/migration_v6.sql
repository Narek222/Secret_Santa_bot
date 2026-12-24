-- ============================================================================
-- Secret Santa Telegram Bot - Supabase migration v6
--
-- Adds:
--   * user_states support for AWAITING_CARD_MESSAGE (personalized holiday
--     gift card wish message flow).
--
-- No table or column changes are required: user_states.state is free text.
-- This migration refreshes the schema documentation comments so the new
-- state is discoverable.
--
-- The script is idempotent and safe to run more than once.
-- ============================================================================

comment on column public.user_states.state is
  'Conversation state: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY, AWAITING_CARD_MESSAGE.';

comment on table public.user_states is
  'Conversation state of each Telegram user: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY, AWAITING_CARD_MESSAGE.';
