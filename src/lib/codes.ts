import { randomInt } from "node:crypto";

import { ROOM_CODE_LENGTH } from "./constants";

/**
 * Alphabet for invite codes: uppercase letters and digits without visually
 * ambiguous characters (0/O, 1/I/L). That leaves 24 letters + 8 digits = 32
 * symbols, i.e. 32^6 = 1,073,741,824 possible six-character codes.
 */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Generates a random room invite code using cryptographically secure randomness. */
export function generateRoomCode(length: number = ROOM_CODE_LENGTH): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/** Normalizes user supplied codes (trim + uppercase). */
export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase();
}

/** Checks the code format stored in the database: 6 uppercase alphanumeric characters. */
export function isValidRoomCode(code: string): boolean {
  return new RegExp(`^[A-Z0-9]{${ROOM_CODE_LENGTH}}$`).test(code);
}

/** Builds the Telegram deep link that lets a friend join a room. */
export function buildInviteLink(botUsername: string, code: string): string {
  const username = botUsername.replace(/^@+/, "");
  return `https://t.me/${username}?start=room_${code}`;
}
