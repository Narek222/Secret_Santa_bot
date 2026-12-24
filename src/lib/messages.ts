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
  ANTI_WISHLIST_MAX_LENGTH,
  BUDGET_MAX_LENGTH,
  CALLBACK,
  CARD_MESSAGE_MAX_LENGTH,
  EVENT_DATE_MAX_LENGTH,
  PARTICIPANTS_LIST_LIMIT,
  WISHLIST_MAX_LENGTH,
} from "./constants";
import { escapeHtml, normalizeUsername, truncate } from "./format";
import type {
  InlineKeyboardButton,
  InlineKeyboardMarkup,
  ReplyKeyboardMarkup,
} from "./telegram";
import type {
  AdminStats,
  FeedbackMessage,
  GiftStatus,
  Participant,
  QuickQuestionTopic,
  Room,
  RoomExclusion,
} from "./types";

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
  EDIT_ANTI_WISHLIST: "🚫 Ինչ չնվիրել",
  SKIP_EVENT_DATE: "⏭ Բաց թողնել",
  SKIP_THANK_YOU: "⏭ Բաց թողնել",
  GIFT_IDEAS: "💡 Նվերի 3 գաղափար",
  GIFT_IDEAS_AGAIN: "🔄 Այլ տարբերակներ",
  CONFIRM_RECEIVED: "🎉 Ստացել եմ նվերս",
  GIFT_READY: "🎁 Նվերը պատրաստ է",
  GIFT_STATUS_CHANGE: "↩️ Փոխել կարգավիճակը",
  CONFIRM_REVEAL: "🎭 Բացահայտել Սանտաներին",
  CONFIRM_REVEAL_YES: "✅ Այո, բացահայտել",
  CANCEL_REVEAL: "🔙 Չեղարկել",
  QUICK_COLOR: "🎨 Սիրելի գույնը",
  QUICK_SWEETS: "🍫 Քաղցրավենիք սիրո՞ւմ ես",
  QUICK_SIZE: "👕 Հագուստի չափսը",
  QUICK_HOBBY: "📚 Հոբբի / Հետաքրքրություններ",
  PARTICIPANTS: "👥 Մասնակիցներ",
  DRAW: "🎲 Բաժանել զույգերին",
  REMOVE_PARTICIPANT: "❌ Հեռացնել",
  MANAGE_USERS: "👥 Կառավարել մասնակցիներին",
  EXCLUSIONS: "⛔ Բացառություններ",
  ADD_EXCLUSION: "➕ Ավելացնել բացառություն",
  BACK_TO_GAME: "🔙 Վերադառնալ խաղին",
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
  FEEDBACK: "💬 Հարցեր և առաջարկներ",
  REPLY_TO_USER: "↩️ Պատասխանել օգտատիրոջը",
  FEEDBACK_WRITE_AGAIN: "💬 Գրել նորից",
  NUDGE_UNREADY: "🔔 Հիշեցնել չպատրաստվածներին",
  MAKE_CARD: "💌 Ստեղծել շնորհավորական բացիկ",
  ADMIN_REFRESH_STATS: "🔄 Թարմացնել վիճակագրությունը",
  ADMIN_OPEN_FEEDBACK: "📩 Չպատասխանված նամակներ",
  ADMIN_REPLY: "↩️ Պատասխանել",
} as const;

const SHARE_TEXT = "Միացիր մեր Գաղտնի Սանտա խաղին 🎅🎁";

/** Subtle visual divider used under card headers so every screen looks cohesive. */
export const MESSAGE_DIVIDER = "━━━━━━━━━━━━━━";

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
  GAME_ALREADY_REVEALED: "🎭 Սանտաներն արդեն բացահայտված են։",
  ONLY_CREATOR_CAN_REVEAL: "Միայն խաղի ստեղծողը կարող է բացահայտել Սանտաներին։",
  REVEAL_ONLY_AFTER_DRAW:
    "Սանտաներին կարող եք բացահայտել միայն այն բանից հետո, երբ զույգերը բաշխված կլինեն։",
  GIFT_ONLY_AFTER_DRAW:
    "Նվերի կարգավիճակը հասանելի է միայն այն բանից հետո, երբ զույգերը բաշխված կլինեն։",
  ONLY_CREATOR_CAN_MANAGE_EXCLUSIONS:
    "Միայն խաղի ստեղծողը կարող է կառավարել բացառությունները։",
  IMPOSSIBLE_EXCLUSIONS:
    "⚠️ Հնարավոր չէ բաժանել զույգերին՝ նշված բացառությունների պատճառով։ Խնդրում ենք հեռացնել որոշ բացառություններ կամ ավելացնել նոր մասնակիցներ։",
  EXCLUSION_ADDED: "✅ Բացառությունը ավելացվեց",
  EXCLUSION_REMOVED: "✅ Բացառությունը հեռացվեց",
  EXCLUSION_NOT_FOUND: "Բացառությունը չի գտնվել։",
  CANNOT_EXCLUDE_SELF: "Չեք կարող մասնակցին իր հետ բացառել։",
  ONLY_ADMIN_CAN_REPLY: "Միայն ադմինիստրատորը կարող է պատասխանել այս հաղորդագրությանը։",
  FEEDBACK_NOT_FOUND: "Հարցումը չի գտնվել։",
  ADMIN_FORBIDDEN: "⛔ Մուտքն արգելված է։",
  ONLY_CREATOR_CAN_NUDGE: "Միայն խաղի ստեղծողը կարող է հիշեցում ուղարկել։",
  NUDGE_ONLY_WHEN_MATCHED:
    "🔔 Հիշեցում կարող եք ուղարկել միայն այն բանից հետո, երբ զույգերը բաշխված լինեն։",
  NO_UNREADY_PARTICIPANTS: "✅ Բոլոր մասնակիցներն արդեն պատրաստ են։",
  CARD_ONLY_AFTER_DRAW:
    "💌 Բացիկ կարող եք ստեղծել միայն այն բանից հետո, երբ զույգերը բաշխված լինեն։",
  CARD_TARGET_NOT_FOUND: "😔 Չհաջողվեց գտնել Ձեր ստացողին բացիկի համար։",
  GIFT_IDEAS_ONLY_AFTER_DRAW:
    "💡 Նվերի գաղափարները հասանելի են միայն այն բանից հետո, երբ զույգերը բաշխված լինեն։",
  GIFT_IDEAS_TARGET_NOT_FOUND: "😔 Չհաջողվեց գտնել Ձեր ստացողին։",
  CONFIRM_RECEIVED_UNAVAILABLE:
    "🎁 Նվերի ստացումը հաստատելի է միայն խաղի ակտիվ փուլում։",
  CONFIRM_RECEIVED_NOT_READY:
    "⏳ Նվերի ստացումը հնարավոր կլինի հաստատել այն բանից հետո, երբ Ձեր Գաղտնի Սանտան նշի, որ նվերը պատրաստ է։",
  CONFIRM_RECEIVED_ALREADY: "✅ Դուք արդեն հաստատել եք նվերի ստացումը։",
  CONFIRM_RECEIVED_SANTA_NOT_FOUND:
    "😔 Չհաջողվեց գտնել Ձեր Գաղտնի Սանտային։",
} as const;

// ---------------------------------------------------------------------------
// Static texts
// ---------------------------------------------------------------------------

export const NON_TEXT_MESSAGE_TEXT = "🤔 Խնդրում ենք ուղարկել տեքստային հաղորդագրություն։";

export const NON_TEXT_STATE_MESSAGE_TEXT =
  "⚠️ Այս փուլում անհրաժեշտ է ուղարկել միայն տեքստային հաղորդագրություն (ոչ թե նկար, սթիքեր կամ ձայնային հաղորդագրություն)։";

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

export const ANTI_WISHLIST_EMPTY_TEXT =
  "🚫 Չնվիրել ցանկությունը չի կարող դատարկ լինել։ Գրեք, թե ինչ նվերներ չեք ցանկանում ստանալ։";

export const EVENT_DATE_EMPTY_TEXT =
  "📅 Միջոցառման օրը չի կարող դատարկ լինել։ Գրեք օրը և ժամը (օրինակ՝ Դեկտեմբերի 30, 19:00) կամ սեղմեք «⏭ Բաց թողնել»։";

export const CANCEL_EVENT_DATE_TEXT =
  "❌ Միջոցառման օրվա նշումը չեղարկված է։";

export const CANCEL_ANTI_WISHLIST_TEXT =
  "❌ «Ինչ չնվիրել» ցանկության լրացումը չեղարկված է։";

export const QUICK_QUESTION_SENT_TEXT =
  "✅ Ձեր անանուն հարցն ուղարկված է ստացողին։";

export const FEEDBACK_PROMPT_TEXT =
  "💬 <b>Հարցեր և առաջարկներ</b>\n\nՈւնե՞ք հարց բոտի վերաբերյալ, առաջարկ նոր ֆունկցիայի համար, կամ ցանկանո՞ւմ եք պատվիրել նմանատիպ Telegram բոտ կամ վեբ կայք Ձեր բիզնեսի համար։\n\nԳրեք Ձեր հաղորդագրությունը ստորև․";

export const FEEDBACK_SENT_TEXT =
  "✅ <b>Շնորհակալություն։</b> Ձեր հաղորդագրությունը հաջողությամբ ուղարկվել է ադմինիստրատորին։ Մենք շուտով կպատասխանենք Ձեզ այստեղ։";

export const FEEDBACK_REPLY_SENT_TEXT = "✅ Պատասխանը հաջողությամբ ուղարկվեց։";

export const FEEDBACK_REPLY_FAILED_TEXT =
  "😔 Չհաջողվեց ուղարկել պատասխանը օգտատիրոջը։ Հնարավոր է՝ նա արգելափակել է բոտին։";

export const CANCEL_FEEDBACK_TEXT =
  "❌ Հաղորդագրության ուղարկումը չեղարկված է։";

export const CANCEL_ADMIN_REPLY_TEXT =
  "❌ Պատասխանի ուղարկումը չեղարկված է։";

export const ADMIN_FORBIDDEN_TEXT = "⛔ Մուտքն արգելված է։";

export const CANCEL_CARD_TEXT = "❌ Բացիկի ստեղծումը չեղարկված է։";

export const CANCEL_THANK_YOU_TEXT = "❌ Շնորհակալական խոսքի ուղարկումը չեղարկված է։";

export const THANK_YOU_PROMPT_TEXT =
  "🥳 Շնորհավորում ենք։ Գրեք կարճ անանուն շնորհակալական խոսք Ձեր Գաղտնի Սանտային (կամ սեղմեք «Բաց թողնել»)․";

export const THANK_YOU_SENT_TEXT =
  "✅ Ձեր անանուն շնորհակալական խոսքն ուղարկված է Գաղտնի Սանտային։ 💝";

export const THANK_YOU_DELIVERY_FAILED_TEXT =
  "😔 Ցավոք, չհաջողվեց հասցնել շնորհակալական խոսքը Գաղտնի Սանտային։ Հնարավոր է՝ նա արգելափակել է բոտին։";

export const THANK_YOU_CONTEXT_LOST_TEXT =
  "😔 Ինչ-որ բան շփոթվեց, և չհաջողվեց ուղարկել շնորհակալական խոսքը։ Փորձեք նորից՝ բացելով /mygames։";

export const THANK_YOU_SKIPPED_TEXT =
  "👍 Ոչինչ, շնորհակալական խոսքը բաց թողնվեց։ Ուրախացեք Ձեր նվերով։ 🎁";

export const CARD_CONTEXT_LOST_TEXT =
  "😔 Ինչ-որ բան շփոթվեց, և չհաջողվեց ստեղծել բացիկը։ Փորձեք նորից՝ բացելով /mygames։";

export const CARD_DELIVERY_FAILED_TEXT =
  "😔 Չհաջողվեց ուղարկել բացիկը։ Խնդրում ենք փորձել կրկին։";

export const FEEDBACK_CONTEXT_LOST_TEXT =
  "😔 Ինչ-որ բան շփոթվեց, և չհաջողվեց գտնել հաղորդագրությունը։ Փորձեք նորից։";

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
  "✉️ <b>Անանուն հաղորդագրություն ստացողին</b>\n\nԳրեք ձեր հարցը կամ հաղորդագրությունը (ստացողը չի իմանա, թե ով եք դուք)․ Կամ ընտրեք պատրաստի հարցերից մեկը՝ ստորև։";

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

// ---------------------------------------------------------------------------
// Text builders
// ---------------------------------------------------------------------------

/** Persistent bottom menu shown on /start and whenever the user returns to the main menu. */
export function buildMainMenuKeyboard(): ReplyKeyboardMarkup {
  return {
    keyboard: [
      [{ text: BUTTONS.CREATE_ROOM }, { text: BUTTONS.MY_GAMES }],
      [{ text: BUTTONS.HOW_TO_PLAY }, { text: BUTTONS.FEEDBACK }],
    ],
    resize_keyboard: true,
    is_persistent: true,
  };
}

/** Inline keyboard with the "create new game" button shown under the how-to-play guide. */
export function buildHowToPlayKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.CREATE_ROOM, callback_data: CALLBACK.CREATE_ROOM }],
    ],
  };
}

/** Beautifully formatted Armenian guide explaining the full v1.0 Secret Santa workflow. */
export function buildHowToPlayText(): string {
  return [
    "📖 <b>Ինչպես խաղալ «Գաղտնի Սանտա»</b>",
    "",
    "1️⃣ <b>Ստեղծիր խաղ․</b> Սեղմիր «🎅 Ստեղծել նոր խաղ», նշիր բյուջեն, հանձնման օրը և քո ցանկությունները։",
    "2️⃣ <b>Հրավիրիր ընկերներիդ․</b> Կիսվիր հրավերի հղումով կամ գեներացրու տոնական <b>📲 QR Հրավեր</b> բացիկը։",
    "3️⃣ <b>Նշիր ցանկություններ և սահմանափակումներ․</b> Մասնակիցները լրացնում են իրենց ցանկություններն ու «🚫 Ինչ չնվիրել» ցուցակը, իսկ կազմակերպիչը կարող է ավելացնել <b>⛔ Բացառություններ</b> (ով ում չընկնի)։",
    "4️⃣ <b>Բաժանիր զույգերին․</b> Երբ բոլորը միանան (առնվազն 3 հոգի), սեղմիր «🎲 Բաժանել զույգերին»։ Յուրաքանչյուրը գաղտնի կստանա իր ստացողի տվյալները։",
    "5️⃣ <b>Անանուն շփում և Բացիկներ․</b> Կարող ես անանուն հարց տալ ստացողին, օգտվել «💡 Նվերի 3 գաղափար» խորհրդատուից, ստեղծել <b>💌 Շնորհավորական բացիկ</b> և նշել «🎁 Նվերը պատրաստ է»։",
    "",
    "🤖 <b>Հասանելի հրամաններ․</b>",
    "• /start — Գլխավոր մենյու",
    "• /mygames — Իմ ակտիվ և ավարտված խաղերը",
    "• /help — Խաղի կանոններ և հրամաններ",
    "• /feedback — Հարցեր և առաջարկներ ադմինին",
    "• /about — Բոտի և հեղինակի մասին",
  ].join("\n");
}

/** HTML caption shown under the dynamic welcome banner on /start. */
export function buildWelcomeCaption(): string {
  return [
    "🎅 <b>Բարի գալուստ «Գաղտնի Սանտա»</b>",
    MESSAGE_DIVIDER,
    "Ստեղծիր խաղի սենյակ, հրավիրիր ընկերներիդ QR կոդով կամ հղումով, և բոտը գաղտնի կբաժանի զույգերին։",
    "",
    "👇 Ընտրիր գործողությունը ստորև․",
  ].join("\n");
}

/** Inline quick-start buttons shown under the welcome banner. */
export function buildWelcomeKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        { text: BUTTONS.CREATE_ROOM, callback_data: CALLBACK.CREATE_ROOM },
        { text: BUTTONS.MY_GAMES, callback_data: CALLBACK.MY_GAMES },
      ],
    ],
  };
}

/** Short follow-up that installs the persistent bottom menu after the banner. */
export const WELCOME_MENU_HINT = "🎅 Օգտագործիր ներքևի մենյուն՝ ցանկացած պահի։";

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

/** Sent after the budget is saved; asks the creator for the optional event date. */
export function buildEventDatePrompt(budget: string): string {
  return [
    `✅ Բյուջեն պահպանված է՝ <b>${escapeHtml(budget)}</b>`,
    "",
    "📅 <b>Միջոցառման օրը</b>",
    "Նշեք միջոցառման օրը և ժամը (օրինակ՝ «Դեկտեմբերի 30, 19:00»)։",
    "Եթե դեռ չգիտեք՝ սեղմեք «⏭ Բաց թողնել»։",
  ].join("\n");
}

/** Keyboard shown while waiting for the optional event date. */
export function buildEventDateKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.SKIP_EVENT_DATE, callback_data: CALLBACK.SKIP_EVENT_DATE }],
    ],
  };
}

export function buildEventDateTooLongText(): string {
  return `📅 Միջոցառման օրը շատ երկար է․ գրեք այն ավելի կարճ՝ առավելագույնը ${EVENT_DATE_MAX_LENGTH} նիշ։`;
}

/** Sent after the event date step; asks the creator (or joiner) for their wishlist. */
export function buildWishlistPromptAfterBudget(budget: string, eventDate?: string | null): string {
  const date = eventDate?.trim();
  return [
    `✅ Բյուջեն պահպանված է՝ <b>${escapeHtml(budget)}</b>`,
    ...(date ? [`📅 Միջոցառման օրը՝ <b>${escapeHtml(date)}</b>`] : []),
    "",
    "📝 <b>Նվերի ցանկություն</b>",
    "Հիմա գրեք Ձեր նվերի ցանկությունները՝ ինչ նվեր կցանկանայիք ստանալ։",
    "Օրինակ՝ «Գիրք, տաք շարֆ կամ սուրճի բաժակ»։",
  ].join("\n");
}

/** Sent when the user taps "🚫 Ինչ չնվիրել". */
export function buildEditAntiWishlistPrompt(currentAntiWishlist: string | null): string {
  const current = currentAntiWishlist?.trim();
  const lines = [
    "<b>🚫 Ինչ չնվիրել</b>",
    "",
    "Նշեք, թե ինչ նվերներ հաստատ չեք ցանկանում ստանալ (օրինակ՝ ալերգիաներ, անցանկալի իրեր)․",
  ];

  if (current) {
    lines.push(
      "",
      "🚫 <b>Ձեր ընթացիկ ցուցակը՝</b>",
      `<blockquote>${escapeHtml(current)}</blockquote>`,
      "",
      "Գրեք նոր ցուցակը մեկ հաղորդագրությամբ, և այն կփոխարինի նախորդին։",
    );
  }

  return lines.join("\n");
}

export function buildAntiWishlistTooLongText(): string {
  return `🚫 Ցուցակը շատ երկար է․ առավելագույնը ${ANTI_WISHLIST_MAX_LENGTH} նիշ։ Խնդրում ենք կրճատել այն և նորից ուղարկել։`;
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
  /** Number of participants who already marked their gift as ready (creator progress). */
  readyCount?: number;
  /** Number of exclusion pairs configured for a waiting room. */
  exclusionsCount?: number;
  /** Whether the viewer's own Santa already marked the gift as ready. */
  santaReady?: boolean;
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
  exclusionsCount = 0,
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
    [
      {
        text: BUTTONS.EDIT_ANTI_WISHLIST,
        callback_data: `${CALLBACK.EDIT_ANTI_WISHLIST_PREFIX}${room.id}`,
      },
    ],
  ];

  const isCreator = room.creator_id === viewerTelegramId;
  if (isCreator) {
    rows.push([buildRefreshButton(room)]);
    rows.push([
      {
        text: `${BUTTONS.EXCLUSIONS} (${exclusionsCount})`,
        callback_data: `${CALLBACK.EXCLUSIONS_PREFIX}${room.id}`,
      },
    ]);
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

export interface MatchedRoomKeyboardOptions {
  /** Gift status of the participant who will see the keyboard. */
  giftStatus?: GiftStatus;
  /** Number of participants who already marked their gift as ready. */
  readyCount?: number;
  /** Total number of participants in the room. */
  totalCount?: number;
  /** Whether the viewer's own Santa already marked the gift as ready. */
  santaReady?: boolean;
  /** Whether the viewer already confirmed receiving their gift. */
  giftReceived?: boolean;
}

/** Keyboard for a matched room card, adapted for creators and participants. */
export function buildMatchedRoomKeyboard(
  room: Room,
  viewerTelegramId: number,
  options: MatchedRoomKeyboardOptions = {},
): InlineKeyboardMarkup {
  const giftStatus = options.giftStatus ?? "preparing";
  const readyCount = options.readyCount ?? 0;
  const totalCount = options.totalCount ?? 0;
  const santaReady = options.santaReady ?? false;
  const giftReceived = options.giftReceived ?? false;
  const giftButton: InlineKeyboardButton =
    giftStatus === "ready"
      ? {
          text: BUTTONS.GIFT_STATUS_CHANGE,
          callback_data: `${CALLBACK.GIFT_RESET_PREFIX}${room.id}`,
        }
      : {
          text: BUTTONS.GIFT_READY,
          callback_data: `${CALLBACK.GIFT_READY_PREFIX}${room.id}`,
        };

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
      {
        text: BUTTONS.EDIT_ANTI_WISHLIST,
        callback_data: `${CALLBACK.EDIT_ANTI_WISHLIST_PREFIX}${room.id}`,
      },
    ],
    [giftButton],
    ...(santaReady && !giftReceived
      ? [
          [
            {
              text: BUTTONS.CONFIRM_RECEIVED,
              callback_data: `${CALLBACK.CONFIRM_RECEIVED_PREFIX}${room.id}`,
            },
          ],
        ]
      : []),
    [
      {
        text: BUTTONS.GIFT_IDEAS,
        callback_data: `${CALLBACK.GIFT_IDEAS_PREFIX}${room.id}`,
      },
    ],
    [
      {
        text: BUTTONS.MAKE_CARD,
        callback_data: `${CALLBACK.MAKE_CARD_PREFIX}${room.id}`,
      },
    ],
    [buildRefreshButton(room)],
  ];

  if (room.creator_id === viewerTelegramId) {
    if (totalCount > 0 && readyCount < totalCount) {
      rows.push([
        {
          text: `${BUTTONS.NUDGE_UNREADY} (${totalCount - readyCount})`,
          callback_data: `${CALLBACK.NUDGE_UNREADY_PREFIX}${room.id}`,
        },
      ]);
    }
    rows.push([
      {
        text: BUTTONS.CONFIRM_REVEAL,
        callback_data: `${CALLBACK.CONFIRM_REVEAL_PREFIX}${room.id}`,
      },
    ]);
    rows.push([buildDeleteRoomButton(room)]);
  }

  return { inline_keyboard: rows };
}

/** Keyboard for a room whose Santas have already been revealed. */
export function buildRevealedRoomKeyboard(
  room: Room,
  viewerTelegramId: number,
  participantCount = 0,
): InlineKeyboardMarkup {
  const rows: InlineKeyboardButton[][] = [];
  if (participantCount > 0) {
    rows.push([buildParticipantsCountButton(room, participantCount)]);
  }
  rows.push([buildRefreshButton(room)]);
  if (room.creator_id === viewerTelegramId) {
    rows.push([buildDeleteRoomButton(room)]);
  }
  return { inline_keyboard: rows };
}

export function buildRoomCard(params: RoomCardParams): { text: string; keyboard: InlineKeyboardMarkup } {
  const { room, participant, botUsername, participantCount, mode } = params;
  const readyCount = params.readyCount ?? 0;
  const exclusionsCount = params.exclusionsCount ?? 0;
  const budget = room.budget?.trim() || "նշված չէ";
  const eventDate = room.event_date?.trim();
  const antiWishlist = participant.anti_wishlist?.trim();
  const isMatched = room.status === "matched";
  const isRevealed = room.status === "revealed";
  const isDrawn = isMatched || isRevealed;

  const header = isRevealed
    ? "<b>🎭 Սանտաները բացահայտված են։</b>"
    : isMatched
      ? "<b>🎲 Այս խաղի զույգերը բաշխված են։</b>"
      : mode === "saved"
        ? "<b>✅ Ձեր ցանկությունը պահպանված է։</b>"
        : mode === "updated"
          ? "<b>✅ Ձեր նոր ցանկությունը պահպանված է։</b>"
          : "<b>🎄 Ձեր խաղի քարտը</b>";

  const lines = [
    header,
    MESSAGE_DIVIDER,
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    ...(eventDate ? [`📅 Միջոցառման օրը՝ ${escapeHtml(eventDate)}`] : []),
    `👥 ${isDrawn ? "Մասնակիցներ" : "Միացած մասնակիցներ"}՝ ${participantCount}`,
    "🎁 Ցանկություններ՝",
    `<blockquote>${safeWishlistText(participant.wishlist)}</blockquote>`,
  ];

  if (antiWishlist) {
    lines.push(
      "",
      "🚫 Չնվիրել՝",
      `<blockquote>${escapeHtml(antiWishlist)}</blockquote>`,
    );
  }

  if (isMatched) {
    lines.push(
      "",
      participant.gift_status === "ready"
        ? "✅ Նվերի կարգավիճակ՝ Պատրաստ է"
        : "⏳ Նվերի կարգավիճակ՝ Պատրաստվում է",
    );
    if (room.creator_id === participant.telegram_id) {
      lines.push(`📊 Պատրաստ նվերներ՝ ${readyCount}/${participantCount}`);
    }
    if (participant.gift_received) {
      lines.push("🎉 Նվերի ստացումը հաստատված է։");
    }
    lines.push("", "🤫 <b>Զույգերը գաղտնի են․ վայելեք նվերների փոխանակումը։</b>");
  } else if (isRevealed) {
    lines.push("", "🎭 <b>Սանտաները բացահայտված են։</b>");
  } else {
    const inviteLink = buildInviteLink(botUsername, room.code);
    lines.push(
      "",
      "🔗 <b>Կիսվեք այս հղումով ընկերների հետ, որ նրանք նույնպես միանան խաղին․</b>",
      `<code>${escapeHtml(inviteLink)}</code>`,
    );
  }

  const keyboard = isRevealed
    ? buildRevealedRoomKeyboard(room, participant.telegram_id, participantCount)
    : isMatched
      ? buildMatchedRoomKeyboard(room, participant.telegram_id, {
          giftStatus: participant.gift_status,
          readyCount,
          totalCount: participantCount,
          santaReady: params.santaReady ?? false,
          giftReceived: participant.gift_received,
        })
      : buildWaitingRoomKeyboard(
          room,
          participant.telegram_id,
          participantCount,
          botUsername,
          exclusionsCount,
        );

  return {
    text: lines.join("\n"),
    keyboard,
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
  eventDate?: string | null;
}

/** Private message sent to a participant revealing who they are gifting to. */
export function buildAssignmentMessage(params: AssignmentMessageParams): string {
  const { recipient, budget, eventDate } = params;
  const name = escapeHtml(recipient.full_name.trim() || "Անանուն մասնակից");
  const username = normalizeUsername(recipient.username);
  const wishlist = recipient.wishlist?.trim();
  const antiWishlist = recipient.anti_wishlist?.trim();
  const date = eventDate?.trim();

  const lines = [
    "<b>🎅 Զույգերը բաշխված են։</b>",
    MESSAGE_DIVIDER,
    "<b>🎁 Դուք նվեր եք ընտրում՝</b>",
    `<b>${name}-ին</b>`,
    ...(username ? [`📱 Թեգը՝ @${escapeHtml(username)}`] : []),
    "",
    `💰 Բյուջե՝ ${escapeHtml(budget?.trim() || "նշված չէ")}`,
    ...(date ? [`📅 Միջոցառման օրը՝ ${escapeHtml(date)}`] : []),
    "",
    "📝 Նվերի ցանկություն՝",
    wishlist
      ? `<blockquote>${escapeHtml(wishlist)}</blockquote>`
      : "Ցանկություն չի նշել։ Կարող եք նվեր ընտրել Ձեր հայեցողությամբ։",
    ...(antiWishlist
      ? ["", "🚫 Չնվիրել՝", `<blockquote>${escapeHtml(antiWishlist)}</blockquote>`]
      : []),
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
    const statusLabel =
      room.status === "revealed"
        ? "Սանտաները բացահայտված են"
        : room.status === "matched"
          ? "զույգերը բաշխված են"
          : "սպասում է";
    const roleLabel = isCreator ? "ստեղծող" : "մասնակից";
    const icon = room.status === "revealed" ? "🎭" : room.status === "matched" ? "🎲" : "🎄";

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
  /** Number of exclusion pairs configured for the room. */
  exclusionsCount?: number;
}

/** Dashboard shown when the user opens one of their waiting rooms from /mygames. */
export function buildWaitingRoomDashboard(params: WaitingRoomDashboardParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, participants, viewerId, botUsername } = params;
  const budget = room.budget?.trim() || "նշված չէ";
  const eventDate = room.event_date?.trim();
  const inviteLink = buildInviteLink(botUsername, room.code);

  const lines = [
    "🎄 <b>Խաղի կառավարում</b>",
    MESSAGE_DIVIDER,
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    ...(eventDate ? [`📅 Միջոցառման օրը՝ ${escapeHtml(eventDate)}`] : []),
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
    keyboard: buildWaitingRoomKeyboard(
      room,
      viewerId,
      participants.length,
      botUsername,
      params.exclusionsCount ?? 0,
    ),
  };
}

export interface MatchedRoomDashboardParams {
  room: Room;
  recipient: Participant;
  /** Telegram ID of the viewer (defaults to the room creator for backwards compatibility). */
  viewerId?: number;
  /** The viewer's own participant row (used for gift status and progress). */
  viewer?: Participant;
  /** Number of participants who already marked their gift as ready. */
  readyCount?: number;
  /** Total number of participants in the room. */
  totalCount?: number;
  /** Whether the viewer's own Santa already marked the gift as ready. */
  santaReady?: boolean;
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
  const antiWishlist = recipient.anti_wishlist?.trim();
  const budget = room.budget?.trim() || "նշված չէ";
  const eventDate = room.event_date?.trim();
  const giftStatus = params.viewer?.gift_status ?? "preparing";
  const totalCount = params.totalCount ?? 0;
  const readyCount = params.readyCount ?? 0;

  const lines = [
    "<b>🎲 Այս խաղի զույգերը բաշխված են։</b>",
    MESSAGE_DIVIDER,
    `🎄 Խաղի կոդը՝ <code>${escapeHtml(room.code)}</code>`,
    `💰 Բյուջե՝ ${escapeHtml(budget)}`,
    ...(eventDate ? [`📅 Միջոցառման օրը՝ ${escapeHtml(eventDate)}`] : []),
    "",
    "<b>🎁 Դուք նվեր եք ընտրում՝</b>",
    `<b>${name}-ին</b>`,
    username ? `📱 Թեգը՝ @${escapeHtml(username)}` : "📱 Թեգը՝ չի նշված",
    "",
    "📝 Նվերի ցանկություն՝",
    wishlist
      ? `<blockquote>${escapeHtml(wishlist)}</blockquote>`
      : "Ցանկություն չի նշել։ Կարող եք նվեր ընտրել Ձեր հայեցողությամբ։",
    ...(antiWishlist
      ? ["", "🚫 Չնվիրել՝", `<blockquote>${escapeHtml(antiWishlist)}</blockquote>`]
      : []),
    "",
    giftStatus === "ready"
      ? "✅ Նվերի կարգավիճակ՝ Պատրաստ է"
      : "⏳ Նվերի կարգավիճակ՝ Պատրաստվում է",
  ];

  if (room.creator_id === viewerId && totalCount > 0) {
    lines.push(`📊 Պատրաստ նվերներ՝ ${readyCount}/${totalCount}`);
  }
  if (params.viewer?.gift_received) {
    lines.push("🎉 Նվերի ստացումը հաստատված է։");
  }

  return {
    text: lines.join("\n"),
    keyboard: buildMatchedRoomKeyboard(room, viewerId, {
      giftStatus,
      readyCount,
      totalCount,
      santaReady: params.santaReady ?? false,
      giftReceived: params.viewer?.gift_received ?? false,
    }),
  };
}

/** Fallback message when a matched participant has no assigned recipient. */
export function buildMatchedRoomUnavailableText(room: Room): string {
  return [
    "🎲 <b>Այս խաղի զույգերը բաշխված են։</b>",
    MESSAGE_DIVIDER,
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
// Creator exclusion rules ("who cannot gift whom")
// ---------------------------------------------------------------------------

export const EXCLUSIONS_DASHBOARD_TEXT =
  "⛔ <b>Բացառությունների կանոններ</b>\nՆշեք այն զույգերին, որոնք <b>չպետք է իրար նվեր գնեն</b> (օրինակ՝ ամուսիններ կամ քույր-եղբայր)․";

export const ADD_EXCLUSION_STEP1_TEXT = "Ընտրեք առաջին մասնակցին․";

function participantButtonName(fullName: string): string {
  return truncate(fullName.trim() || "Անանուն մասնակից", 50);
}

function participantMessageName(fullName: string): string {
  return escapeHtml(fullName.trim() || "Անանուն մասնակից");
}

export interface ExclusionsDashboardParams {
  room: Room;
  participants: readonly Participant[];
  exclusions: readonly RoomExclusion[];
}

/** Creator screen listing all exclusion pairs with delete buttons. */
export function buildExclusionsDashboard(params: ExclusionsDashboardParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, participants, exclusions } = params;
  const participantsById = new Map(
    participants.map((participant) => [participant.telegram_id, participant]),
  );
  const nameOf = (telegramId: number): string =>
    participantsById.get(telegramId)?.full_name ?? "Անանուն մասնակից";

  const lines = [EXCLUSIONS_DASHBOARD_TEXT];
  if (exclusions.length === 0) {
    lines.push("", "Դեռ բացառություններ չեն նշվել։");
  } else {
    lines.push("", "<b>Նշված բացառությունները՝</b>");
    exclusions.forEach((exclusion, index) => {
      lines.push(
        `${index + 1}. ${participantMessageName(nameOf(exclusion.user_a_telegram_id))} ↔️ ${participantMessageName(
          nameOf(exclusion.user_b_telegram_id),
        )}`,
      );
    });
  }

  const rows: InlineKeyboardButton[][] = exclusions.map((exclusion) => {
    const nameA = participantButtonName(nameOf(exclusion.user_a_telegram_id));
    const nameB = participantButtonName(nameOf(exclusion.user_b_telegram_id));
    return [
      {
        text: `🗑 ${nameA} ↔️ ${nameB}`,
        callback_data: `${CALLBACK.DELETE_EXCLUSION_PREFIX}${exclusion.id}`,
      },
    ];
  });

  rows.push([
    {
      text: BUTTONS.ADD_EXCLUSION,
      callback_data: `${CALLBACK.ADD_EXCLUSION_STEP1_PREFIX}${room.id}`,
    },
  ]);
  rows.push([
    {
      text: BUTTONS.BACK_TO_GAME,
      callback_data: `${CALLBACK.VIEW_ROOM_PREFIX}${room.id}`,
    },
  ]);

  return { text: lines.join("\n"), keyboard: { inline_keyboard: rows } };
}

export function buildAddExclusionStep1Prompt(): string {
  return ADD_EXCLUSION_STEP1_TEXT;
}

/** Keyboard listing every participant as the first member of the pair. */
export function buildAddExclusionStep1Keyboard(
  roomId: string,
  participants: readonly Participant[],
): InlineKeyboardMarkup {
  return {
    inline_keyboard: participants.map((participant) => [
      {
        text: participantButtonName(participant.full_name),
        callback_data: `${CALLBACK.ADD_EXCLUSION_STEP2_PREFIX}${roomId}_${participant.telegram_id}`,
      },
    ]),
  };
}

export function buildAddExclusionStep2Prompt(userAFullName: string): string {
  return `Ընտրեք երկրորդ մասնակցին, ում հետ <b>${escapeHtml(
    userAFullName.trim() || "Անանուն մասնակից",
  )}</b>-ը չպետք է զույգ կազմի․`;
}

/** Keyboard listing the participants that can be paired with `userA`. */
export function buildAddExclusionStep2Keyboard(
  roomId: string,
  userATelegramId: number,
  candidates: readonly Participant[],
): InlineKeyboardMarkup {
  return {
    inline_keyboard: candidates.map((participant) => [
      {
        text: participantButtonName(participant.full_name),
        callback_data: `${CALLBACK.SAVE_EXCLUSION_PREFIX}${roomId}_${userATelegramId}_${participant.telegram_id}`,
      },
    ]),
  };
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

/** One-tap quick question templates shown in the anonymous chat. */
export const QUICK_QUESTIONS: Record<QuickQuestionTopic, { label: string; question: string }> = {
  color: {
    label: BUTTONS.QUICK_COLOR,
    question: "🎨 Ի՞նչ է քո սիրելի գույնը։",
  },
  sweets: {
    label: BUTTONS.QUICK_SWEETS,
    question: "🍫 Քաղցրավենիք սիրո՞ւմ ես։ Եթե այո՝ ո՞րն է ամենաշատը սիրում։",
  },
  size: {
    label: BUTTONS.QUICK_SIZE,
    question: "👕 Ի՞նչ է քո հագուստի չափսը։",
  },
  hobby: {
    label: BUTTONS.QUICK_HOBBY,
    question: "📚 Ի՞նչ հոբբի կամ հետաքրքրություններ ունես։",
  },
};

/** Formatted Armenian question text for a quick question template. */
export function buildQuickQuestionText(topic: QuickQuestionTopic): string {
  return QUICK_QUESTIONS[topic].question;
}

/** Keyboard with the four quick question templates and a cancel button. */
export function buildAnonToRecipientKeyboard(roomId: string): InlineKeyboardMarkup {
  const quickButton = (topic: QuickQuestionTopic): InlineKeyboardButton => ({
    text: QUICK_QUESTIONS[topic].label,
    callback_data: `${CALLBACK.QUICK_QUESTION_PREFIX}${roomId}_${topic}`,
  });

  return {
    inline_keyboard: [
      [quickButton("color"), quickButton("sweets")],
      [quickButton("size"), quickButton("hobby")],
      [{ text: BUTTONS.CANCEL, callback_data: CALLBACK.CANCEL_STATE }],
    ],
  };
}

// ---------------------------------------------------------------------------
// Gift-ready status and recipient updates
// ---------------------------------------------------------------------------

/** Anonymous notification sent to the recipient once their Santa is ready. */
export function buildGiftReadyNotification(room: Room): string {
  return `🎅 <b>Հիանալի նորություն (Խաղ #${escapeHtml(room.code)})․</b>\nՔո Գաղտնի Սանտան արդեն պատրաստել է քո նվերը։ Պատրաստվիր անակնկալի 🎁✨`;
}

/** Quiet notification sent to a Santa when their recipient updates their lists. */
export function buildRecipientUpdateNotification(params: {
  room: Room;
  recipient: Participant;
}): string {
  const { room, recipient } = params;
  const name = escapeHtml(recipient.full_name.trim() || "Անանուն մասնակից");
  const wishlist = recipient.wishlist?.trim();
  const antiWishlist = recipient.anti_wishlist?.trim();

  return [
    `🔔 <b>Թարմացում (Խաղ #${escapeHtml(room.code)})․</b>`,
    "",
    `Քո ստացողը՝ <b>${name}</b>, թարմացրել է իր ցանկությունը / «Ինչ չնվիրել» ցուցակը։`,
    "",
    "🎁 Ցանկություններ՝",
    wishlist
      ? `<blockquote>${escapeHtml(wishlist)}</blockquote>`
      : "Ցանկություն չի նշել։",
    ...(antiWishlist
      ? ["", "🚫 Չնվիրել՝", `<blockquote>${escapeHtml(antiWishlist)}</blockquote>`]
      : []),
  ].join("\n");
}

// ---------------------------------------------------------------------------
// End-of-game Santa reveal
// ---------------------------------------------------------------------------

/** Confirmation shown to the creator before revealing all Santas. */
export function buildRevealConfirmationText(): string {
  return "⚠️ Վստա՞հ եք, որ խաղն ավարտվել է և ցանկանում եք բոլորին ուղարկել, թե ով ում Գաղտնի Սանտան էր։";
}

export function buildRevealConfirmationKeyboard(roomId: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.CONFIRM_REVEAL_YES,
          callback_data: `${CALLBACK.REVEAL_SANTAS_PREFIX}${roomId}`,
        },
        {
          text: BUTTONS.CANCEL_REVEAL,
          callback_data: `${CALLBACK.VIEW_ROOM_PREFIX}${roomId}`,
        },
      ],
    ],
  };
}

export interface RevealSummaryParams {
  room: Room;
  participants: readonly Participant[];
}

/** Festive summary of every Santa -> recipient pairing, sent to all participants. */
export function buildRevealSummaryText(params: RevealSummaryParams): string {
  const { room, participants } = params;
  const byTelegramId = new Map(participants.map((participant) => [participant.telegram_id, participant]));
  const eventDate = room.event_date?.trim();

  const header = [
    "🎭 <b>Գաղտնի Սանտաները բացահայտված են։</b>",
    MESSAGE_DIVIDER,
    `🎄 Խաղ՝ <code>#${escapeHtml(room.code)}</code>`,
    ...(eventDate ? [`📅 Միջոցառման օրը՝ ${escapeHtml(eventDate)}`] : []),
    "",
  ];
  const lines = [...header];
  const pairLines: string[] = [];
  let usedChars = header.join("\n").length;
  const textBudget = 3600;
  let omitted = 0;

  for (const santa of participants) {
    if (santa.target_telegram_id === null) {
      continue;
    }
    const recipient = byTelegramId.get(santa.target_telegram_id);
    if (!recipient) {
      continue;
    }
    const santaName = escapeHtml(santa.full_name.trim() || "Անանուն մասնակից");
    const recipientName = escapeHtml(recipient.full_name.trim() || "Անանուն մասնակից");
    const line = `🎅 <b>${santaName}</b> ➔ 🎁 <b>${recipientName}</b>`;
    if (pairLines.length > 0 && usedChars + line.length + 1 > textBudget) {
      omitted += 1;
      continue;
    }
    pairLines.push(line);
    usedChars += line.length + 1;
  }

  lines.push(...pairLines);
  if (omitted > 0) {
    lines.push("", `… և ևս ${omitted} զույգ։`);
  }
  lines.push("", "🎁 Ուրախ Նոր Տարի բոլորիդ։ Շնորհավոր Ամանոր և Սուրբ Ծնունդ։");
  return lines.join("\n");
}

export interface RevealedRoomDashboardParams {
  room: Room;
  participants: readonly Participant[];
  viewerId: number;
}

/** Dashboard shown when a participant opens a revealed room from /mygames. */
export function buildRevealedRoomDashboard(params: RevealedRoomDashboardParams): {
  text: string;
  keyboard: InlineKeyboardMarkup;
} {
  const { room, participants, viewerId } = params;
  return {
    text: buildRevealSummaryText({ room, participants }),
    keyboard: buildRevealedRoomKeyboard(room, viewerId, participants.length),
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
// Questions & suggestions (user feedback -> admin)
// ---------------------------------------------------------------------------

/** Notification sent to the admin for every new feedback message. */
export function buildFeedbackAdminNotification(feedback: FeedbackMessage): string {
  const senderName = escapeHtml(feedback.sender_name.trim() || "Օգտատեր");
  const username = normalizeUsername(feedback.sender_username);
  return [
    "📩 <b>Նոր հարց / առաջարկ բոտից</b>",
    "",
    `👤 <b>Օգտատեր՝</b> ${senderName} (${
      username ? `@${escapeHtml(username)}` : "առանց username"
    })`,
    `🆔 <code>${feedback.sender_telegram_id}</code>`,
    "",
    `<blockquote>${escapeHtml(feedback.message)}</blockquote>`,
  ].join("\n");
}

/** Inline keyboard attached to the admin's feedback notification. */
export function buildFeedbackAdminKeyboard(feedbackId: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.REPLY_TO_USER,
          callback_data: `${CALLBACK.REPLY_FEEDBACK_PREFIX}${feedbackId}`,
        },
      ],
    ],
  };
}

/** Prompt shown to the admin while typing a reply to a user. */
export function buildAdminReplyPrompt(senderName: string): string {
  const name = escapeHtml(senderName.trim() || "Օգտատեր");
  return `✍️ Գրեք Ձեր պատասխանը <b>${name}</b>-ին․`;
}

/** Reply message delivered to the user from the admin. */
export function buildAdminReplyToUserText(reply: string): string {
  return [
    "👨‍💻 <b>Պատասխան ադմինիստրատորից․</b>",
    "",
    `<blockquote>${escapeHtml(reply)}</blockquote>`,
  ].join("\n");
}

/** Inline keyboard attached to the admin's reply, allowing the user to write again. */
export function buildFeedbackWriteAgainKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.FEEDBACK_WRITE_AGAIN, callback_data: CALLBACK.START_FEEDBACK }],
    ],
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

// ---------------------------------------------------------------------------
// Smart nudge reminder and personalized holiday gift card
// ---------------------------------------------------------------------------

/** Anonymous reminder sent to participants whose gift is not marked ready yet. */
export function buildUnreadyReminderText(room: Room): string {
  return [
    `⏳ <b>Հիշեցում Գաղտնի Սանտային (Խաղ #${escapeHtml(room.code)})</b>`,
    "",
    "Խաղի կազմակերպիչը հիշեցնում է, որ նվերների հանձնման օրը մոտենում է։ Երբ նվերդ պատրաստ լինի, սեղմիր «🎁 Նվերը պատրաստ է» կոճակը։",
  ].join("\n");
}

/** Prompt asking a Santa to write the short holiday wish for their gift card. */
export function buildMakeCardPrompt(recipientFullName: string): string {
  const name = escapeHtml(recipientFullName.trim() || "ընկեր");
  return `✍️ Գրեք կարճ ամանորյա մաղթանք <b>${name}</b>-ի բացիկի համար (մինչև ${CARD_MESSAGE_MAX_LENGTH} նիշ)․`;
}

// ---------------------------------------------------------------------------
// Admin analytics dashboard
// ---------------------------------------------------------------------------

export function buildAdminDashboardText(stats: AdminStats): string {
  return [
    "📊 <b>Գաղտնի Սանտա — Ադմին վահանակ</b>",
    "",
    `🏠 Ընդհանուր խաղեր՝ ${stats.totalRooms}`,
    `   ⏳ Սպասում՝ ${stats.waitingRooms}`,
    `   🎲 Զույգերը բաշխված՝ ${stats.matchedRooms}`,
    `   🎭 Բացահայտված՝ ${stats.revealedRooms}`,
    `👥 Ընդհանուր մասնակիցներ՝ ${stats.totalParticipants} (եզակի օգտատերեր՝ ${stats.uniqueTelegramUsers})`,
    `🎁 Պատրաստ նվերներ՝ ${stats.readyGifts}`,
    `💬 Նոր հարցեր/առաջարկներ՝ ${stats.openFeedback}`,
  ].join("\n");
}

export function buildAdminDashboardKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.ADMIN_REFRESH_STATS, callback_data: CALLBACK.ADMIN_STATS }],
      [{ text: BUTTONS.ADMIN_OPEN_FEEDBACK, callback_data: CALLBACK.ADMIN_OPEN_FEEDBACK }],
    ],
  };
}

export function buildAdminOpenFeedbackText(feedbackList: readonly FeedbackMessage[]): string {
  const lines = ["📩 <b>Չպատասխանված նամակներ</b>", ""];

  if (feedbackList.length === 0) {
    lines.push("✅ Նոր չպատասխանված նամակներ չկան։");
    return lines.join("\n");
  }

  feedbackList.forEach((feedback, index) => {
    const senderName = escapeHtml(truncate(feedback.sender_name.trim() || "Օգտատեր", 64));
    const username = normalizeUsername(feedback.sender_username);
    const message = escapeHtml(truncate(feedback.message.trim(), 420));
    lines.push(
      `${index + 1}. 👤 <b>${senderName}</b>${
        username ? ` (@${escapeHtml(truncate(username, 32))})` : ""
      }`,
      `🆔 <code>${feedback.sender_telegram_id}</code>`,
      `<blockquote>${message}</blockquote>`,
      "",
    );
  });

  if (lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

export function buildAdminOpenFeedbackKeyboard(
  feedbackList: readonly FeedbackMessage[],
): InlineKeyboardMarkup {
  if (feedbackList.length === 0) {
    // Telegram rejects an empty inline_keyboard, so keep the dashboard controls.
    return buildAdminDashboardKeyboard();
  }
  return {
    inline_keyboard: feedbackList.map((feedback) => [
      {
        text: BUTTONS.ADMIN_REPLY,
        callback_data: `${CALLBACK.REPLY_FEEDBACK_PREFIX}${feedback.id}`,
      },
    ]),
  };
}

/** Keyboard under the room card. The draw button is only shown to the creator of a waiting room. */
export function buildRoomCardKeyboard(
  room: Room,
  viewerTelegramId: number,
  options: {
    participantCount?: number;
    botUsername?: string;
    giftStatus?: GiftStatus;
    exclusionsCount?: number;
    readyCount?: number;
    totalCount?: number;
    santaReady?: boolean;
    giftReceived?: boolean;
  } = {},
): InlineKeyboardMarkup {
  if (room.status === "revealed") {
    return buildRevealedRoomKeyboard(room, viewerTelegramId, options.participantCount ?? 0);
  }
  if (room.status === "matched") {
    return buildMatchedRoomKeyboard(room, viewerTelegramId, {
      ...(options.giftStatus ? { giftStatus: options.giftStatus } : {}),
      readyCount: options.readyCount ?? 0,
      totalCount: options.totalCount ?? options.participantCount ?? 0,
      santaReady: options.santaReady ?? false,
      giftReceived: options.giftReceived ?? false,
    });
  }
  return buildWaitingRoomKeyboard(
    room,
    viewerTelegramId,
    options.participantCount ?? 0,
    options.botUsername ?? "",
    options.exclusionsCount ?? 0,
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

// ---------------------------------------------------------------------------
// Smart gift advisor
// ---------------------------------------------------------------------------

export interface GiftIdeasTextParams {
  recipientFullName?: string | null;
  budget?: string | null;
  ideas: readonly string[];
}

/** Clean HTML message with three Armenian gift ideas for the viewer's recipient. */
export function buildGiftIdeasText(params: GiftIdeasTextParams): string {
  const name = params.recipientFullName?.trim();
  const budget = params.budget?.trim();
  const lines = [
    "💡 <b>Նվերի 3 գաղափար քո ստացողի համար</b>",
    "",
  ];

  if (name) {
    lines.push(`🎁 Ստացող՝ <b>${escapeHtml(name)}</b>`);
  }
  if (budget) {
    lines.push(`💰 Բյուջե՝ ${escapeHtml(budget)}`);
  }
  if (name || budget) {
    lines.push("");
  }

  params.ideas.slice(0, 3).forEach((idea, index) => {
    lines.push(`${index + 1}. ${escapeHtml(idea)}`);
  });

  lines.push("", "✨ Ընտրիր քո սրտով և ուրախացրու ստացողին։");
  return lines.join("\n");
}

/** Inline keyboard under the gift ideas message. */
export function buildGiftIdeasKeyboard(roomId: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.GIFT_IDEAS_AGAIN,
          callback_data: `${CALLBACK.GIFT_IDEAS_PREFIX}${roomId}`,
        },
      ],
    ],
  };
}

// ---------------------------------------------------------------------------
// Gift received confirmation and anonymous thank-you note
// ---------------------------------------------------------------------------

/** Inline keyboard with the option to skip the thank-you note. */
export function buildThankYouPromptKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.SKIP_THANK_YOU, callback_data: CALLBACK.SKIP_THANK_YOU }],
    ],
  };
}

/** Inline keyboard attached to the gift-ready notification so the recipient can confirm receipt. */
export function buildConfirmReceivedKeyboard(roomId: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: BUTTONS.CONFIRM_RECEIVED,
          callback_data: `${CALLBACK.CONFIRM_RECEIVED_PREFIX}${roomId}`,
        },
      ],
    ],
  };
}

/** Anonymous thank-you note delivered to the recipient's Secret Santa. */
export function buildThankYouNoteToSanta(params: { room: Room; note: string }): string {
  const { room, note } = params;
  return [
    `💝 <b>Շնորհակալական նամակ քո ստացողից (Խաղ #${escapeHtml(room.code)})․</b>`,
    "",
    `<blockquote>${escapeHtml(note)}</blockquote>`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// /about showcase
// ---------------------------------------------------------------------------

/** Portfolio showcase shown by the /about command. */
export function buildAboutText(): string {
  return [
    "🎅 <b>SecretSantaArmenia — Գաղտնի Սանտա բոտ</b>",
    MESSAGE_DIVIDER,
    "",
    "Տոնական Telegram բոտ, որը կազմակերպում է գաղտնի նվերների փոխանակում ընկերների, ընտանիքի և գործընկերների համար։",
    "",
    "🧠 <b>Constrained Derangement ալգորիթմ</b>",
    "Բոտը կառուցում է բաշխում, որտեղ ոչ ոք նվեր չի ստանում ինքն իրենից, և պահպանվում են բոլոր սահմանափակումները՝ բացառված զույգերը, արգելքները և ալգորիթմի եզակիության ստուգումը։",
    "",
    "📲 <b>QR Հրավեր Cards</b>",
    "Յուրաքանչյուր խաղ ունի գեղեցիկ QR հրավեր, որը կարելի է ցույց տալ կամ ուղարկել ընկերներին՝ միանալու համար։",
    "",
    "💌 <b>Digital Greeting Cards</b>",
    "Սանտաները կարող են ստեղծել անհատականացված թվային շնորհավորական բացիկ՝ ջերմ մաղթանքով իրենց ստացողի համար։",
    "",
    "💬 <b>Anonymous Q&A</b>",
    "Սանտան և ստացողը կարող են անանուն հարցեր ուղարկել միմյանց, իսկ նվերը ստանալուց հետո ստացողը կարող է անանուն շնորհակալական խոսք թողնել Սանտային։",
    "",
    "🤝 <b>Համագործակցություն</b>",
    "Ցանկանո՞ւմ եք նմանատիպ Telegram բոտ կամ ժամանակակից վեբ կայք Ձեր բիզնեսի կամ անձնական նախագծի համար։ Բիզնեսները և անհատները կարող են կապվել մեզ հետ՝ սեղմելով ներքևի «💬 Հարցեր և առաջարկներ» կոճակը։",
  ].join("\n");
}

/** Inline keyboard under the /about showcase. */
export function buildAboutKeyboard(): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.FEEDBACK, callback_data: CALLBACK.START_FEEDBACK }],
    ],
  };
}
