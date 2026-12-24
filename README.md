# 🎅 Secret Santa Telegram Bot

A production-ready Secret Santa (gift exchange) Telegram bot built with **Next.js (App Router)**, **TypeScript** and **Supabase**, designed to be deployed on **Vercel** and driven by **Telegram webhooks**.

Users create a gift-exchange room, share one invite link with friends, write their wishlists, and the bot secretly draws a derangement (nobody gets themselves) and sends every participant a private message with their assigned recipient, that person's `@username`, the room budget and their wishlist.

> **Language rule:** all code, comments, identifiers, database schema and documentation are in English. Every user-facing Telegram message, inline button and callback alert is in natural, friendly **Armenian (Հայերեն)** and lives in [`src/lib/messages.ts`](src/lib/messages.ts).

---

## ✨ Features

- **Room creation**: 6-character alphanumeric invite code (unambiguous alphabet, uniqueness enforced by the database + retry on collision).
- **Private-chat game flow**: budget entry, wishlist entry, edit wishlist, participant list (with who has submitted a wishlist), pair drawing.
- **Deep-link invites**: `https://t.me/<BOT_USERNAME>?start=room_<CODE>`.
- **Fair, secret draw**: Sattolo's algorithm produces a uniformly random single cycle (a valid derangement), verified again before saving.
- **Safe draw execution**: atomic `waiting → matched` claim prevents double draws; failed saves roll the room back to `waiting`; every participant is DMed with concurrency 5; delivery failures are reported to the creator.
- **Robust webhook**: always answers Telegram with HTTP `200` (even on processing errors) to avoid retry loops; optional constant-time secret-token verification; HTML escaping of all user content.
- **One-request setup endpoint**: `GET /api/telegram/setup` registers the webhook, its secret token, allowed updates and the Armenian command menu.
- **Tested**: 80+ Vitest tests covering the derangement algorithm, parsing, Armenian message builders, the full bot conversation flow and both API routes.

---

## 🧱 Tech stack

| Layer | Technology |
| --- | --- |
| Runtime / hosting | Node.js 20.9+ (Vercel serverless functions) |
| Framework | Next.js 16 (App Router, Route Handlers), React 19, TypeScript 5 |
| Database | Supabase (PostgreSQL) via `@supabase/supabase-js` with the service role key |
| Telegram | Telegram Bot API over HTTPS (`fetch`, no extra bot framework) |
| Tests | Vitest |

---

## 📁 Project structure

```text
supabase/
  schema.sql                       # Tables, constraints, indexes, trigger, RLS
src/
  app/
    api/telegram/webhook/route.ts  # POST: Telegram webhook (always 200 to Telegram)
    api/telegram/setup/route.ts    # GET: registers the webhook + command menu
    page.tsx, layout.tsx, globals.css  # Small Armenian landing page
  lib/
    bot.ts                         # All conversation flows (SecretSantaBot class)
    messages.ts                    # ALL Armenian user-facing texts & keyboards
    parsing.ts                     # Command, deep-link and callback parsing helpers
    derangement.ts                 # Sattolo shuffle, assignment builder, validator
    codes.ts                       # Invite code generation, validation, invite link
    constants.ts                   # Shared limits, callback prefixes, env-independent config
    store.ts                       # BotStore persistence interface
    supabase.ts                    # Lazy Supabase admin client (service role)
    supabase-store.ts              # Supabase implementation of BotStore
    telegram.ts                    # Telegram Bot API client, types, Messenger adapter
    security.ts                    # Constant-time compare, secret-token format check
    env.ts                         # Lazy environment variable accessors
    format.ts, logger.ts           # Escaping/normalization helpers, logging
tests/
  bot.test.ts                      # Full flow tests with an in-memory store + fake messenger
  derangement.test.ts, parsing.test.ts, messages.test.ts, routes.test.ts
  helpers/                         # In-memory store, fake messenger, update factories
.env.example                       # Environment variable template
```

---

## 🤖 Bot flow

All texts below are sent in Armenian; the strings live in `src/lib/messages.ts`.

| Trigger | Behavior |
| --- | --- |
| `/start` (private chat) | Welcome message explaining Secret Santa + inline button **`🎅 Ստեղծել նոր խաղ`** (`callback_data: create_room`). |
| `create_room` | Generates a unique 6-character code, inserts the `rooms` row, adds the creator to `participants`, sets `user_states.state = 'AWAITING_BUDGET'` and asks for the budget: *«Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)»*. Pressing create again while a draft awaits its budget resumes that draft instead of creating a duplicate. |
| Text while `AWAITING_BUDGET` | Validates the text (1–120 chars, whitespace collapsed), saves `rooms.budget`, moves the state to `AWAITING_WISHLIST` and asks for the wishlist. |
| `/start room_<CODE>` | Checks the room exists and is `waiting` (`matched` rooms get a friendly "game already started" message). Adds the user to `participants` if missing, sets state `AWAITING_WISHLIST`, shows the room budget and asks for the wishlist. Existing participants who already submitted a wishlist simply get their room card again. |
| Text while `AWAITING_WISHLIST` | Validates the wishlist (1–1000 chars), saves it to the participant row, clears `user_states`, and sends the confirmation card with: room code, budget, participant count, the user's wishlist, the shareable invite link `https://t.me/<BOT_USERNAME>?start=room_<CODE>` and inline buttons (see below). |
| `edit_wishlist_<roomId>` | `✏️ Փոխել ցանկությունները` — re-enters `AWAITING_WISHLIST` for a `waiting` room and shows the current wishlist before asking for a new one. Refused once the room is `matched`. |
| `participants_<roomId>` | `👥 Մասնակիցների ցուցակ` — edits the card into the numbered participant list (name, `@username`, "Դուք" marker, ✅/⏳ wishlist status, count) with a `⬅️ Հետ` button (`back_<roomId>`). |
| `back_<roomId>` | Restores the room card in place (status-aware: no edit/draw buttons when `matched`). |
| `draw_<roomId>` | `🎲 Բաժանել զույգերին` (shown to the creator only). Verifies requester = `creator_id`, room `waiting`, and at least 3 participants (otherwise callback alert **`Անհրաժեշտ է առնվազն 3 մասնակից`**). Claims the room atomically, builds and validates a cyclic derangement, saves `target_telegram_id` for every participant, clears pending states, DMs every participant their recipient (name, `@username` if available, budget, wishlist), refreshes the creator's card and sends the creator a success summary. |

**Callback buttons on the room card**

```text
[ ✏️ Փոխել ցանկությունները ] [ 👥 Մասնակիցների ցուցակ ]
[ 🎲 Բաժանել զույգերին ]            ← only the creator, only while waiting
```

**Additional commands**

- `/help` — Armenian help text.
- `/cancel` — cancels the current input; a draft room waiting for its budget is deleted.
- Unknown text without an active state answers with a short hint and the create-room button.

**Group chats:** the game is managed in private chats only. `/start` in a group receives a short Armenian reply with a URL button that opens the private chat (with the room payload preserved for invite links); all other group messages are ignored, and callback buttons pressed in a group are refused with an alert. This keeps wishlists and assignments private.

**HTML safety:** every message is sent with `parse_mode: "HTML"` and all dynamic values (names, usernames, budgets, wishlists) are escaped with `escapeHtml`. The participants list has both a count limit and a character budget so it always stays below Telegram's 4096-character limit.

### Drawing algorithm (`src/lib/derangement.ts`)

`createDerangement` implements **Sattolo's algorithm**: like Fisher–Yates, but each element `i` (from `n-1` down to `1`) is swapped with a uniformly chosen index `j` strictly below `i`, using `crypto.randomInt`. The result is a uniformly random permutation consisting of a single cycle of length `n`, so for `n ≥ 2` no participant keeps their own position. `buildAssignments` links each element of the cycle to the next one (`a[i] → a[(i+1) mod n]`), and `isValidDerangement` re-verifies that every giver maps to an existing, different participant and that every participant is targeted exactly once before anything is saved.

---

## 🚀 Setup guide

### Prerequisites

- Node.js **20.9+** (Node 24 recommended) and npm
- A Telegram bot created via [@BotFather](https://t.me/BotFather)
- A Supabase project ([supabase.com](https://supabase.com))
- A Vercel account (for production) and optionally a tunnel such as `cloudflared`, `ngrok` or `localtunnel` for local webhook testing

### 1. Create the Telegram bot

1. Open [@BotFather](https://t.me/BotFather), send `/newbot`, choose a name and a username ending with `bot`.
2. Copy the **bot token** (`TELEGRAM_BOT_TOKEN`) and the **username** without `@` (`TELEGRAM_BOT_USERNAME`).
3. That's all — the webhook and the command menu are registered by the setup endpoint.

### 2. Create the Supabase database

1. Create a new Supabase project.
2. Open **SQL Editor → New query**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. The script is idempotent and safe to re-run.
3. Copy **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`) and the **`service_role` secret key** (`SUPABASE_SERVICE_ROLE_KEY`) from **Project Settings → API**.

The schema enables Row Level Security on all three tables with **no policies**, so only the service role (used exclusively by server-side code) can access them. Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser and never prefix it with `NEXT_PUBLIC_`.

#### Tables

| Table | Columns |
| --- | --- |
| `rooms` | `id uuid pk default gen_random_uuid()`, `code text unique not null` (check: 6 uppercase alphanumerics), `creator_id bigint not null`, `budget text`, `status text not null default 'waiting'` (check: `waiting` \| `matched`), `created_at timestamptz not null default now()` |
| `participants` | `id uuid pk default gen_random_uuid()`, `room_id uuid not null references rooms(id) on delete cascade`, `telegram_id bigint not null`, `full_name text not null`, `username text`, `wishlist text`, `target_telegram_id bigint`, `joined_at timestamptz not null default now()`, unique `(room_id, telegram_id)` |
| `user_states` | `telegram_id bigint pk`, `state text` (`AWAITING_BUDGET`, `AWAITING_WISHLIST`), `active_room_id uuid references rooms(id) on delete set null`, `updated_at timestamptz not null default now()` (kept fresh by a trigger) |

Additional indexes cover `participants(room_id)`, `participants(telegram_id)` and `user_states(active_room_id)`.

### 3. Environment variables

Copy `.env.example` to `.env.local` and fill in the values:

| Variable | Required | Description |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | yes | Bot token from @BotFather. |
| `TELEGRAM_BOT_USERNAME` | yes | Bot username without `@` (used for invite links and the landing page button). |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase service role key. Server-side only. |
| `WEBHOOK_SECRET_TOKEN` | recommended | Shared secret checked on webhook requests (`X-Telegram-Bot-Api-Secret-Token`) and required to call the setup endpoint. Telegram only allows `A-Z a-z 0-9 _ -` (1–256 characters). When empty, both checks are disabled. |
| `OPENAI_API_KEY` | optional | Enables AI-generated Armenian gift ideas via OpenAI. Falls back to the built-in keyword engine when empty. |
| `GEMINI_API_KEY` | optional | Enables AI-generated Armenian gift ideas via Google Gemini. Also falls back when empty or on API failure. |

Environment variables are read lazily at request time, so `next build` works without secrets.

### 4. Run locally

```bash
npm install
npm run dev
```

Telegram can only deliver webhooks to a public **HTTPS** URL, so expose port 3000 through a tunnel, for example:

```bash
cloudflared tunnel --url http://localhost:3000
# or: ngrok http 3000
# or: npx localtunnel --port 3000
```

Then register the webhook (set `WEBHOOK_SECRET_TOKEN` in `.env.local` first; the secret must match):

```bash
curl "https://<your-tunnel-host>/api/telegram/setup?secret=<WEBHOOK_SECRET_TOKEN>"
```

The setup route derives the webhook URL from the request host, so calling it through the tunnel registers `https://<your-tunnel-host>/api/telegram/webhook`. Open your bot in Telegram and send `/start`.

### 5. Deploy to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket and **Import** it in Vercel (the Next.js preset is detected automatically; no `vercel.json` is needed).
2. In **Project Settings → Environment Variables**, add `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and (recommended) `WEBHOOK_SECRET_TOKEN` for Production (and Preview if you use it).
3. Deploy.
4. Register the webhook once the deployment is live:

```bash
curl "https://<your-vercel-domain>/api/telegram/setup?secret=<WEBHOOK_SECRET_TOKEN>"
# without WEBHOOK_SECRET_TOKEN: curl "https://<your-vercel-domain>/api/telegram/setup"
```

A successful call returns JSON like:

```json
{
  "ok": true,
  "webhookUrl": "https://<your-vercel-domain>/api/telegram/webhook",
  "secretTokenEnabled": true,
  "dropPendingUpdates": false,
  "setWebhook": true,
  "setMyCommands": true
}
```

Re-run the setup call whenever the public domain or `WEBHOOK_SECRET_TOKEN` changes. The webhook route exports `maxDuration = 60` so large rooms have time to receive all private messages.

> Tip: use `?drop_pending_updates=true` on the first registration (or when switching domains) to discard updates queued while no webhook was active.

---

## 🔌 API endpoints

### `POST /api/telegram/webhook`

Receives Telegram updates (`message` and `callback_query` only).

- If `WEBHOOK_SECRET_TOKEN` is configured, the request must carry the matching `X-Telegram-Bot-Api-Secret-Token` header (compared in constant time); otherwise the route answers `401`.
- Any request that passes the security check receives **HTTP `200` `{ "ok": true }`** — even for malformed JSON or unexpected processing errors (the error is logged, and the user gets a friendly Armenian error message when possible). This prevents Telegram from retrying the same update in a loop.
- The bot logic (`SecretSantaBot.handleUpdate`) never throws; errors are logged with context and reported to the user.

### `GET /api/telegram/setup`

Registers the webhook via `setWebhook` and, as a non-fatal bonus, uploads the Armenian command menu via `setMyCommands`.

| Query parameter | Description |
| --- | --- |
| `secret` | Required when `WEBHOOK_SECRET_TOKEN` is set. May also be sent as the `x-setup-secret` header or `Authorization: Bearer <secret>`. |
| `url` | Optional public base URL of the app (or the full webhook URL). Must be `https://`. Defaults to the origin derived from the request (`x-forwarded-host` / `x-forwarded-proto` on Vercel, otherwise `Host`). `/api/telegram/webhook` is appended when missing. |
| `drop_pending_updates` | Optional; `true` drops updates queued before the webhook was registered. |

Responses: `200` with the JSON summary above, `400` for invalid input or an invalid secret format, `401` for a missing/wrong setup secret, `502` when Telegram rejects `setWebhook`, `500` for missing configuration or unexpected errors.

### `GET /`

A small Armenian landing page describing the bot (links to `https://t.me/<TELEGRAM_BOT_USERNAME>` when the variable is configured).

---

## 🔐 Security & reliability notes

- **Service role isolation**: `SUPABASE_SERVICE_ROLE_KEY` is only read in server modules; RLS without policies blocks anon/authenticated access.
- **Webhook authentication**: optional `secret_token` passed to `setWebhook` and verified on every request with SHA-256 + `timingSafeEqual`.
- **Setup endpoint protection**: the same `WEBHOOK_SECRET_TOKEN` guards `GET /api/telegram/setup`; without it the endpoint is public by design (as requested), so set the secret in production.
- **No HTML injection**: every dynamic value in HTML-formatted messages is escaped (`&`, `<`, `>`), including wishlists containing markup.
- **Idempotent participants**: the unique `(room_id, telegram_id)` constraint plus an `ON CONFLICT DO NOTHING` upsert prevents duplicates even on concurrent deep-link opens.
- **Concurrent-safe draw**: `claimRoomForDraw` performs `UPDATE rooms SET status = 'matched' WHERE id = ? AND status = 'waiting'` and only the winning request proceeds; the participant list is re-read after the claim; any failure while computing/saving assignments clears targets and restores `status = 'waiting'`.
- **Partial delivery**: if a participant blocked the bot, the remaining messages are still delivered and the creator receives a summary that includes how many participants could not be reached.
- **Input validation**: UUID format check before any room lookup from callback data, budget ≤ 120 chars, wishlist ≤ 1000 chars, room codes normalized to uppercase, Telegram deep-link payloads sanitized before building group URL buttons.
- **Group safety**: wishlists, budgets and assignments are only handled in private chats.

---

## 🧪 Tests & quality checks

```bash
npm test           # Vitest: 82 tests
npm run lint       # ESLint (Next.js core-web-vitals + TypeScript rules)
npm run typecheck  # tsc --noEmit
npm run build      # Production build
```

Coverage highlights:

- `tests/derangement.test.ts` — single-cycle property for sizes 3–60, no fixed points, deterministic Sattolo trace, validator edge cases, both 3-element cycles reachable.
- `tests/parsing.test.ts` — command/mention parsing, deep-link payloads, callback parsing and 64-byte payload limits, bounded concurrency helper.
- `tests/messages.test.ts` — required Armenian button labels and alert text, HTML escaping, invite links, keyboard layouts, participant list truncation and message-length limits.
- `tests/bot.test.ts` — full conversation flows using an in-memory `BotStore` and a fake `Messenger`: creation, budget/wishlist validation, deep-link joins, duplicate-tap handling, edits, participants list and back navigation, cancel, draw alerts, valid derangement + DMs + creator summary, rollback on failure, partial delivery, group-chat behavior, unknown input.
- `tests/routes.test.ts` — webhook always-200 behavior, secret-token verification, setup URL derivation (including Vercel forwarding headers and `?url=`), mocked Telegram API calls, error mapping.

---

## 🛠 Troubleshooting

| Symptom | What to check |
| --- | --- |
| Bot does not answer `/start` | Open `GET /api/telegram/setup` again and verify `ok: true` and the `webhookUrl`; check Vercel function logs for `[secret-santa]` entries; make sure all required env vars are set for the deployed environment. |
| `401` from `/api/telegram/setup` | Pass `?secret=<WEBHOOK_SECRET_TOKEN>` (or the `x-setup-secret` header). |
| `400` about `WEBHOOK_SECRET_TOKEN` | The token contains characters outside `A-Z a-z 0-9 _ -`; change it to an allowed value and re-run setup. |
| Creator sees a ⚠️ warning after the draw | One or more participants blocked the bot, so their private message could not be delivered. All other messages were sent. |
| Draw button answers "Զույգերն արդեն բաշխված են։" | The pairs for that room are already drawn; a repeated or stale button press cannot draw again. |
| Webhook stopped after changing the domain | Re-run `/api/telegram/setup` on the new domain (optionally with `drop_pending_updates=true`). |
| Budget or wishlist rejected | Limits: budget ≤ 120 characters, wishlist ≤ 1000 characters, both must be non-empty. |

---

## 📄 License

MIT — use it, fork it, and spread some holiday cheer. 🎄
