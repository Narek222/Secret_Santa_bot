/**
 * All user-facing Telegram texts and keyboards.
 *
 * LANGUAGE RULE: every string in this file is shown to Telegram users and must
 * stay in natural, friendly Armenian (Հայերեն). Emojis are part of the UI.
 *
 * Dynamic values (names, usernames, budgets, wishlists) must always pass
 * through `escapeHtml` because messages are sent with parse_mode = "HTML".
 */

import { buildInviteLink } from "./codes";
import {
  ANON_MESSAGE_MAX_LENGTH,
  BUDGET_MAX_LENGTH,
  CALLBACK,
  PARTICIPANTS_LIST_LIMIT,
  WISHLIST_MAX_LENGTH,
} from "./constants";
import { escapeHtml, normalizeUsername, truncate } from "./format";
import type { InlineKeyboardButton, InlineKeyboardMarkup } from "./telegram";
import type { Participant, Room } from "./types";

// ---------------------------------------------------------------------------
// Button labels
// ---------------------------------------------------------------------------

export const BUTTONS = {
  CREATE_ROOM: "🎅 Ստեղծել նոր խաղ",
  MY_GAMES: "🏠 Իմ խաղերը",
  EDIT_WISHLIST: "✏️ Փոխել ցանկությունները",
  PARTICIPANTS: "👥 Մասնակիցների ցուցակ",
  DRAW: "🎲 Բաժանել զույգերին",
  REMOVE_PARTICIPANT: "🗑 Հեռացնել մասնակցի",
  BACK: "⬅️ Հետ",
  JOIN_GAME: "🎁 Միանալ խաղին",
  OPEN_BOT: "🎅 Բացել բոտը",
  ANON_TO_RECIPIENT: "✉️ Անանուն հաղորդագրություն գրել",
  REPLY_TO_SANTA: "↩️ Պատասխանել Սանտային",
  WRITE_AGAIN: "✉️ Նորից գրել",
  CANCEL: "❌ Չեղարկել",
} as const;

// ---------------------------------------------------------------------------
// Callback query alerts (shown as a popup / toast by Telegram)
// ---------------------------------------------------------------------------

export const ALERTS = {
  NOT_ENOUGH_PARTICIPANTS: "Անհրաժեշտ է առնվազն 3 մասնակից",
  ONLY_CREATOR_CAN_DRAW: "Միայն խաղի ստեղծողը կարող է բաշխել զույգերը։",
  ALREADY_MATCHED: "Զույգերն արդեն բաշխված են։",
  ROOM_NOT_FOUND: "Խաղը չի գտնվել։",
  NOT_PARTICIPANT: "Դուք այս խաղի մասնակիցը չեք։",
  GAME_ALREADY_STARTED: "🎲 Խաղն արդեն մեկնարկել է, ուստի ցանկությունը փոխել հնարավոր չէ։",
  PRIVATE_CHAT_ONLY:
    "Խաղի կառավարումը հասանելի է միայն բոտի անձնական զրույցում։ Բացեք բոտի հետ զրույցը և ուղարկեք /start։",
  UNKNOWN_ACTION: "Գործողությունը հնացել է։ Ուղարկեք /start՝ նորից սկսելու համար։",
  ONLY_CREATOR_CAN_MANAGE: "Միայն խաղի ստեղծողը կարող է հեռացնել մասնակիցներին։",
  CANNOT_REMOVE_CREATOR: "Խաղի ստեղծողին հնարավոր չէ հեռացնել։",
  PARTICIPANT_NOT_FOUND: "Մասնակիցը չի գտնվել։",
  ANON_ONLY_AFTER_DRAW:
    "Անանուն հաղորդագրություն կարող եք ուղարկել միայն այն բանից հետո, երբ զույգերը բաշխված կլինեն։",
  ANON_TARGET_NOT_FOUND: "Չհաջողվեց գտնել հասցեատիրոջը։",
  ANON_NOT_RECIPIENT: "Այս հաղորդագրությանը կարող է պատասխանել միայն ստացողը։",
} as const;

// ---------------------------------------------------------------------------
// Static texts
// ---------------------------------------------------------------------------

export const NON_TEXT_MESSAGE_TEXT = "🤔 Խնդրում ենք ուղարկել տեքստային հաղորդագրություն։";

export const GENERIC_ERROR_TEXT =
  "😔 Ցավոք, ինչ-որ բան սխալ գնաց։ Խնդրում ենք փորձել մի փոքր ուշ։";

export const UNKNOWN_COMMAND_TEXT =
  "🤔 Այս հրամանը չեմ ճանաչում։ Օգնության համար ուղարկեք /help։";

export const CANCEL_NOTHING_TEXT =
  "🤷 Չեղարկելու համար ակտիվ գործողություն չկա։ Նոր խաղ սկսելու համար ուղարկեք /start։";

export const CANCEL_BUDGET_TEXT =
  "❌ Խաղի ստեղծումը չեղարկված է։ Նոր խաղ սկսելու համար ուղարկեք /start։";

export const CANCEL_WISHLIST_TEXT =
  "❌ Ցանկության լրացումը չեղարկված է, և Ձեր պատասխանը չի պահպանվել։ Խաղին վերադառնալու համար նորից բացեք հրավերի հղումը։";

export const BUDGET_EMPTY_TEXT =
  "💰 Խնդրում ենք բյուջեն գրել տեքստով (օրինակ՝ 5,000 - 10,000 դրամ)։";

export const WISHLIST_EMPTY_TEXT =
  "📝 Ցանկությունը չի կարող դատարկ լինել։ Գրեք, թե ինչ նվեր կցանկանայիք ստանալ։";

export const GAME_NOT_READY_TEXT =
  "⏳ Այս խաղը դեռ պատրաստ չէ․ ստեղծողը դեռ չի նշել նվերի բյուջեն։ Փորձեք մի փոքր ուշ։";

export const ROOM_CONTEXT_LOST_TEXT =
  "😔 Ինչ-որ բան շփոթվեց, և չհաջողվեց գտնել Ձեր խաղը։ Խնդրում ենք նորից սկսել՝ ուղարկելով /start։";

export const WISHLIST_ROOM_MISSING_TEXT =
  "😔 Չհաջողվեց գտնել այն խաղը, որին միանում էիք։ Խնդրում ենք նորից բացել հրավերի հղումը։";

export const WISHLIST_GAME_STARTED_TEXT =
  "🎲 Ցավոք, այս խաղն արդեն մեկնարկել է, և զույգերը բաշխված են։ Ձեր ցանկությունը չհասցրեց պահպանվել։";

export const WISHLIST_NOT_PARTICIPANT_TEXT =
  "😔 Դուք այս խաղի մասնակիցների ցանկում չեք։ Խնդրում ենք նորից բացել հրավերի հղումը և միանալ խաղին։";

export const DRAW_FAILED_ROLLBACK_TEXT =
  "😔 Ցավոք, զույգերը բաշխելիս սխալ տեղի ունեցավ։ Խաղը վերադարձվել է նախկին վիճակին, այնպես որ կարող եք կրկին սեղմել «🎲 Բաժանել զույգերին» կոճակը։";

export const ANON_TO_RECIPIENT_PROMPT =
  "Գրեք ձեր հարցը կամ հաղորդագրությունը (ստացողը չի իմանա, թե ով եք դուք)․";

export const ANON_TO_SANTA_PROMPT =
  "Գրեք ձեր պատասխանը Գաղտնի Սանտային (նա չի իմանա, թե ով եք դուք)․";

export const ANON_EMPTY_TEXT =
  "🤔 Հաղորդագրությունը չի կարող դատարկ լինել։ Գրեք տեքստ և ուղարկեք։";

export const ANON_SENT_TO_RECIPIENT_TEXT =
  "✅ Ձեր անանուն հաղորդագրությունն ուղարկված է ստացողին։";

export const ANON_SENT_TO_SANTA_TEXT =
  "✅ Ձեր պատասխանն ուղարկված է Գաղտնի Սանտային։";

export const ANON_DELIVERY_FAILED_TEXT =
  "😔 Ցավոք, չհաջողվեց հաղորդագրությունը հասցնել հասցեատիրոջը։ Հնարավոր է՝ նա արգելափակել է բոտին։";

export const ANON_CONTEXT_LOST_TEXT =
  "😔 Ինչ-որ բան շփոթվեց, և չհաջողվեց ուղարկել հաղորդագրությունը։ Փորձեք նորից՝ բացելով /mygames։";

export const CANCEL_ANON_TEXT =
  "❌ Անանուն հաղորդագրությունն ուղարկելը չեղարկված է։";

export const MY_GAMES_EMPTY_TEXT = [
  "🏠 Դուք դեռ ոչ մի խաղի չեք ստեղծել կամ չեք միացել։",
  "",
  "🎅 Ստեղծեք նոր խաղ կամ միացեք ընկերոջ հրավերին։",
].join("\n");

export const GROUP_START_HINT_TEXT =
  "🎅 Secret Santa բոտն աշխատում է անձնական զրույցում։ Սեղմեք ներքևի կոճակը՝ խաղ ստեղծելու կամ հրավերին միանալու համար։";

export const GROUP_JOIN_HINT_TEXT =
  "🎁 Խաղին միանալու համար սեղմեք ներքևի կոճակը և շարունակեք բոտի հետ անձնական զրույցում։";

export const HELP_TEXT = [
  "🆘 Օգնություն",
  "",
  "🎅 Secret Santa-ն գաղտնի նվերների փոխանակման խաղ է ընկերների ու գործընկերների համար։ Բոտը զույգերին բաշխում է այնպես, որ ոչ ոք նվեր չստանա ինքն իրենից և ոչ ոք չիմանա, թե ումից է նվեր ստանում։",
  "",
  "Ինչպես սկսել․",
  "1. Ուղարկեք /start և սեղմեք «🎅 Ստեղծել նոր խաղ»։",
  "2. Նշեք նվերի բյուջեն և Ձեր նվերի ցանկությունները։",
  "3. Կիսվեք ստացված հրավերի հղումով ընկերների հետ, որ նրանք միանան խաղին։",
  "4. Երբ բոլորը միանան, սեղմեք «🎲 Բաժանել զույգերին»։ Բոտը յուրաքանչյուրին անձնական նամակով կուղարկի իր զույգի տվյալները։",
  "",
  "Հրամաններ․",
  "/start — սկսել նոր խաղ կամ միանալ հրավերով",
  "/mygames — տեսնել Ձեր խաղերը և դրանց կառավարումը",
  "/cancel — չեղարկել ընթացիկ գործողությունը",
  "/help — ցուցադրել այս օգնությունը",
].join("\n");

// ---------------------------------------------------------------------------
// Text builders
// ---------------------------------------------------------------------------

/** Welcome message for /start without a room payload. */
export function buildWelcomeText(firstName: string): string {
  const name = escapeHtml(firstName.trim() || "բարեկամ");
  return [
    `🎅 Բարև, ${name}։ Ես Secret Santa բոտն եմ՝ Ձմեռ պապի գաղտնի օգնականը։`,
    "",
    "Ահա թե ինչպես է աշխատում խաղը․",
    "1️⃣ Ստեղծում եք խաղ և նշում նվերի բյուջեն։",
    "2️⃣ Կիսվում եք հրավերի հղումով, և Ձեր ընկերները միանում են խաղին։",
    "3️⃣ Բոտը գաղտնի բաշխում է զույգերին․ Դուք իմանում եք, թե ում համար պետք է նվեր ընտրեք, իսկ թե ով է նվեր ընտրում Ձեզ համար՝ մնում է գաղտնիք։",
    "",
    "Պատրա՞ստ եք։ Սեղմեք ներքևի կոճակը և ստեղծեք Ձեր խաղը 👇",
  ].join("\n");
}

/** Sent right after a room has been created; asks the creator for the budget. */
export function buildCreateRoomPrompt(): string {
  return [
    "🎉 Նոր խաղը ստեղծված է։",
    "",
    "💰 Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)։",
  ].join("\n");
}

/** Re-sent when the creator taps "create" again while a draft room awaits its budget. */
export function buildResumeBudgetPrompt(): string {
  return [
    "⏳ Ձեր խաղը դեռ սպասում է բյուջեի նշմանը։",
    "",
    "💰 Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)։",
  ].join("\n");
}

export function buildBudgetTooLongText(): string {
  return `💰 Բյուջեն շատ երկար է․ գրեք այն ավելի կարճ՝ առավելագույնը ${BUDGET_MAX_LENGTH} նիշ։`;
}

/** Sent after the budget is saved; asks the creator for their wishlist. */
export function buildWishlistPromptAfterBudget(budget: string): string {
  return [
    `✅ Բյուջեն պահպանված է՝ <b>${escapeHtml(budget)}</b>`,
    "",
    "📝 Հիմա գրեք Ձեր նվերի ցանկությունները՝ ինչ նվեր կցանկանայիք ստանալ։",
    "Օրինակ՝ «Գիրք, տաք շարֆ կամ սուրճի բաժակ»։",
  ].join("\n");
}

/** Sent when a user joins a waiting room through a deep link. */
export function buildJoinRoomPrompt(budget: string, alreadyJoined: boolean): string {
  const intro = alreadyJoined
    ? "🎁 Դուք արդեն միացած եք այս խաղին։"
    : "🎉 Դուք հաջողությամբ միացել եք խաղին։";

  return [
    intro,
    "",
    `💰 Բյուջե՝ <b>${escapeHtml(budget)}</b>`,
    "",
    "📝 Գրեք Ձեր նվերի ցանկությունները՝ ինչ նվեր կցանկանայիք ստանալ։",
    "Օրինակ՝ «Գիրք, տաք շարֆ կամ սուրճի բաժակ»։",
  ].join("\n");
}

export function buildWishlistTooLongText(): string {
  return `📝 Ցանկությունը շատ երկար է․ առավելագույնը ${WISHLIST_MAX_LENGTH} նիշ։ Խնդրում ենք կրճատել այն և նորից ուղարկել։`;
}

/** Sent when the user taps "✏️ Փոխել ցանկությունները". */
export function buildEditWishlistPrompt(currentWishlist: string | null): string {
  const current = currentWishlist?.trim();

  if (current) {
    return [
      "✏️ Ցանկության փոփոխում",
      "",
      "📝 Ձեր ընթացիկ ցանկությունը՝",
      escapeHtml(current),
      "",
      "Գրեք նոր ցանկությունը մեկ հաղորդագրությամբ, և այն կփոխարինի նախորդին։",
    ].join("\n");
  }

  return [
    "✏️ Ցանկության փոփոխում",
    "",
    "📝 Դուք դեռ ցանկություն չեք նշել։ Գրեք Ձեր նվերի ցանկությունները մեկ հաղորդագրությամբ։",
  ].join("\n");
}

export function buildRoomNotFoundText(): string {
  return [
    "😔 Ցավոք, այս հղումով խաղ չի գտնվել։",
    "",
    "Հնարավոր է՝ հղումը սխալ է, կամ խաղը ջնջվել է։ Կարող եք ստեղծել նոր խաղ և հրավիրել Ձեր ընկերներին։",
  ].join("\n");
}

export function buildGameAlreadyStartedText(): string {
  return [
    "🎲 Այս խաղն արդեն մեկնարկել է, և զույգերը բաշխված են։ Այլևս հնարավոր չէ միանալ դրան։",
    "",
    "Կարող եք ստեղծել նոր խաղ և հրավիրել Ձեր ընկերներին։",
  ].join("\n");
}

/** Shown when a user writes plain text without an active conversation state. */
export function buildFallbackText(): string {
  return [
    "🤔 Կարծես թե չհասկացա Ձեր հաղորդագրությունը։",
    "",
    "🎅 Նոր խաղ ստեղծելու համար սեղմեք ներքևի կոճակը, իսկ ընկերոջ հրավերին միանալու համար բացեք նրա ուղարկած հղումը։",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Room card (sent after wishlist is saved, and restored by the "back" button)
// ---------------------------------------------------------------------------

export type RoomCardMode = "saved" | "updated" | "view";

export interface RoomCardParams {
  room: Room;
  participant: Participant;
  botUsername: string;
  participantCount: number;
  mode: RoomCardMode;
}

function safeWishlistText(wishlist: string | null): string {
  const trimmed = wishlist?.trim();
  return trimmed ? escapeHtml(trimmed) : "Ցանկություն չի նշվել։";
}

export function buildRoomCard(params: RoomCardParams): { text: string; keyboard: InlineKeyboardMarkup } {
  const { room, participant, botUsername, participantCount, mode } = params;
  const budget = room.budget?.trim() || "նշված չէ";
  const isMatched = room.status === "matched";

  const header = isMatched
    ? "🎲 Այս խաղի զույգերը բաշխված են։"
    : mode === "saved"
      ? "✅ Ձեր ցանկությունը պահպանված է։"
      : mode === "updated"
        ? "✅ Ձեր նոր ցանկությունը պահպանված է։"
        : "🎄 Ձեր խաղի քարտը";

  const lines = [
    header,
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    `👥 ${isMatched ? "Մասնակիցներ" : "Միացած մասնակիցներ"}՝ ${participantCount}`,
    "📝 Ձեր ցանկությունը՝",
    safeWishlistText(participant.wishlist),
  ];

  if (isMatched) {
    lines.push("", "🤫 Զույգերը գաղտնի են․ վայելեք նվերների փոխանակումը։");
  } else {
    const inviteLink = buildInviteLink(botUsername, room.code);
    lines.push(
      "",
      "🔗 Կիսվեք այս հղումով ընկերների հետ, որ նրանք նույնպես միանան խաղին․",
      inviteLink,
    );
  }

  return {
    text: lines.join("\n"),
    keyboard: buildRoomCardKeyboard(room, participant.telegram_id),
  };
}

// ---------------------------------------------------------------------------
// Participants list
// ---------------------------------------------------------------------------

export interface ParticipantsListParams {
  room: Room;
  participants: readonly Participant[];
  requesterId: number;
}

/** Character budget for the participant lines, leaving room for the legend below 4096. */
const PARTICIPANTS_TEXT_BUDGET = 3400;

/** Builds the participant list. Returns the text and the keyboard with a "back" button. */
export function buildParticipantsList(params: ParticipantsListParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, participants, requesterId } = params;
  const total = participants.length;

  const header = `👥 Խաղի մասնակիցները (${total})`;
  const entryLines: string[] = [];
  let usedChars = header.length;

  for (let index = 0; index < total && entryLines.length < PARTICIPANTS_LIST_LIMIT; index += 1) {
    const participant = participants[index] as Participant;
    const name = escapeHtml(truncate(participant.full_name.trim() || "Անանուն մասնակից", 64));
    const username = normalizeUsername(participant.username);

    let suffix = "";
    if (participant.telegram_id === requesterId) {
      suffix = " (Դուք)";
    } else if (username) {
      suffix = ` (@${escapeHtml(truncate(username, 32))})`;
    }

    const mark = participant.wishlist?.trim() ? "✅" : "⏳";
    const line = `${index + 1}. ${name}${suffix} ${mark}`;

    // Keep the message comfortably below Telegram's 4096-character limit.
    if (entryLines.length > 0 && usedChars + line.length + 1 > PARTICIPANTS_TEXT_BUDGET) {
      break;
    }

    entryLines.push(line);
    usedChars += line.length + 1;
  }

  const lines: string[] = [header, "", ...entryLines];

  const remaining = total - entryLines.length;
  if (remaining > 0) {
    lines.push("", `… և ևս ${remaining} մասնակից։`);
  }

  if (room.status === "waiting") {
    lines.push("", "✅ — ցանկությունը նշված է", "⏳ — ցանկությունը դեռ նշված չէ");
  }

  return {
    text: lines.join("\n"),
    keyboard: buildParticipantsKeyboard(room.id),
  };
}

// ---------------------------------------------------------------------------
// Draw messages
// ---------------------------------------------------------------------------

export interface AssignmentMessageParams {
  recipient: Participant;
  budget: string | null;
}

/** Private message sent to a participant revealing who they are gifting to. */
export function buildAssignmentMessage(params: AssignmentMessageParams): string {
  const { recipient, budget } = params;
  const name = escapeHtml(recipient.full_name.trim() || "Անանուն մասնակից");
  const username = normalizeUsername(recipient.username);
  const wishlist = recipient.wishlist?.trim();

  const lines = [
    "🎅 Զույգերը բաշխված են։",
    "",
    "🎁 Դուք նվեր եք ընտրում՝",
    `<b>${name}</b>`,
    ...(username ? [`📱 Թեգը՝ @${escapeHtml(username)}`] : []),
    "",
    `💰 Բյուջե՝ ${escapeHtml(budget?.trim() || "նշված չէ")}`,
    "",
    "📝 Նվերի ցանկություն՝",
    wishlist
      ? escapeHtml(wishlist)
      : "Ցանկություն չի նշել։ Կարող եք նվեր ընտրել Ձեր հայեցողությամբ։",
    "",
    "🤫 Սա գաղտնիք է․ ոչ մեկին մի՛ ասեք, թե ում համար նվեր եք ընտրում։ Ուրախ խաղ և տոնական տրամադրություն։ 🎄",
  ];

  return lines.join("\n");
}

export function buildDrawSuccessMessage(totalParticipants: number): string {
  return [
    "🎉 Զույգերը հաջողությամբ բաշխված են։",
    "",
    `Բոլոր ${totalParticipants} մասնակիցները ստացել են իրենց զույգի տվյալները։ Այժմ կարող եք սկսել նվերների ընտրությունը։ 🎁`,
  ].join("\n");
}

export function buildDrawPartialMessage(successCount: number, failedCount: number): string {
  return [
    "🎉 Զույգերը բաշխված են։",
    "",
    `✅ Իրենց զույգի տվյալները ստացել են ${successCount} մասնակից։`,
    `⚠️ Չհաջողվեց հաղորդագրություն ուղարկել ${failedCount} մասնակցի․ հնարավոր է՝ նրանք արգելափակել են բոտին։`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// /mygames list and room dashboard
// ---------------------------------------------------------------------------

export interface MyGamesListParams {
  rooms: readonly Room[];
  requesterId: number;
}

export function buildMyGamesList(params: MyGamesListParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { rooms, requesterId } = params;

  if (rooms.length === 0) {
    return { text: MY_GAMES_EMPTY_TEXT, keyboard: buildCreateRoomKeyboard() };
  }

  const lines = ["🏠 Իմ խաղերը", "", "Ընտրեք խաղը՝ մանրամասները տեսնելու համար․", ""];
  const rows: InlineKeyboardButton[][] = [];

  rooms.forEach((room, index) => {
    const isCreator = room.creator_id === requesterId;
    const statusLabel = room.status === "matched" ? "զույգերը բաշխված են" : "սպասում է";
    const roleLabel = isCreator ? "ստեղծող" : "մասնակից";
    const icon = room.status === "matched" ? "🎲" : "🎄";

    lines.push(
      `${index + 1}. ${icon} <code>${escapeHtml(room.code)}</code> — ${statusLabel} (${roleLabel})`,
    );
    rows.push([
      {
        text: `${icon} #${room.code} · ${statusLabel}${isCreator ? " · ստեղծող" : ""}`,
        callback_data: `${CALLBACK.MY_GAME_PREFIX}${room.id}`,
      },
    ]);
  });

  return { text: lines.join("\n"), keyboard: { inline_keyboard: rows } };
}

function buildDashboardParticipantLines(
  participants: readonly Participant[],
  viewerId: number,
): string[] {
  const lines: string[] = [];
  let usedChars = 0;
  const textBudget = 2400;

  for (let index = 0; index < participants.length && lines.length < PARTICIPANTS_LIST_LIMIT; index += 1) {
    const participant = participants[index] as Participant;
    const name = escapeHtml(truncate(participant.full_name.trim() || "Անանուն մասնակից", 64));
    const username = normalizeUsername(participant.username);
    let suffix = "";
    if (participant.telegram_id === viewerId) {
      suffix = " (Դուք)";
    } else if (username) {
      suffix = ` (@${escapeHtml(truncate(username, 32))})`;
    }
    const mark = participant.wishlist?.trim() ? "✅" : "⏳";
    const line = `${index + 1}. ${name}${suffix} ${mark}`;
    if (lines.length > 0 && usedChars + line.length + 1 > textBudget) {
      break;
    }
    lines.push(line);
    usedChars += line.length + 1;
  }

  const remaining = participants.length - lines.length;
  if (remaining > 0) {
    lines.push(`… և ևս ${remaining} մասնակից։`);
  }
  return lines;
}

export interface WaitingRoomDashboardParams {
  room: Room;
  participants: readonly Participant[];
  viewerId: number;
  botUsername: string;
}

/** Dashboard shown when the user opens one of their waiting rooms from /mygames. */
export function buildWaitingRoomDashboard(params: WaitingRoomDashboardParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, participants, viewerId, botUsername } = params;
  const budget = room.budget?.trim() || "նշված չէ";
  const inviteLink = buildInviteLink(botUsername, room.code);
  const rows: InlineKeyboardButton[][] = [
    [
      {
        text: BUTTONS.EDIT_WISHLIST,
        callback_data: `${CALLBACK.EDIT_WISHLIST_PREFIX}${room.id}`,
      },
    ],
  ];

  if (room.creator_id === viewerId) {
    rows.push([
      {
        text: BUTTONS.DRAW,
        callback_data: `${CALLBACK.DRAW_PREFIX}${room.id}`,
      },
    ]);
    rows.push([
      {
        text: BUTTONS.REMOVE_PARTICIPANT,
        callback_data: `${CALLBACK.MANAGE_USERS_PREFIX}${room.id}`,
      },
    ]);
  }

  const lines = [
    "🎄 Խաղի կառավարում",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    `👥 Մասնակիցներ (${participants.length})՝`,
    ...buildDashboardParticipantLines(participants, viewerId),
    "",
    "✅ — ցանկությունը նշված է",
    "⏳ — ցանկությունը դեռ նշված չէ",
    "",
    "🔗 Հրավերի հղում՝",
    inviteLink,
  ];

  return { text: lines.join("\n"), keyboard: { inline_keyboard: rows } };
}

export interface MatchedRoomDashboardParams {
  room: Room;
  recipient: Participant;
}

/** Dashboard shown when the user opens one of their matched rooms from /mygames. */
export function buildMatchedRoomDashboard(params: MatchedRoomDashboardParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, recipient } = params;
  const name = escapeHtml(recipient.full_name.trim() || "Անանուն մասնակից");
  const username = normalizeUsername(recipient.username);
  const wishlist = recipient.wishlist?.trim();
  const budget = room.budget?.trim() || "նշված չէ";

  const lines = [
    "🎲 Այս խաղի զույգերը բաշխված են։",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    "",
    "🎁 Դուք նվեր եք ընտրում՝",
    `<b>${name}</b>`,
    username ? `📱 Թեգը՝ @${escapeHtml(username)}` : "📱 Թեգը՝ չի նշված",
    "",
    "📝 Նվերի ցանկություն՝",
    wishlist
      ? escapeHtml(wishlist)
      : "Ցանկություն չի նշել։ Կարող եք նվեր ընտրել Ձեր հայեցողությամբ։",
  ];

  return {
    text: lines.join("\n"),
    keyboard: {
      inline_keyboard: [
        [
          {
            text: BUTTONS.ANON_TO_RECIPIENT,
            callback_data: `${CALLBACK.ANON_TO_RECIPIENT_PREFIX}${room.id}`,
          },
        ],
      ],
    },
  };
}

/** Fallback message when a matched participant has no assigned recipient. */
export function buildMatchedRoomUnavailableText(room: Room): string {
  return [
    "🎲 Այս խաղի զույգերը բաշխված են։",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    "",
    "😔 Չհաջողվեց գտնել Ձեր զույգին։ Խնդրում ենք կապվել խաղի ստեղծողի հետ։",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Creator participant removal
// ---------------------------------------------------------------------------

export interface ManageUsersParams {
  room: Room;
  participants: readonly Participant[];
  creatorId: number;
}

/** Participant removal menu shown to the creator of a waiting room. */
export function buildManageUsersPrompt(params: ManageUsersParams): {
  text: string;
  keyboard?: InlineKeyboardMarkup;
} {
  const { room, participants, creatorId } = params;
  const removable = participants.filter((participant) => participant.telegram_id !== creatorId);

  const lines = [
    "🗑 Ընտրեք մասնակցին, որին ցանկանում եք հեռացնել խաղից․",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `👥 Մասնակիցներ (${participants.length})`,
  ];

  if (removable.length === 0) {
    lines.push("", "Հեռացնելու համար այլ մասնակիցներ չկան։");
    return { text: lines.join("\n") };
  }

  const rows: InlineKeyboardButton[][] = removable.map((participant) => [
    {
      text: `❌ ${escapeHtml(truncate(participant.full_name.trim() || "Անանուն մասնակից", 40))}`,
      callback_data: `${CALLBACK.REMOVE_PARTICIPANT_PREFIX}${room.id}_${participant.telegram_id}`,
    },
  ]);

  return { text: lines.join("\n"), keyboard: { inline_keyboard: rows } };
}

/** Confirmation sent to the creator after a participant has been removed. */
export function buildParticipantRemovedText(fullName: string): string {
  const name = escapeHtml(fullName.trim() || "Անանուն մասնակից");
  return `✅ ${name} հեռացված է խաղից։`;
}

// ---------------------------------------------------------------------------
// Anonymous chat (Santa <-> Recipient)
// ---------------------------------------------------------------------------

/** Message delivered to the recipient from their anonymous Secret Santa. */
export function buildSantaToRecipientMessage(params: { room: Room; text: string }): string {
  const { room, text } = params;
  return [
    `🎅 <b>Հաղորդագրություն քո Գաղտնի Սանտայից</b> (Խաղ՝ #${escapeHtml(room.code)}):`,
    "",
    escapeHtml(truncate(text, ANON_MESSAGE_MAX_LENGTH)),
  ].join("\n");
}

/** Message delivered to Santa from their anonymous recipient. */
export function buildRecipientToSantaMessage(params: { room: Room; text: string }): string {
  const { room, text } = params;
  return [
    `🎁 <b>Պատասխան քո ստացողից</b> (Խաղ՝ #${escapeHtml(room.code)}):`,
    "",
    escapeHtml(truncate(text, ANON_MESSAGE_MAX_LENGTH)),
  ].join("\n");
}

/** Inline keyboard attached to a Santa -> recipient message. */
export function buildReplyToSantaKeyboard(roomId: string, santaTelegramId: number): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.REPLY_TO_SANTA,
          callback_data: `${CALLBACK.ANON_TO_SANTA_PREFIX}${roomId}_${santaTelegramId}`,
        },
      ],
    ],
  };
}

/** Inline keyboard attached to a recipient -> Santa reply. */
export function buildWriteAgainKeyboard(roomId: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.WRITE_AGAIN,
          callback_data: `${CALLBACK.ANON_TO_RECIPIENT_PREFIX}${roomId}`,
        },
      ],
    ],
  };
}

/** Keyboard with the cancel button shown while waiting for an anonymous message. */
export function buildCancelAnonKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: BUTTONS.CANCEL, callback_data: CALLBACK.CANCEL_ANON }]],
  };
}

// ---------------------------------------------------------------------------
// Keyboards
// ---------------------------------------------------------------------------

/** Inline keyboard with the "create room" and "my games" buttons. */
export function buildCreateRoomKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.CREATE_ROOM, callback_data: CALLBACK.CREATE_ROOM }],
      [{ text: BUTTONS.MY_GAMES, callback_data: CALLBACK.MY_GAMES }],
    ],
  };
}

/** Keyboard under the room card. The draw button is only shown to the creator of a waiting room. */
export function buildRoomCardKeyboard(room: Room, viewerTelegramId: number): InlineKeyboardMarkup {
  const rows: InlineKeyboardButton[][] = [];
  const participantsButton: InlineKeyboardButton = {
    text: BUTTONS.PARTICIPANTS,
    callback_data: `${CALLBACK.PARTICIPANTS_PREFIX}${room.id}`,
  };

  if (room.status === "matched") {
    rows.push([participantsButton]);
    return { inline_keyboard: rows };
  }

  rows.push([
    {
      text: BUTTONS.EDIT_WISHLIST,
      callback_data: `${CALLBACK.EDIT_WISHLIST_PREFIX}${room.id}`,
    },
    participantsButton,
  ]);

  if (room.creator_id === viewerTelegramId) {
    rows.push([
      {
        text: BUTTONS.DRAW,
        callback_data: `${CALLBACK.DRAW_PREFIX}${room.id}`,
      },
    ]);
  }

  return { inline_keyboard: rows };
}

/** Keyboard under the participants list with a button back to the room card. */
export function buildParticipantsKeyboard(roomId: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: BUTTONS.BACK, callback_data: `${CALLBACK.BACK_PREFIX}${roomId}` }]],
  };
}

/** URL button that opens the private chat with the bot and joins the room. */
export function buildJoinGameKeyboard(botUsername: string, code: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: BUTTONS.JOIN_GAME, url: buildInviteLink(botUsername, code) }]],
  };
}

/** URL button that opens the private chat with the bot. */
export function buildOpenBotKeyboard(botUsername: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.OPEN_BOT, url: `https://t.me/${botUsername.replace(/^@+/, "")}` }],
    ],
  };
}
