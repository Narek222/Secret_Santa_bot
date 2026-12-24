/**
 * Pure parsing helpers for Telegram commands, deep-link payloads and
 * callback data, plus a small concurrency helper.
 */

import { CALLBACK, ROOM_DEEPLINK_PREFIX } from "./constants";
import { normalizeRoomCode } from "./codes";
import type { QuickQuestionTopic } from "./types";

export interface ParsedCommand {
  /** Command name without the slash, lowercased (e.g. "start"). */
  command: string;
  /** Bot username mentioned after the command (e.g. "start@MyBot" -> "mybot"), lowercased. */
  mention: string | null;
  /** Everything after the command, trimmed. */
  args: string;
}

/**
 * Parses "/command@Bot args" style texts.
 * Returns null when the text is not a command.
 */
export function parseCommand(text: string): ParsedCommand | null {
  const match = /^\/([A-Za-z0-9_]+)(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  return {
    command: (match[1] ?? "").toLowerCase(),
    mention: match[2]?.toLowerCase() ?? null,
    args: (match[3] ?? "").trim(),
  };
}

export type StartPayload =
  | { kind: "none" }
  | { kind: "room"; code: string }
  | { kind: "unknown"; raw: string };

/**
 * Interprets the deep-link payload of /start.
 * "room_<CODE>" (case-insensitive prefix) is a join request; an empty payload
 * opens the regular welcome screen; anything else is treated as unknown.
 */
export function parseStartPayload(args: string): StartPayload {
  const payload = args.trim();
  if (!payload) {
    return { kind: "none" };
  }
  if (payload.toLowerCase().startsWith(ROOM_DEEPLINK_PREFIX)) {
    const rawCode = payload.slice(ROOM_DEEPLINK_PREFIX.length);
    return { kind: "room", code: normalizeRoomCode(rawCode) };
  }
  return { kind: "unknown", raw: payload };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export type CallbackAction =
  | { type: "create_room" }
  | { type: "my_games" }
  | { type: "my_game"; roomId: string }
  | { type: "draw"; roomId: string }
  | { type: "edit_wishlist"; roomId: string }
  | { type: "edit_anti_wishlist"; roomId: string }
  | { type: "skip_event_date" }
  | { type: "gift_ready"; roomId: string }
  | { type: "gift_reset"; roomId: string }
  | { type: "quick_question"; roomId: string; topic: QuickQuestionTopic }
  | { type: "confirm_reveal"; roomId: string }
  | { type: "reveal_santas"; roomId: string }
  | { type: "participants"; roomId: string }
  | { type: "back"; roomId: string }
  | { type: "view_room"; roomId: string }
  | { type: "manage_users"; roomId: string }
  | { type: "remove_participant"; roomId: string; telegramId: number }
  | { type: "exclusions"; roomId: string }
  | { type: "delete_exclusion"; exclusionId: string }
  | { type: "add_exclusion_step1"; roomId: string }
  | { type: "add_exclusion_step2"; roomId: string; userAId: number }
  | { type: "save_exclusion"; roomId: string; userAId: number; userBId: number }
  | { type: "confirm_delete_room"; roomId: string }
  | { type: "delete_room"; roomId: string }
  | { type: "leave_room"; roomId: string }
  | { type: "anon_to_recipient"; roomId: string }
  | { type: "anon_to_santa"; roomId: string; santaTelegramId: number }
  | { type: "cancel_state" }
  | { type: "cancel_anon" }
  | { type: "qr_invite"; roomId: string }
  | { type: "delete_msg" }
  | { type: "start_feedback" }
  | { type: "reply_feedback"; feedbackId: string }
  | { type: "nudge_unready"; roomId: string }
  | { type: "make_card"; roomId: string }
  | { type: "gift_ideas"; roomId: string }
  | { type: "confirm_received"; roomId: string }
  | { type: "skip_thank_you" }
  | { type: "admin_stats" }
  | { type: "admin_open_feedback" }
  | { type: "unknown" };

type RoomCallbackType =
  | "draw"
  | "edit_wishlist"
  | "edit_anti_wishlist"
  | "gift_ready"
  | "gift_reset"
  | "confirm_reveal"
  | "reveal_santas"
  | "participants"
  | "back"
  | "view_room"
  | "my_game"
  | "manage_users"
  | "exclusions"
  | "add_exclusion_step1"
  | "confirm_delete_room"
  | "delete_room"
  | "leave_room"
  | "anon_to_recipient"
  | "qr_invite"
  | "nudge_unready"
  | "make_card"
  | "gift_ideas"
  | "confirm_received";

function roomCallbackAction<T extends RoomCallbackType>(
  type: T,
  roomId: string,
): Extract<CallbackAction, { type: T }> | { type: "unknown" } {
  if (!isUuid(roomId)) {
    return { type: "unknown" };
  }
  return { type, roomId } as Extract<CallbackAction, { type: T }>;
}

/** Parses "<uuid>_<telegramId>" callback suffixes. */
function parseRoomAndUserSuffix(suffix: string): { roomId: string; telegramId: number } | null {
  const separator = suffix.lastIndexOf("_");
  if (separator <= 0) {
    return null;
  }
  const roomId = suffix.slice(0, separator);
  const rawUserId = suffix.slice(separator + 1);
  if (!isUuid(roomId) || !/^\d+$/.test(rawUserId)) {
    return null;
  }
  const telegramId = Number(rawUserId);
  if (!Number.isSafeInteger(telegramId)) {
    return null;
  }
  return { roomId, telegramId };
}

/** Parses inline keyboard callback data. Unknown or malformed data is reported as "unknown". */
export function parseCallbackData(data: string): CallbackAction {
  if (data === CALLBACK.CREATE_ROOM) {
    return { type: "create_room" };
  }
  if (data === CALLBACK.MY_GAMES) {
    return { type: "my_games" };
  }
  if (data === CALLBACK.CANCEL_STATE) {
    return { type: "cancel_state" };
  }
  if (data === CALLBACK.SKIP_EVENT_DATE) {
    return { type: "skip_event_date" };
  }
  if (data === CALLBACK.CANCEL_ANON) {
    return { type: "cancel_anon" };
  }
  if (data === CALLBACK.DELETE_MSG) {
    return { type: "delete_msg" };
  }
  if (data === CALLBACK.START_FEEDBACK) {
    return { type: "start_feedback" };
  }
  if (data === CALLBACK.SKIP_THANK_YOU) {
    return { type: "skip_thank_you" };
  }
  if (data === CALLBACK.ADMIN_STATS) {
    return { type: "admin_stats" };
  }
  if (data === CALLBACK.ADMIN_OPEN_FEEDBACK) {
    return { type: "admin_open_feedback" };
  }
  if (data.startsWith(CALLBACK.REPLY_FEEDBACK_PREFIX)) {
    const feedbackId = data.slice(CALLBACK.REPLY_FEEDBACK_PREFIX.length);
    return isUuid(feedbackId)
      ? { type: "reply_feedback", feedbackId }
      : { type: "unknown" };
  }
  if (data.startsWith(CALLBACK.QR_INVITE_PREFIX)) {
    return roomCallbackAction("qr_invite", data.slice(CALLBACK.QR_INVITE_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.NUDGE_UNREADY_PREFIX)) {
    return roomCallbackAction(
      "nudge_unready",
      data.slice(CALLBACK.NUDGE_UNREADY_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.MAKE_CARD_PREFIX)) {
    return roomCallbackAction("make_card", data.slice(CALLBACK.MAKE_CARD_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.GIFT_IDEAS_PREFIX)) {
    return roomCallbackAction("gift_ideas", data.slice(CALLBACK.GIFT_IDEAS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.CONFIRM_RECEIVED_PREFIX)) {
    return roomCallbackAction(
      "confirm_received",
      data.slice(CALLBACK.CONFIRM_RECEIVED_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.MY_GAME_PREFIX)) {
    return roomCallbackAction("my_game", data.slice(CALLBACK.MY_GAME_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.DRAW_PREFIX)) {
    return roomCallbackAction("draw", data.slice(CALLBACK.DRAW_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.EDIT_WISHLIST_PREFIX)) {
    return roomCallbackAction("edit_wishlist", data.slice(CALLBACK.EDIT_WISHLIST_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.EDIT_ANTI_WISHLIST_PREFIX)) {
    return roomCallbackAction(
      "edit_anti_wishlist",
      data.slice(CALLBACK.EDIT_ANTI_WISHLIST_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.GIFT_READY_PREFIX)) {
    return roomCallbackAction("gift_ready", data.slice(CALLBACK.GIFT_READY_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.GIFT_RESET_PREFIX)) {
    return roomCallbackAction("gift_reset", data.slice(CALLBACK.GIFT_RESET_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.CONFIRM_REVEAL_PREFIX)) {
    return roomCallbackAction(
      "confirm_reveal",
      data.slice(CALLBACK.CONFIRM_REVEAL_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.REVEAL_SANTAS_PREFIX)) {
    return roomCallbackAction("reveal_santas", data.slice(CALLBACK.REVEAL_SANTAS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.QUICK_QUESTION_PREFIX)) {
    const suffix = data.slice(CALLBACK.QUICK_QUESTION_PREFIX.length);
    const separator = suffix.lastIndexOf("_");
    if (separator <= 0) {
      return { type: "unknown" };
    }
    const roomId = suffix.slice(0, separator);
    const topic = suffix.slice(separator + 1);
    if (
      !isUuid(roomId) ||
      (topic !== "color" && topic !== "sweets" && topic !== "size" && topic !== "hobby")
    ) {
      return { type: "unknown" };
    }
    return { type: "quick_question", roomId, topic };
  }
  if (data.startsWith(CALLBACK.PARTICIPANTS_PREFIX)) {
    return roomCallbackAction("participants", data.slice(CALLBACK.PARTICIPANTS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.BACK_PREFIX)) {
    return roomCallbackAction("back", data.slice(CALLBACK.BACK_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.VIEW_ROOM_PREFIX)) {
    return roomCallbackAction("view_room", data.slice(CALLBACK.VIEW_ROOM_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.MANAGE_USERS_PREFIX)) {
    return roomCallbackAction("manage_users", data.slice(CALLBACK.MANAGE_USERS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.EXCLUSIONS_PREFIX)) {
    return roomCallbackAction("exclusions", data.slice(CALLBACK.EXCLUSIONS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.DELETE_EXCLUSION_PREFIX)) {
    const exclusionId = data.slice(CALLBACK.DELETE_EXCLUSION_PREFIX.length);
    return isUuid(exclusionId)
      ? { type: "delete_exclusion", exclusionId }
      : { type: "unknown" };
  }
  if (data.startsWith(CALLBACK.ADD_EXCLUSION_STEP1_PREFIX)) {
    return roomCallbackAction(
      "add_exclusion_step1",
      data.slice(CALLBACK.ADD_EXCLUSION_STEP1_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.ADD_EXCLUSION_STEP2_PREFIX)) {
    const parsed = parseRoomAndUserSuffix(
      data.slice(CALLBACK.ADD_EXCLUSION_STEP2_PREFIX.length),
    );
    return parsed
      ? { type: "add_exclusion_step2", roomId: parsed.roomId, userAId: parsed.telegramId }
      : { type: "unknown" };
  }
  if (data.startsWith(CALLBACK.SAVE_EXCLUSION_PREFIX)) {
    const suffix = data.slice(CALLBACK.SAVE_EXCLUSION_PREFIX.length);
    const lastSeparator = suffix.lastIndexOf("_");
    if (lastSeparator <= 0) {
      return { type: "unknown" };
    }
    const beforeLast = suffix.slice(0, lastSeparator);
    const rawUserB = suffix.slice(lastSeparator + 1);
    const secondSeparator = beforeLast.lastIndexOf("_");
    if (secondSeparator <= 0) {
      return { type: "unknown" };
    }
    const roomId = beforeLast.slice(0, secondSeparator);
    const rawUserA = beforeLast.slice(secondSeparator + 1);
    if (!isUuid(roomId) || !/^\d+$/.test(rawUserA) || !/^\d+$/.test(rawUserB)) {
      return { type: "unknown" };
    }
    const userAId = Number(rawUserA);
    const userBId = Number(rawUserB);
    if (!Number.isSafeInteger(userAId) || !Number.isSafeInteger(userBId)) {
      return { type: "unknown" };
    }
    return { type: "save_exclusion", roomId, userAId, userBId };
  }
  if (data.startsWith(CALLBACK.REMOVE_PARTICIPANT_PREFIX)) {
    const parsed = parseRoomAndUserSuffix(data.slice(CALLBACK.REMOVE_PARTICIPANT_PREFIX.length));
    return parsed
      ? { type: "remove_participant", roomId: parsed.roomId, telegramId: parsed.telegramId }
      : { type: "unknown" };
  }
  if (data.startsWith("rmuser_")) {
    // Legacy prefix kept for buttons sent before the switch to "kick_".
    const parsed = parseRoomAndUserSuffix(data.slice("rmuser_".length));
    return parsed
      ? { type: "remove_participant", roomId: parsed.roomId, telegramId: parsed.telegramId }
      : { type: "unknown" };
  }
  if (data.startsWith(CALLBACK.CONFIRM_DELETE_ROOM_PREFIX)) {
    return roomCallbackAction(
      "confirm_delete_room",
      data.slice(CALLBACK.CONFIRM_DELETE_ROOM_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.DELETE_ROOM_PREFIX)) {
    return roomCallbackAction("delete_room", data.slice(CALLBACK.DELETE_ROOM_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.LEAVE_ROOM_PREFIX)) {
    return roomCallbackAction("leave_room", data.slice(CALLBACK.LEAVE_ROOM_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.ANON_TO_RECIPIENT_PREFIX)) {
    return roomCallbackAction(
      "anon_to_recipient",
      data.slice(CALLBACK.ANON_TO_RECIPIENT_PREFIX.length),
    );
  }
  if (data.startsWith(CALLBACK.ANON_TO_SANTA_PREFIX)) {
    const parsed = parseRoomAndUserSuffix(data.slice(CALLBACK.ANON_TO_SANTA_PREFIX.length));
    return parsed
      ? { type: "anon_to_santa", roomId: parsed.roomId, santaTelegramId: parsed.telegramId }
      : { type: "unknown" };
  }
  return { type: "unknown" };
}

/**
 * Runs `worker` over `items` with at most `limit` concurrent executions and
 * resolves with the results in the original order.
 */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  const workerCount = Math.max(1, Math.min(limit, items.length));
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await worker(items[currentIndex] as T, currentIndex);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}
