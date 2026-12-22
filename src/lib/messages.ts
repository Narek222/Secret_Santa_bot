/**
 * All user-facing Telegram texts and keyboards.
 *
 * LANGUAGE RULE: every string in this file is shown to Telegram users and must
 * stay in natural, friendly Armenian (Հայերեն). Emojis are part of the UI.
 *
 * Dynamic values (names, usernames, budgets, wishlists, anonymous messages)
 * must always pass through `escapeHtml` because messages are sent with
 * parse_mode = "HTML".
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
import type {
  InlineKeyboardButton,
  InlineKeyboardMarkup,
  ReplyKeyboardMarkup,
} from "./telegram";
import type { Participant, Room } from "./types";

// ---------------------------------------------------------------------------
// Button labels
// ---------------------------------------------------------------------------

export const BUTTONS = {
  CREATE_ROOM: "🎅 Ստեղծել նոր խաղ",
  MY_GAMES: "🎮 Իմ խաղերը",
  HOW_TO_PLAY: "ℹ️ Ինչպես խաղալ",
  SHARE_LINK: "📤 Կիսվել հղումով",
  QR_INVITE: "📲 QR Հրավեր",
  EDIT_WISHLIST: "✏️ Փոխել ցանկությունը",
  EDIT_MY_WISHLIST: "✏️ Փոխել իմ ցանկությունը",
  PARTICIPANTS: "👥 Մասնակիցներ",
  DRAW: "🎲 Բաժանել զույգերին",
  REMOVE_PARTICIPANT: "❌ Հեռացնել",
  MANAGE_USERS: "👥 Կառավարել մասնակցիներին",
  DELETE_ROOM: "🗑 Ջնջել խաղը",
  LEAVE_ROOM: "🚪 Դուրս գալ խաղից",
  REFRESH: "🔄 Թարմացնել",
  BACK: "🔙 Հետ",
  JOIN_GAME: "🎁 Միանալ խաղին",
  OPEN_BOT: "🎅 Բացել բոտը",
  ANON_TO_RECIPIENT: "✉️ Անանուն գրել ստացողին",
  REPLY_TO_SANTA: "↩️ Պատասխանել Սանտային",
  WRITE_AGAIN: "✉️ Նորից գրել",
  CANCEL: "❌ Չեղարկել",
  CONFIRM_DELETE: "✅ Այո, ջնջել",
  CANCEL_DELETE: "🔙 Չեղարկել",
  START_NOW: "🎅 Սկսել հիմա",
  DELETE_MSG: "🗑 Փակել",
} as const;

const SHARE_TEXT = "Միացիր մեր Գաղտնի Սանտա խաղին 🎅🎁";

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
  ONLY_CREATOR_CAN_DELETE: "Միայն խաղի ստեղծողը կարող է ջնջել խաղը։",
  CANNOT_REMOVE_CREATOR: "Խաղի ստեղծողին հնարավոր չէ հեռացնել։",
  CANNOT_LEAVE_AS_CREATOR:
    "Որպես խաղի ստեղծող՝ չեք կարող դուրս գալ խաղից։ Կարող եք ջնջել խաղը։",
  LEAVE_ONLY_WHILE_WAITING: "Խաղից հնարավոր է դուրս գալ միայն զույգերը բաշխելուց առաջ։",
  PARTICIPANT_NOT_FOUND: "Մասնակիցը չի գտնվել։",
  PARTICIPANT_REMOVED: "✅ Մասնակիցը հեռացվեց խաղից։",
  LEFT_ROOM: "✅ Դուք դուրս եք եկել խաղից։",
  ANON_ONLY_AFTER_DRAW:
    "Անանուն հաղորդագրություն կարող եք ուղարկել միայն այն բանից հետո, երբ զույգերը բաշխված կլինեն։",
  ANON_TARGET_NOT_FOUND: "Չհաջողվեց գտնել հասցեատիրոջը։",
  ANON_NOT_RECIPIENT: "Այս հաղորդագրությանը կարող է պատասխանել միայն ստացողը։",
  PREPARING_QR: "🎨 Պատրաստում ենք QR հրավերը...",
} as const;

// ---------------------------------------------------------------------------
// Static texts
// ---------------------------------------------------------------------------

export const NON_TEXT_MESSAGE_TEXT = "🤔 Խնդրում ենք ուղարկել տեքստային հաղորդագրություն։";

export const GENERIC_ERROR_TEXT =
  "😔 Ցավոք, ինչ-որ բան սխալ գնաց։ Խնդրում ենք փորձել մի փոքր ուշ։";

export const QR_INVITE_FAILED_TEXT =
  "😔 Չհաջողվեց ուղարկել QR հրավերը։ Փորձիր կրկին։";

export const UNKNOWN_COMMAND_TEXT =
  "🤔 Այս հրամանը չեմ ճանաչում։ Օգնության համար ուղարկեք /help։";

export const CANCEL_NOTHING_TEXT =
  "🤷 <b>Չեղարկելու համար ակտիվ գործողություն չկա։</b> Նոր խաղ սկսելու համար ուղարկեք /start։";

export const CANCEL_BUDGET_TEXT =
  "❌ <b>Խաղի ստեղծումը չեղարկված է։</b> Նոր խաղ սկսելու համար ուղարկեք /start։";

export const CANCEL_WISHLIST_TEXT =
  "❌ <b>Ցանկության լրացումը չեղարկված է, և Ձեր պատասխանը չի պահպանվել։</b> Խաղին վերադառնալու համար նորից բացեք հրավերի հղումը։";

export const BUDGET_EMPTY_TEXT =
  "💰 <b>Խնդրում ենք բյուջեն գրել տեքստով</b> (օրինակ՝ 5,000 - 10,000 դրամ)։";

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
  "✉️ <b>Անանուն հաղորդագրություն ստացողին</b>\n\nԳրեք ձեր հարցը կամ հաղորդագրությունը (ստացողը չի իմանա, թե ով եք դուք)․";

export const ANON_TO_SANTA_PROMPT =
  "↩️ <b>Անանուն պատասխան Սանտային</b>\n\nԳրեք ձեր պատասխանը Գաղտնի Սանտային (նա չի իմանա, թե ով եք դուք)․";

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

export const ROOM_DELETED_SUCCESS_TEXT = "✅ Խաղը հաջողությամբ ջնջվեց։";

export const MY_GAMES_EMPTY_TEXT = [
  "🎮 <b>Իմ խաղերը</b>",
  "",
  "Դուք դեռ ոչ մի խաղի չեք ստեղծել կամ չեք միացել։",
  "",
  "🎅 Ստեղծեք նոր խաղ կամ միացեք ընկերոջ հրավերին։",
].join("\n");

export const GROUP_START_HINT_TEXT =
  "🎅 SecretSantaArmenia բոտն աշխատում է անձնական զրույցում։ Սեղմեք ներքևի կոճակը՝ խաղ ստեղծելու կամ հրավերին միանալու համար։";

export const GROUP_JOIN_HINT_TEXT =
  "🎁 Խաղին միանալու համար սեղմեք ներքևի կոճակը և շարունակեք բոտի հետ անձնական զրույցում։";

export const HELP_TEXT = [
  "<b>🆘 Օգնություն</b>",
  "",
  "🎅 <b>Secret Santa</b>-ն գաղտնի նվերների փոխանակման խաղ է ընկերների ու գործընկերների համար։ Բոտը զույգերին բաշխում է այնպես, որ ոչ ոք նվեր չստանա ինքն իրենից և ոչ ոք չիմանա, թե ումից է նվեր ստանում։",
  "",
  "<b>Ինչպես սկսել․</b>",
  "• Ուղարկեք /start և սեղմեք «🎅 Ստեղծել նոր խաղ»։",
  "• Նշեք նվերի բյուջեն և Ձեր նվերի ցանկությունները։",
  "• Կիսվեք ստացված հրավերի հղումով ընկերների հետ, որ նրանք միանան խաղին։",
  "• Երբ բոլորը միանան, սեղմեք «🎲 Բաժանել զույգերին»։ Բոտը յուրաքանչյուրին անձնական նամակով կուղարկի իր զույգի տվյալները։",
  "",
  "<b>Հրամաններ․</b>",
  "• <code>/start</code> — սկսել նոր խաղ կամ միանալ հրավերով",
  "• <code>/mygames</code> — տեսնել Ձեր խաղերը և դրանց կառավարումը",
  "• <code>/cancel</code> — չեղարկել ընթացիկ գործողությունը",
  "• <code>/help</code> — ցուցադրել այս օգնությունը",
].join("\n");

// ---------------------------------------------------------------------------
// Text builders
// ---------------------------------------------------------------------------

/** Persistent bottom menu shown on /start and whenever the user returns to the main menu. */
export function buildMainMenuKeyboard(): ReplyKeyboardMarkup {
  return {
    keyboard: [
      [{ text: BUTTONS.CREATE_ROOM }],
      [{ text: BUTTONS.MY_GAMES }, { text: BUTTONS.HOW_TO_PLAY }],
    ],
    resize_keyboard: true,
    is_persistent: true,
  };
}

/** Inline keyboard with the "start now" button shown under the how-to-play guide. */
export function buildHowToPlayKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.START_NOW, callback_data: CALLBACK.CREATE_ROOM }],
    ],
  };
}

/** Beautifully formatted Armenian guide explaining how Secret Santa works. */
export function buildHowToPlayText(): string {
  return [
    "ℹ️ <b>Ինչպես խաղալ «Գաղտնի Սանտա»</b>",
    "",
    "🎅 <b>Գաղտնի Սանտա</b>-ն նվերների փոխանակման խաղ է, որտեղ բոտը գաղտնի կերպով որոշում է, թե ով ում համար նվեր պետք է ընտրի։",
    "",
    "🎄 <b>1. Ստեղծեք խաղ</b>",
    "• Սեղմեք «🎅 Ստեղծել նոր խաղ» կոճակը։",
    "• Նշեք նվերի բյուջեն և գրեք Ձեր նվերի ցանկությունը։",
    "",
    "🔗 <b>2. Կիսվեք հրավերի հղումով</b>",
    "• Ստեղծելուց հետո ստացված հղումը ուղարկեք ընկերներին։",
    "• Նրանք բացում են հղումը, միանում խաղին և գրում իրենց ցանկությունը։",
    "",
    "🎲 <b>3. Բաժանեք զույգերը</b>",
    "• Երբ բոլորը միանան (առնվազն 3 մասնակից), ստեղծողը սեղմում է «🎲 Բաժանել զույգերին»։",
    "• Բոտը յուրաքանչյուրին անձնական հաղորդագրությամբ ուղարկում է իր զույգի անունը, բյուջեն և ցանկությունը։",
    "",
    "💬 <b>4. Անանուն շփում</b>",
    "• Զույգերը բաշխելուց հետո կարող եք անանուն հաղորդագրություն գրել ստացողին։",
    "• Ստացողը կարող է անանուն պատասխանել Ձեզ՝ առանց իմանալու, թե ով եք դուք։",
    "",
    "🎁 <b>Ուրախ խաղ և տոնական տրամադրություն։</b>",
  ].join("\n");
}

/** Welcome message for /start without a room payload. */
export function buildWelcomeText(firstName: string): string {
  const name = escapeHtml(firstName.trim() || "բարեկամ");
  return [
    `🎅 <b>Բարև, ${name}։</b> Ես SecretSantaArmenia բոտն եմ՝ Ձմեռ պապի գաղտնի օգնականը։`,
    "",
    "<b>Ահա թե ինչպես է աշխատում խաղը․</b>",
    "1️⃣ Ստեղծում եք խաղ և նշում նվերի բյուջեն։",
    "2️⃣ Կիսվում եք հրավերի հղումով, և Ձեր ընկերները միանում են խաղին։",
    "3️⃣ Բոտը գաղտնի բաշխում է զույգերին․ Դուք իմանում եք, թե ում համար պետք է նվեր ընտրեք, իսկ թե ով է նվեր ընտրում Ձեզ համար՝ մնում է գաղտնիք։",
    "",
    "Պատրա՞ստ եք։ Սեղմեք ներքևի կոճակներից մեկը և սկսեք 👇",
  ].join("\n");
}

/** Sent right after a room has been created; asks the creator for the budget. */
export function buildCreateRoomPrompt(): string {
  return [
    "<b>🎉 Նոր խաղը ստեղծված է։</b>",
    "",
    "💰 <b>Նվերի բյուջե</b>",
    "Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)։",
  ].join("\n");
}

/** Re-sent when the creator taps "create" again while a draft room awaits its budget. */
export function buildResumeBudgetPrompt(): string {
  return [
    "<b>⏳ Ձեր խաղը դեռ սպասում է բյուջեի նշմանը։</b>",
    "",
    "💰 <b>Նվերի բյուջե</b>",
    "Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)։",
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
    "📝 <b>Նվերի ցանկություն</b>",
    "Հիմա գրեք Ձեր նվերի ցանկությունները՝ ինչ նվեր կցանկանայիք ստանալ։",
    "Օրինակ՝ «Գիրք, տաք շարֆ կամ սուրճի բաժակ»։",
  ].join("\n");
}

/** Sent when a user joins a waiting room through a deep link. */
export function buildJoinRoomPrompt(budget: string, alreadyJoined: boolean): string {
  const intro = alreadyJoined
    ? "🎁 <b>Դուք արդեն միացած եք այս խաղին։</b>"
    : "🎉 <b>Դուք հաջողությամբ միացել եք խաղին։</b>";

  return [
    intro,
    "",
    `💰 Բյուջե՝ <b>${escapeHtml(budget)}</b>`,
    "",
    "📝 <b>Նվերի ցանկություն</b>",
    "Գրեք Ձեր նվերի ցանկությունները՝ ինչ նվեր կցանկանայիք ստանալ։",
    "Օրինակ՝ «Գիրք, տաք շարֆ կամ սուրճի բաժակ»։",
  ].join("\n");
}

export function buildWishlistTooLongText(): string {
  return `📝 Ցանկությունը շատ երկար է․ առավելագույնը ${WISHLIST_MAX_LENGTH} նիշ։ Խնդրում ենք կրճատել այն և նորից ուղարկել։`;
}

/** Sent when the user taps "✏️ Փոխել ցանկությունը". */
export function buildEditWishlistPrompt(currentWishlist: string | null): string {
  const current = currentWishlist?.trim();

  if (current) {
    return [
      "<b>✏️ Ցանկության փոփոխում</b>",
      "",
      "📝 <b>Ձեր ընթացիկ ցանկությունը՝</b>",
      `<blockquote>${escapeHtml(current)}</blockquote>`,
      "",
      "Գրեք նոր ցանկությունը մեկ հաղորդագրությամբ, և այն կփոխարինի նախորդին։",
    ].join("\n");
  }

  return [
    "<b>✏️ Ցանկության փոփոխում</b>",
    "",
    "📝 Դուք դեռ ցանկություն չեք նշել։ Գրեք Ձեր նվերի ցանկությունները մեկ հաղորդագրությամբ։",
  ].join("\n");
}

export function buildRoomNotFoundText(): string {
  return [
    "😔 <b>Ցավոք, այս հղումով խաղ չի գտնվել։</b>",
    "",
    "Հնարավոր է՝ հղումը սխալ է, կամ խաղը ջնջվել է։ Կարող եք ստեղծել նոր խաղ և հրավիրել Ձեր ընկերներին։",
  ].join("\n");
}

export function buildGameAlreadyStartedText(): string {
  return [
    "🎲 <b>Այս խաղն արդեն մեկնարկել է, և զույգերը բաշխված են։</b> Այլևս հնարավոր չէ միանալ դրան։",
    "",
    "Կարող եք ստեղծել նոր խաղ և հրավիրել Ձեր ընկերներին։",
  ].join("\n");
}

/** Shown when a user writes plain text without an active conversation state. */
export function buildFallbackText(): string {
  return [
    "🤔 <b>Կարծես թե չհասկացա Ձեր հաղորդագրությունը։</b>",
    "",
    "🎅 Նոր խաղ ստեղծելու համար սեղմեք ներքևի «🎅 Ստեղծել նոր խաղ» կոճակը, իսկ ընկերոջ հրավերին միանալու համար բացեք նրա ուղարկած հղումը։",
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

function buildShareUrl(inviteLink: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(SHARE_TEXT)}`;
}

function buildShareButton(inviteLink: string): InlineKeyboardButton {
  return {
    text: BUTTONS.SHARE_LINK,
    url: buildShareUrl(inviteLink),
  };
}

function buildParticipantsCountButton(room: Room, participantCount: number): InlineKeyboardButton {
  return {
    text: `${BUTTONS.PARTICIPANTS} (${participantCount})`,
    callback_data: `${CALLBACK.PARTICIPANTS_PREFIX}${room.id}`,
  };
}

function buildDeleteRoomButton(room: Room): InlineKeyboardButton {
  return {
    text: BUTTONS.DELETE_ROOM,
    callback_data: `${CALLBACK.CONFIRM_DELETE_ROOM_PREFIX}${room.id}`,
  };
}

function buildRefreshButton(room: Room): InlineKeyboardButton {
  return {
    text: BUTTONS.REFRESH,
    callback_data: `${CALLBACK.VIEW_ROOM_PREFIX}${room.id}`,
  };
}

/** Keyboard for a waiting room card, adapted for creators and participants. */
export function buildWaitingRoomKeyboard(
  room: Room,
  viewerTelegramId: number,
  participantCount: number,
  botUsername: string,
): InlineKeyboardMarkup {
  const inviteLink = buildInviteLink(botUsername, room.code);
  const rows: InlineKeyboardButton[][] = [
    [
      buildShareButton(inviteLink),
      {
        text: BUTTONS.QR_INVITE,
        callback_data: `${CALLBACK.QR_INVITE_PREFIX}${room.id}`,
      },
    ],
    [
      {
        text: BUTTONS.EDIT_WISHLIST,
        callback_data: `${CALLBACK.EDIT_WISHLIST_PREFIX}${room.id}`,
      },
      buildParticipantsCountButton(room, participantCount),
    ],
  ];

  const isCreator = room.creator_id === viewerTelegramId;
  if (isCreator) {
    rows.push([buildRefreshButton(room)]);
    rows.push([
      {
        text: BUTTONS.DRAW,
        callback_data: `${CALLBACK.DRAW_PREFIX}${room.id}`,
      },
    ]);
    rows.push([
      {
        text: BUTTONS.MANAGE_USERS,
        callback_data: `${CALLBACK.MANAGE_USERS_PREFIX}${room.id}`,
      },
      buildDeleteRoomButton(room),
    ]);
  } else {
    rows.push([
      {
        text: BUTTONS.LEAVE_ROOM,
        callback_data: `${CALLBACK.LEAVE_ROOM_PREFIX}${room.id}`,
      },
      buildRefreshButton(room),
    ]);
  }

  return { inline_keyboard: rows };
}

/** Keyboard for a matched room card, adapted for creators and participants. */
export function buildMatchedRoomKeyboard(room: Room, viewerTelegramId: number): InlineKeyboardMarkup {
  const rows: InlineKeyboardButton[][] = [
    [
      {
        text: BUTTONS.ANON_TO_RECIPIENT,
        callback_data: `${CALLBACK.ANON_TO_RECIPIENT_PREFIX}${room.id}`,
      },
    ],
    [
      {
        text: BUTTONS.EDIT_MY_WISHLIST,
        callback_data: `${CALLBACK.EDIT_WISHLIST_PREFIX}${room.id}`,
      },
      buildRefreshButton(room),
    ],
  ];

  if (room.creator_id === viewerTelegramId) {
    rows.push([buildDeleteRoomButton(room)]);
  }

  return { inline_keyboard: rows };
}

export function buildRoomCard(params: RoomCardParams): { text: string; keyboard: InlineKeyboardMarkup } {
  const { room, participant, botUsername, participantCount, mode } = params;
  const budget = room.budget?.trim() || "նշված չէ";
  const isMatched = room.status === "matched";

  const header = isMatched
    ? "<b>🎲 Այս խաղի զույգերը բաշխված են։</b>"
    : mode === "saved"
      ? "<b>✅ Ձեր ցանկությունը պահպանված է։</b>"
      : mode === "updated"
        ? "<b>✅ Ձեր նոր ցանկությունը պահպանված է։</b>"
        : "<b>🎄 Ձեր խաղի քարտը</b>";

  const lines = [
    header,
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    `👥 ${isMatched ? "Մասնակիցներ" : "Միացած մասնակիցներ"}՝ ${participantCount}`,
    "📝 Ձեր ցանկությունը՝",
    `<blockquote>${safeWishlistText(participant.wishlist)}</blockquote>`,
  ];

  if (isMatched) {
    lines.push("", "🤫 <b>Զույգերը գաղտնի են․ վայելեք նվերների փոխանակումը։</b>");
  } else {
    const inviteLink = buildInviteLink(botUsername, room.code);
    lines.push(
      "",
      "🔗 <b>Կիսվեք այս հղումով ընկերների հետ, որ նրանք նույնպես միանան խաղին․</b>",
      `<code>${escapeHtml(inviteLink)}</code>`,
    );
  }

  return {
    text: lines.join("\n"),
    keyboard: isMatched
      ? buildMatchedRoomKeyboard(room, participant.telegram_id)
      : buildWaitingRoomKeyboard(room, participant.telegram_id, participantCount, botUsername),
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

  const header = `<b>👥 Խաղի մասնակիցները (${total})</b>`;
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
    "<b>🎅 Զույգերը բաշխված են։</b>",
    "",
    "<b>🎁 Դուք նվեր եք ընտրում՝</b>",
    `<b>${name}-ին</b>`,
    ...(username ? [`📱 Թեգը՝ @${escapeHtml(username)}`] : []),
    "",
    `💰 Բյուջե՝ ${escapeHtml(budget?.trim() || "նշված չէ")}`,
    "",
    "📝 Նվերի ցանկություն՝",
    wishlist
      ? `<blockquote>${escapeHtml(wishlist)}</blockquote>`
      : "Ցանկություն չի նշել։ Կարող եք նվեր ընտրել Ձեր հայեցողությամբ։",
    "",
    "🤫 <b>Սա գաղտնիք է․</b> ոչ մեկին մի՛ ասեք, թե ում համար նվեր եք ընտրում։ Ուրախ խաղ և տոնական տրամադրություն։ 🎄",
  ];

  return lines.join("\n");
}

export function buildDrawSuccessMessage(totalParticipants: number): string {
  return [
    "<b>🎉 Զույգերը հաջողությամբ բաշխված են։</b>",
    "",
    `Բոլոր ${totalParticipants} մասնակիցները ստացել են իրենց զույգի տվյալները։ Այժմ կարող եք սկսել նվերների ընտրությունը։ 🎁`,
  ].join("\n");
}

export function buildDrawPartialMessage(successCount: number, failedCount: number): string {
  return [
    "<b>🎉 Զույգերը բաշխված են։</b>",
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

  const lines = [
    "🎮 <b>Իմ խաղերը</b>",
    "",
    "Ընտրեք խաղը՝ մանրամասները տեսնելու համար․",
    "",
  ];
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

  const lines = [
    "🎄 <b>Խաղի կառավարում</b>",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    `👥 Մասնակիցներ (${participants.length})՝`,
    ...buildDashboardParticipantLines(participants, viewerId),
    "",
    "✅ — ցանկությունը նշված է",
    "⏳ — ցանկությունը դեռ նշված չէ",
    "",
    "🔗 <b>Հրավերի հղում՝</b>",
    `<code>${escapeHtml(inviteLink)}</code>`,
  ];

  return {
    text: lines.join("\n"),
    keyboard: buildWaitingRoomKeyboard(room, viewerId, participants.length, botUsername),
  };
}

export interface MatchedRoomDashboardParams {
  room: Room;
  recipient: Participant;
  /** Telegram ID of the viewer (defaults to the room creator for backwards compatibility). */
  viewerId?: number;
}

/** Dashboard shown when the user opens one of their matched rooms from /mygames. */
export function buildMatchedRoomDashboard(params: MatchedRoomDashboardParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, recipient } = params;
  const viewerId = params.viewerId ?? room.creator_id;
  const name = escapeHtml(recipient.full_name.trim() || "Անանուն մասնակից");
  const username = normalizeUsername(recipient.username);
  const wishlist = recipient.wishlist?.trim();
  const budget = room.budget?.trim() || "նշված չէ";

  const lines = [
    "<b>🎲 Այս խաղի զույգերը բաշխված են։</b>",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    "",
    "<b>🎁 Դուք նվեր եք ընտրում՝</b>",
    `<b>${name}-ին</b>`,
    username ? `📱 Թեգը՝ @${escapeHtml(username)}` : "📱 Թեգը՝ չի նշված",
    "",
    "📝 Նվերի ցանկություն՝",
    wishlist
      ? `<blockquote>${escapeHtml(wishlist)}</blockquote>`
      : "Ցանկություն չի նշել։ Կարող եք նվեր ընտրել Ձեր հայեցողությամբ։",
  ];

  return {
    text: lines.join("\n"),
    keyboard: buildMatchedRoomKeyboard(room, viewerId),
  };
}

/** Fallback message when a matched participant has no assigned recipient. */
export function buildMatchedRoomUnavailableText(room: Room): string {
  return [
    "🎲 <b>Այս խաղի զույգերը բաշխված են։</b>",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    "",
    "😔 Չհաջողվեց գտնել Ձեր զույգին։ Խնդրում ենք կապվել խաղի ստեղծողի հետ։",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Creator participant removal and room deletion
// ---------------------------------------------------------------------------

export interface ManageUsersParams {
  room: Room;
  participants: readonly Participant[];
  creatorId: number;
}

/** Participant removal menu shown to the creator of a waiting room. */
export function buildManageUsersPrompt(params: ManageUsersParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, participants, creatorId } = params;
  const removable = participants.filter((participant) => participant.telegram_id !== creatorId);

  const lines = [
    "🗑 <b>Ընտրեք մասնակցին, որին ցանկանում եք հեռացնել խաղից․</b>",
    "",
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `👥 Մասնակիցներ (${participants.length})`,
  ];

  if (removable.length === 0) {
    lines.push("", "Հեռացնելու համար այլ մասնակիցներ չկան։");
    return { text: lines.join("\n"), keyboard: { inline_keyboard: [] } };
  }

  const rows: InlineKeyboardButton[][] = removable.map((participant) => [
    {
      text: `${BUTTONS.REMOVE_PARTICIPANT}՝ ${truncate(
        participant.full_name.trim() || "Անանուն մասնակից",
        50,
      )}`,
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

/** Notification sent privately to a participant removed by the room creator. */
export function buildKickedNotificationText(roomCode: string): string {
  return `ℹ️ Դուք հեռացվել եք <b>#${escapeHtml(roomCode)}</b> Գաղտնի Սանտա խաղից կազմակերպչի կողմից։`;
}

/** Confirmation dialog shown when the creator taps "🗑 Ջնջել խաղը". */
export function buildConfirmDeleteRoomText(room: Room): string {
  return `⚠️ Վստա՞հ եք, որ ցանկանում եք ընդմիշտ ջնջել <b>#${escapeHtml(room.code)}</b> խաղը։ Բոլոր տվյալները կջնջվեն։`;
}

export function buildConfirmDeleteRoomKeyboard(room: Room): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.CONFIRM_DELETE,
          callback_data: `${CALLBACK.DELETE_ROOM_PREFIX}${room.id}`,
        },
        {
          text: BUTTONS.CANCEL_DELETE,
          callback_data: `${CALLBACK.VIEW_ROOM_PREFIX}${room.id}`,
        },
      ],
    ],
  };
}

/** Notification sent privately to every other member after the creator deletes the room. */
export function buildRoomDeletedNotificationText(roomCode: string): string {
  return `ℹ️ <b>#${escapeHtml(roomCode)}</b> Գաղտնի Սանտա խաղը ջնջվել է կազմակերպչի կողմից։`;
}

/** Inline keyboard shown after the room has been deleted. */
export function buildAfterDeleteKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: BUTTONS.MY_GAMES, callback_data: CALLBACK.MY_GAMES }]],
  };
}

/** Confirmation shown when a non-creator leaves a waiting room. */
export function buildLeftRoomText(room: Room): string {
  return `🚪 Դուք դուրս եք եկել <b>#${escapeHtml(room.code)}</b> խաղից։`;
}

// ---------------------------------------------------------------------------
// Anonymous chat (Santa <-> Recipient)
// ---------------------------------------------------------------------------

/** Message delivered to the recipient from their anonymous Secret Santa. */
export function buildSantaToRecipientMessage(params: { room: Room; text: string }): string {
  const { room, text } = params;
  return [
    "🎅 <b>Հաղորդագրություն քո Գաղտնի Սանտայից</b>",
    `🎄 Խաղ՝ <code>#${escapeHtml(room.code)}</code>`,
    "",
    `<blockquote>${escapeHtml(truncate(text, ANON_MESSAGE_MAX_LENGTH))}</blockquote>`,
  ].join("\n");
}

/** Message delivered to Santa from their anonymous recipient. */
export function buildRecipientToSantaMessage(params: { room: Room; text: string }): string {
  const { room, text } = params;
  return [
    "🎁 <b>Պատասխան քո ստացողից</b>",
    `🎄 Խաղ՝ <code>#${escapeHtml(room.code)}</code>`,
    "",
    `<blockquote>${escapeHtml(truncate(text, ANON_MESSAGE_MAX_LENGTH))}</blockquote>`,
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

/** Keyboard with the cancel button shown while waiting for text input. */
export function buildCancelStateKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: BUTTONS.CANCEL, callback_data: CALLBACK.CANCEL_STATE }]],
  };
}

/** Backwards-compatible alias for the anonymous-message cancel keyboard. */
export function buildCancelAnonKeyboard(): InlineKeyboardMarkup {
  return buildCancelStateKeyboard();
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
export function buildRoomCardKeyboard(
  room: Room,
  viewerTelegramId: number,
  options: { participantCount?: number; botUsername?: string } = {},
): InlineKeyboardMarkup {
  if (room.status === "matched") {
    return buildMatchedRoomKeyboard(room, viewerTelegramId);
  }
  return buildWaitingRoomKeyboard(
    room,
    viewerTelegramId,
    options.participantCount ?? 0,
    options.botUsername ?? "",
  );
}

/** Caption shown under the generated QR invite photo. */
export function buildQrInviteCaption(room: Room, botUsername: string): string {
  const inviteLink = buildInviteLink(botUsername, room.code);
  return [
    `🎄 <b>Գաղտնի Սանտա — Խաղ #${escapeHtml(room.code)}</b>`,
    "",
    "📲 Ցույց տուր այս QR կոդը ընկերներիդ կամ ուղարկիր նրանց՝ խաղին արագ միանալու համար։",
    `🔗 Հղում՝ <code>${escapeHtml(inviteLink)}</code>`,
  ].join("\n");
}

/** Inline keyboard attached to the QR invite photo. */
export function buildQrInviteKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: BUTTONS.DELETE_MSG, callback_data: CALLBACK.DELETE_MSG }]],
  };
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
