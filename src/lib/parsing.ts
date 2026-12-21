/**
 * Pure parsing helpers for Telegram commands, deep-link payloads and
 * callback data, plus a small concurrency helper.
 */

import { CALLBACK, ROOM_DEEPLINK_PREFIX } from "./constants";
import { normalizeRoomCode } from "./codes";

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
  | { type: "participants"; roomId: string }
  | { type: "back"; roomId: string }
  | { type: "manage_users"; roomId: string }
  | { type: "remove_participant"; roomId: string; telegramId: number }
  | { type: "anon_to_recipient"; roomId: string }
  | { type: "anon_to_santa"; roomId: string; santaTelegramId: number }
  | { type: "cancel_anon" }
  | { type: "unknown" };

type RoomCallbackType =
  | "draw"
  | "edit_wishlist"
  | "participants"
  | "back"
  | "my_game"
  | "manage_users"
  | "anon_to_recipient";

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
  if (data === CALLBACK.CANCEL_ANON) {
    return { type: "cancel_anon" };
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
  if (data.startsWith(CALLBACK.PARTICIPANTS_PREFIX)) {
    return roomCallbackAction("participants", data.slice(CALLBACK.PARTICIPANTS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.BACK_PREFIX)) {
    return roomCallbackAction("back", data.slice(CALLBACK.BACK_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.MANAGE_USERS_PREFIX)) {
    return roomCallbackAction("manage_users", data.slice(CALLBACK.MANAGE_USERS_PREFIX.length));
  }
  if (data.startsWith(CALLBACK.REMOVE_PARTICIPANT_PREFIX)) {
    const parsed = parseRoomAndUserSuffix(data.slice(CALLBACK.REMOVE_PARTICIPANT_PREFIX.length));
    return parsed
      ? { type: "remove_participant", roomId: parsed.roomId, telegramId: parsed.telegramId }
      : { type: "unknown" };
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
