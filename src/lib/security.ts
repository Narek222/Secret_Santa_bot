import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Constant-time string comparison. Both values are hashed first so the
 * comparison time does not depend on the length or contents of the inputs.
 */
export function safeCompare(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Telegram only accepts secret tokens made of A-Z, a-z, 0-9, "_" and "-"
 * (1-256 characters) in setWebhook. The same value is reused for the setup
 * endpoint, so it has to follow the same rule.
 */
export function isTelegramSecretTokenValid(secret: string): boolean {
  return /^[A-Za-z0-9_-]{1,256}$/.test(secret);
}
