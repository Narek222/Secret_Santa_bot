/**
 * Shared limits and constants.
 */

/** Length of a room invite code (e.g. "K7M2QX"). */
export const ROOM_CODE_LENGTH = 6;

/** How many times room creation retries when a generated code already exists. */
export const ROOM_CODE_MAX_ATTEMPTS = 10;

/** Maximum length of the budget text a creator can enter. */
export const BUDGET_MAX_LENGTH = 40;

/** Maximum length of a participant's wishlist. */
export const WISHLIST_MAX_LENGTH = 500;

/** Maximum length of a participant's anti-wishlist ("what NOT to gift"). */
export const ANTI_WISHLIST_MAX_LENGTH = 500;

/** Maximum length of the optional free-text event date. */
export const EVENT_DATE_MAX_LENGTH = 50;

/** Maximum length of the user text forwarded in an anonymous message. */
export const ANON_MESSAGE_MAX_LENGTH = 1000;

/** Length of a user feedback message sent to the admin. */
export const FEEDBACK_MESSAGE_MIN_LENGTH = 5;
export const FEEDBACK_MESSAGE_MAX_LENGTH = 1500;

/** Maximum length of an admin reply sent to a user. */
export const ADMIN_REPLY_MAX_LENGTH = 1500;

/** Maximum length of a personalized holiday gift card wish message. */
export const CARD_MESSAGE_MAX_LENGTH = 180;

/** Maximum length of the anonymous thank-you note sent to Santa. */
export const THANK_YOU_NOTE_MAX_LENGTH = 500;

/** Maximum length of the recipient name encoded into a gift card URL. */
export const CARD_RECIPIENT_MAX_LENGTH = 60;

/** Maximum length of the room code encoded into a gift card URL. */
export const CARD_CODE_MAX_LENGTH = 20;

/** Minimum number of participants required to draw pairs. */
export const MIN_PARTICIPANTS_TO_DRAW = 3;

/** Maximum number of participants rendered in the participants list message. */
export const PARTICIPANTS_LIST_LIMIT = 40;

/** How many Telegram messages are sent in parallel during a draw. */
export const MESSAGE_SEND_CONCURRENCY = 5;

/** Callback data prefixes (must stay short: Telegram allows up to 64 bytes). */
export const CALLBACK = {
  CREATE_ROOM: "create_room",
  MY_GAMES: "my_games",
  MY_GAME_PREFIX: "mygame_",
  DRAW_PREFIX: "draw_",
  EDIT_WISHLIST_PREFIX: "edit_wishlist_",
  EDIT_ANTI_WISHLIST_PREFIX: "edit_anti_wishlist_",
  SKIP_EVENT_DATE: "skip_event_date",
  GIFT_READY_PREFIX: "gift_ready_",
  GIFT_RESET_PREFIX: "gift_reset_",
  QUICK_QUESTION_PREFIX: "quick_q_",
  CONFIRM_REVEAL_PREFIX: "confirm_reveal_",
  REVEAL_SANTAS_PREFIX: "reveal_santas_",
  PARTICIPANTS_PREFIX: "participants_",
  BACK_PREFIX: "back_",
  VIEW_ROOM_PREFIX: "view_room_",
  MANAGE_USERS_PREFIX: "manage_users_",
  REMOVE_PARTICIPANT_PREFIX: "kick_",
  EXCLUSIONS_PREFIX: "exclusions_",
  DELETE_EXCLUSION_PREFIX: "del_excl_",
  ADD_EXCLUSION_STEP1_PREFIX: "add_excl_step1_",
  ADD_EXCLUSION_STEP2_PREFIX: "add_excl_step2_",
  SAVE_EXCLUSION_PREFIX: "save_excl_",
  CONFIRM_DELETE_ROOM_PREFIX: "confirm_delete_room_",
  DELETE_ROOM_PREFIX: "delete_room_",
  LEAVE_ROOM_PREFIX: "leave_room_",
  ANON_TO_RECIPIENT_PREFIX: "anon_to_recipient_",
  ANON_TO_SANTA_PREFIX: "anon_to_santa_",
  CANCEL_STATE: "cancel_state",
  CANCEL_ANON: "cancel_anon",
  QR_INVITE_PREFIX: "qr_invite_",
  DELETE_MSG: "delete_msg",
  START_FEEDBACK: "start_feedback",
  REPLY_FEEDBACK_PREFIX: "reply_feedback_",
  NUDGE_UNREADY_PREFIX: "nudge_unready_",
  MAKE_CARD_PREFIX: "make_card_",
  GIFT_IDEAS_PREFIX: "gift_ideas_",
  CONFIRM_RECEIVED_PREFIX: "confirm_received_",
  SKIP_THANK_YOU: "skip_thank_you",
  ADMIN_STATS: "admin_stats",
  ADMIN_OPEN_FEEDBACK: "admin_open_feedback",
} as const;

/** Deep-link payload prefix used in https://t.me/<bot>?start=room_<CODE>. */
export const ROOM_DEEPLINK_PREFIX = "room_";

/** Telegram display limits. */
export const TELEGRAM_MESSAGE_LIMIT = 4096;
