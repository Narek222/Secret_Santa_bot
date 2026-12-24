/**
 * Strict input validators for every free-text conversation state.
 *
 * Validators return a normalized value on success so callers persist the
 * sanitized text rather than the raw user input. All validation errors are
 * user-facing Armenian messages (HTML formatted for Telegram).
 */

import {
  ADMIN_REPLY_MAX_LENGTH,
  ANON_MESSAGE_MAX_LENGTH,
  BUDGET_MAX_LENGTH,
  CARD_MESSAGE_MAX_LENGTH,
  EVENT_DATE_MAX_LENGTH,
  FEEDBACK_MESSAGE_MAX_LENGTH,
  FEEDBACK_MESSAGE_MIN_LENGTH,
  THANK_YOU_NOTE_MAX_LENGTH,
  WISHLIST_MAX_LENGTH,
} from "./constants";

export interface ValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
}

export const BUDGET_VALIDATION_ERROR =
  "⚠️ <b>Սխալ ձևաչափ։</b> Բյուջեն պետք է պարունակի դրական թվեր (օրինակ՝ <code>5000</code> կամ <code>5,000 - 10,000 դրամ</code>)։ Խնդրում ենք նորից մուտքագրել․";

export const EVENT_DATE_VALIDATION_ERROR =
  "⚠️ <b>Անվավեր ամսաթիվ։</b> Խնդրում ենք գրել իրական ամսաթիվ կամ օր (օրինակ՝ <code>Դեկտեմբերի 30, 19:00</code> կամ <code>31.12.2026</code>)․";

export const WISHLIST_VALIDATION_ERROR =
  "⚠️ <b>Խնդրում ենք նկարագրել բառերով։</b> Միայն թվեր կամ նշաններ չեն թույլատրվում։ Գրեք առնվազն 3 տառից բաղկացած տեքստ․";

export const ANON_MESSAGE_VALIDATION_ERROR =
  "⚠️ Հաղորդագրությունը չափազանց կարճ է կամ դատարկ։ Գրեք առնվազն 2 նիշ․";

export const FEEDBACK_VALIDATION_ERROR =
  "⚠️ Հաղորդագրությունը պետք է պարունակի առնվազն 5 և առավելագույնը 1500 նիշ։";

export const ADMIN_REPLY_VALIDATION_ERROR =
  "⚠️ Պատասխանը չի կարող դատարկ լինել և չպետք է գերազանցի 1500 նիշը։";

export const CARD_MESSAGE_VALIDATION_ERROR = `⚠️ Մաղթանքը պետք է պարունակի առնվազն 2 և առավելագույնը ${CARD_MESSAGE_MAX_LENGTH} նիշ։`;

export const THANK_YOU_NOTE_VALIDATION_ERROR = `⚠️ Շնորհակալական խոսքը պետք է պարունակի առնվազն 2 և առավելագույնը ${THANK_YOU_NOTE_MAX_LENGTH} նիշ։`;

const EVENT_DATE_MIN_LENGTH = 3;
const WISHLIST_MIN_LENGTH = 3;
const ANON_MESSAGE_MIN_LENGTH = 2;

// Control characters that are never useful in a single-line value.
const DISALLOWED_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

const BUDGET_NUMBER_RE = /^(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)$/;

const CURRENCY_TOKEN =
  "(?:[$€£¥₽֏₹]|դրամ|դոլար|եվրո|ռուբլի|dram|dollars?|euros?|rubles?|AMD|USD|EUR|GBP|RUB|RUR|руб\\.?|рублей|доллар(?:ов)?|евро)";

const CURRENCY_PREFIX_RE = new RegExp(`^(${CURRENCY_TOKEN})\\s*`, "iu");
const CURRENCY_SUFFIX_RE = new RegExp(`\\s*(${CURRENCY_TOKEN})$`, "iu");
const CURRENCY_SYMBOL_RE = /^[$€£¥₽֏₹]$/;

interface ParsedBudgetPart {
  formatted: string;
  currency?: string;
  position?: "prefix" | "suffix";
}

function formatBudgetNumber(value: number): string {
  if (!Number.isInteger(value)) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  const digits = String(value);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function parseBudgetPart(raw: string): ParsedBudgetPart | null {
  let text = raw.trim();
  if (!text) {
    return null;
  }

  let prefixCurrency: string | undefined;
  let suffixCurrency: string | undefined;

  const prefixMatch = CURRENCY_PREFIX_RE.exec(text);
  if (prefixMatch) {
    prefixCurrency = prefixMatch[1];
    text = text.slice(prefixMatch[0].length).trim();
  }

  const suffixMatch = CURRENCY_SUFFIX_RE.exec(text);
  if (suffixMatch) {
    suffixCurrency = suffixMatch[1];
    text = text.slice(0, text.length - suffixMatch[0].length).trim();
  }

  if (!BUDGET_NUMBER_RE.test(text)) {
    return null;
  }

  const value = Number(text.replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }

  const formatted = formatBudgetNumber(value);
  if (suffixCurrency) {
    return { formatted, currency: suffixCurrency, position: "suffix" };
  }
  if (prefixCurrency) {
    return { formatted, currency: prefixCurrency, position: "prefix" };
  }
  return { formatted };
}

function joinCurrency(
  value: string,
  currency: string,
  position: "prefix" | "suffix",
): string {
  const isSymbol = CURRENCY_SYMBOL_RE.test(currency);
  if (position === "prefix") {
    return isSymbol ? `${currency}${value}` : `${currency} ${value}`;
  }
  return isSymbol ? `${value}${currency}` : `${value} ${currency}`;
}

function formatBudgetRange(left: ParsedBudgetPart, right: ParsedBudgetPart): string {
  const leftCurrency = left.currency;
  const rightCurrency = right.currency;

  if (
    leftCurrency &&
    rightCurrency &&
    leftCurrency.toLowerCase() !== rightCurrency.toLowerCase()
  ) {
    const leftText = joinCurrency(left.formatted, leftCurrency, left.position ?? "suffix");
    const rightText = joinCurrency(right.formatted, rightCurrency, right.position ?? "suffix");
    return `${leftText} - ${rightText}`;
  }

  const currency = rightCurrency ?? leftCurrency;
  if (!currency) {
    return `${left.formatted} - ${right.formatted} դրամ`;
  }

  const position: "prefix" | "suffix" =
    left.position === "prefix" && !right.currency
      ? "prefix"
      : (right.position ?? left.position ?? "suffix");

  if (position === "prefix") {
    const isSymbol = CURRENCY_SYMBOL_RE.test(currency);
    const prefix = isSymbol ? currency : `${currency} `;
    return `${prefix}${left.formatted} - ${right.formatted}`;
  }

  const isSymbol = CURRENCY_SYMBOL_RE.test(currency);
  const suffix = isSymbol ? currency : ` ${currency}`;
  return `${left.formatted} - ${right.formatted}${suffix}`;
}

/**
 * Validates a gift budget: positive number or range, optionally followed or
 * prefixed by a currency symbol or word. Missing currency defaults to AMD.
 */
export function validateBudget(input: string): ValidationResult {
  const trimmed = input.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > BUDGET_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(trimmed)
  ) {
    return { valid: false, error: BUDGET_VALIDATION_ERROR };
  }

  const compact = trimmed.replace(/\s+/g, " ");
  // Require at least one ASCII digit before attempting to parse.
  if (!/\d/.test(compact)) {
    return { valid: false, error: BUDGET_VALIDATION_ERROR };
  }

  const rangeParts = compact.split(/\s*[-–—]\s*/);
  if (rangeParts.length === 1) {
    const part = parseBudgetPart(rangeParts[0] ?? "");
    if (!part) {
      return { valid: false, error: BUDGET_VALIDATION_ERROR };
    }
    const normalized = part.currency
      ? joinCurrency(part.formatted, part.currency, part.position ?? "suffix")
      : `${part.formatted} դրամ`;
    return { valid: true, normalized };
  }

  if (rangeParts.length !== 2) {
    return { valid: false, error: BUDGET_VALIDATION_ERROR };
  }

  const left = parseBudgetPart(rangeParts[0] ?? "");
  const right = parseBudgetPart(rangeParts[1] ?? "");
  if (!left || !right) {
    return { valid: false, error: BUDGET_VALIDATION_ERROR };
  }

  return { valid: true, normalized: formatBudgetRange(left, right) };
}

/** Validates the optional event date text. */
export function validateEventDate(input: string): ValidationResult {
  const normalized = input.trim();
  if (
    normalized.length < EVENT_DATE_MIN_LENGTH ||
    normalized.length > EVENT_DATE_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(normalized) ||
    !/[\p{L}\p{N}]/u.test(normalized)
  ) {
    return { valid: false, error: EVENT_DATE_VALIDATION_ERROR };
  }
  return { valid: true, normalized };
}

/** Validates wishlist and anti-wishlist text; both must describe items in words. */
export function validateWishlistText(input: string, fieldLabel: string): ValidationResult {
  void fieldLabel;
  const normalized = input.trim();
  if (
    normalized.length < WISHLIST_MIN_LENGTH ||
    normalized.length > WISHLIST_MAX_LENGTH
  ) {
    return { valid: false, error: WISHLIST_VALIDATION_ERROR };
  }

  const letterCount = (normalized.match(/\p{L}/gu) ?? []).length;
  if (letterCount < 2) {
    return { valid: false, error: WISHLIST_VALIDATION_ERROR };
  }

  return { valid: true, normalized };
}

/** Validates a user feedback message sent to the bot admin. */
export function validateFeedbackMessage(input: string): ValidationResult {
  const normalized = input.trim();
  if (
    normalized.length < FEEDBACK_MESSAGE_MIN_LENGTH ||
    normalized.length > FEEDBACK_MESSAGE_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(normalized)
  ) {
    return { valid: false, error: FEEDBACK_VALIDATION_ERROR };
  }

  const visibleText = normalized.replace(/[\s\p{Cc}\p{Cf}]/gu, "");
  if (visibleText.length === 0) {
    return { valid: false, error: FEEDBACK_VALIDATION_ERROR };
  }

  return { valid: true, normalized };
}

/** Validates an admin reply sent to a feedback author. */
export function validateAdminReply(input: string): ValidationResult {
  const normalized = input.trim();
  if (
    normalized.length === 0 ||
    normalized.length > ADMIN_REPLY_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(normalized)
  ) {
    return { valid: false, error: ADMIN_REPLY_VALIDATION_ERROR };
  }

  const visibleText = normalized.replace(/[\s\p{Cc}\p{Cf}]/gu, "");
  if (visibleText.length === 0) {
    return { valid: false, error: ADMIN_REPLY_VALIDATION_ERROR };
  }

  return { valid: true, normalized };
}

/** Validates an anonymous message sent between a Santa and a recipient. */
export function validateAnonMessage(input: string): ValidationResult {
  const normalized = input.trim();
  if (
    normalized.length < ANON_MESSAGE_MIN_LENGTH ||
    normalized.length > ANON_MESSAGE_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(normalized)
  ) {
    return { valid: false, error: ANON_MESSAGE_VALIDATION_ERROR };
  }

  // Reject invisible spam (zero-width/format characters and whitespace only).
  const visibleText = normalized.replace(/[\s\p{Cc}\p{Cf}]/gu, "");
  if (visibleText.length === 0) {
    return { valid: false, error: ANON_MESSAGE_VALIDATION_ERROR };
  }

  return { valid: true, normalized };
}

/** Validates the short personalized wish written for a holiday gift card. */
export function validateCardMessage(input: string): ValidationResult {
  const normalized = input.trim();
  if (
    normalized.length < 2 ||
    normalized.length > CARD_MESSAGE_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(normalized)
  ) {
    return { valid: false, error: CARD_MESSAGE_VALIDATION_ERROR };
  }

  const visibleText = normalized.replace(/[\s\p{Cc}\p{Cf}]/gu, "");
  if (visibleText.length === 0) {
    return { valid: false, error: CARD_MESSAGE_VALIDATION_ERROR };
  }

  return { valid: true, normalized };
}

/** Validates the short anonymous thank-you note sent to Santa. */
export function validateThankYouNote(input: string): ValidationResult {
  const normalized = input.trim();
  if (
    normalized.length < 2 ||
    normalized.length > THANK_YOU_NOTE_MAX_LENGTH ||
    DISALLOWED_CONTROL_RE.test(normalized)
  ) {
    return { valid: false, error: THANK_YOU_NOTE_VALIDATION_ERROR };
  }

  const visibleText = normalized.replace(/[\s\p{Cc}\p{Cf}]/gu, "");
  if (visibleText.length === 0) {
    return { valid: false, error: THANK_YOU_NOTE_VALIDATION_ERROR };
  }

  return { valid: true, normalized };
}
