-- ============================================================================
-- Secret Santa Telegram Bot - Supabase migration v5
--
-- Adds:
--   * feedback_messages: questions, suggestions and bug reports sent by users
--     to the bot admin, including the admin's reply and processing status.
--   * user_states support for AWAITING_FEEDBACK and AWAITING_ADMIN_REPLY.
--
-- How to apply:
--   1. Open the Supabase dashboard -> SQL Editor -> New query.
--   2. Paste the whole file and press "Run".
--   Alternatively, with the Supabase CLI: `supabase db push` / `psql -f`.
--
-- The script is idempotent and safe to run more than once.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- feedback_messages: user feedback forwarded to the bot admin
-- ----------------------------------------------------------------------------
create table if not exists public.feedback_messages (
  id uuid primary key default gen_random_uuid(),
  sender_telegram_id bigint not null,
  sender_name text not null,
  sender_username text,
  message text not null,
  admin_reply text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  constraint feedback_messages_status_check check (status in ('open', 'replied'))
);

comment on table public.feedback_messages is
  'Questions, suggestions and bug reports sent by bot users to the admin.';
comment on column public.feedback_messages.sender_telegram_id is
  'Telegram user ID of the user who submitted the feedback.';
comment on column public.feedback_messages.sender_name is
  'Display name of the user who submitted the feedback.';
comment on column public.feedback_messages.sender_username is
  'Telegram username of the user without the leading "@", when available.';
comment on column public.feedback_messages.message is
  'Feedback text submitted by the user.';
comment on column public.feedback_messages.admin_reply is
  'Reply sent by the admin to the user, when answered.';
comment on column public.feedback_messages.status is
  'Processing status: open = awaiting an admin reply, replied = answered by the admin.';

create index if not exists feedback_messages_sender_idx
  on public.feedback_messages (sender_telegram_id);
create index if not exists feedback_messages_status_created_idx
  on public.feedback_messages (status, created_at);

-- ----------------------------------------------------------------------------
-- Row Level Security: enabled, with a deny-all policy for anon/authenticated.
-- Only the service role (used exclusively by the server) can access the table.
-- ----------------------------------------------------------------------------
alter table public.feedback_messages enable row level security;

revoke all on table public.feedback_messages from anon;
revoke all on table public.feedback_messages from authenticated;
grant all privileges on table public.feedback_messages to service_role;

drop policy if exists "deny_all_feedback" on public.feedback_messages;
create policy "deny_all_feedback"
  on public.feedback_messages
  for all
  using (false);

-- ----------------------------------------------------------------------------
-- user_states: support feedback input and admin reply conversation states.
-- active_feedback_id links an AWAITING_ADMIN_REPLY state to the feedback row.
-- ----------------------------------------------------------------------------
alter table public.user_states
  add column if not exists active_feedback_id uuid
  references public.feedback_messages (id) on delete set null;

comment on column public.user_states.active_feedback_id is
  'Feedback message the admin is currently replying to (used by AWAITING_ADMIN_REPLY).';

comment on column public.user_states.state is
  'Conversation state: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY.';

comment on table public.user_states is
  'Conversation state of each Telegram user: AWAITING_BUDGET, AWAITING_EVENT_DATE, AWAITING_WISHLIST, AWAITING_ANTI_WISHLIST, AWAITING_ANON_MSG_TO_RECIPIENT, AWAITING_ANON_MSG_TO_SANTA, AWAITING_FEEDBACK, AWAITING_ADMIN_REPLY.';

create index if not exists user_states_active_feedback_id_idx
  on public.user_states (active_feedback_id);
