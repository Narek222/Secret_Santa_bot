/**
 * Escapes text for Telegram's HTML parse mode.
 * Telegram only requires &, < and > to be escaped in text nodes.
 */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Collapses all whitespace runs (including newlines) into single spaces. */
export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Strips a leading "@" and surrounding whitespace from a Telegram username. */
export function normalizeUsername(username: string | null | undefined): string | null {
  if (!username) {
    return null;
  }
  const cleaned = username.trim().replace(/^@+/, "");
  return cleaned.length > 0 ? cleaned : null;
}

/** Builds "First Last" from a Telegram user, falling back to the username. */
export function buildFullName(user: {
  first_name: string;
  last_name?: string;
  username?: string;
}): string {
  const fullName = [user.first_name, user.last_name]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .map((part) => part.trim())
    .join(" ");

  if (fullName.length > 0) {
    return fullName;
  }
  return normalizeUsername(user.username) ?? "Անանուն";
}

/** Truncates a string to `maxLength` characters, appending an ellipsis when cut. */
export function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}
