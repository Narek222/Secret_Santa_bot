import { logger } from "./logger";

// ---------------------------------------------------------------------------
// Telegram Bot API types (only the subset used by this bot)
// ---------------------------------------------------------------------------

export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramChat {
  id: number;
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  caption?: string;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
  switch_inline_query?: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface KeyboardButton {
  text: string;
}

export interface ReplyKeyboardMarkup {
  keyboard: KeyboardButton[][];
  resize_keyboard?: boolean;
  one_time_keyboard?: boolean;
  is_persistent?: boolean;
  input_field_placeholder?: string;
}

export type OutgoingKeyboard = InlineKeyboardMarkup | ReplyKeyboardMarkup;

export interface BotCommand {
  command: string;
  description: string;
}

// ---------------------------------------------------------------------------
// Low-level API client
// ---------------------------------------------------------------------------

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = 400;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
}

export class TelegramApiError extends Error {
  readonly method: string;
  readonly errorCode: number | undefined;
  readonly description: string;

  constructor(method: string, description: string, errorCode?: number) {
    super(`Telegram API ${method} failed${errorCode ? ` (${errorCode})` : ""}: ${description}`);
    this.name = "TelegramApiError";
    this.method = method;
    this.errorCode = errorCode;
    this.description = description;
  }
}

/**
 * Thin Telegram Bot API client over fetch.
 * Every call throws {@link TelegramApiError} when Telegram answers `ok: false`.
 */
export class TelegramApi {
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;

  constructor(token: string, fetchImpl: typeof fetch = fetch) {
    this.token = token;
    this.fetchImpl = fetchImpl;
  }

  async call<T = unknown>(
    method: string,
    payload: Record<string, unknown> = {},
    timeoutMs: number = DEFAULT_TIMEOUT_MS,
  ): Promise<T> {
    const url = `https://api.telegram.org/bot${this.token}/${method}`;

    let response: Response | undefined;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        response = await this.fetchImpl(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
        });
        break;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        if (attempt < MAX_ATTEMPTS) {
          logger.warn("Telegram API network error, retrying", {
            method,
            attempt,
            maxAttempts: MAX_ATTEMPTS,
            backoffMs: RETRY_BACKOFF_MS,
            reason,
          });
          await sleep(RETRY_BACKOFF_MS);
          continue;
        }
        throw new TelegramApiError(method, `network error: ${reason}`);
      }
    }
    if (!response) {
      throw new TelegramApiError(method, "network error: no response");
    }

    let body: TelegramApiResponse<T>;
    try {
      body = (await response.json()) as TelegramApiResponse<T>;
    } catch {
      throw new TelegramApiError(method, `invalid JSON response (HTTP ${response.status})`, response.status);
    }

    if (!body.ok) {
      throw new TelegramApiError(method, body.description ?? "unknown error", body.error_code);
    }
    return body.result as T;
  }

  setWebhook(params: {
    url: string;
    secretToken?: string;
    allowedUpdates?: string[];
    dropPendingUpdates?: boolean;
  }): Promise<boolean> {
    return this.call<boolean>(
      "setWebhook",
      {
        url: params.url,
        ...(params.secretToken ? { secret_token: params.secretToken } : {}),
        ...(params.allowedUpdates ? { allowed_updates: params.allowedUpdates } : {}),
        ...(params.dropPendingUpdates !== undefined
          ? { drop_pending_updates: params.dropPendingUpdates }
          : {}),
      },
    );
  }

  setMyCommands(commands: BotCommand[]): Promise<boolean> {
    return this.call<boolean>("setMyCommands", { commands });
  }
}

// ---------------------------------------------------------------------------
// Messenger used by the bot logic
// ---------------------------------------------------------------------------

/**
 * Outgoing messaging interface consumed by the bot handlers.
 * Tests provide a fake implementation that records the calls.
 */
export interface Messenger {
  /** Sends an HTML formatted message with an optional inline or reply keyboard. Throws when Telegram rejects the call. */
  sendMessage(chatId: number, text: string, keyboard?: OutgoingKeyboard): Promise<void>;
  /**
   * Edits a message in place, falling back to a new message when the original
   * cannot be edited anymore. "message is not modified" is treated as success.
   */
  editOrSendMessage(
    chatId: number,
    messageId: number,
    text: string,
    keyboard?: InlineKeyboardMarkup,
  ): Promise<void>;
  /** Deletes a message sent by the bot (photo or text). Throws when Telegram rejects the call. */
  deleteMessage(chatId: number, messageId: number): Promise<void>;
  /** Sends a photo with an optional HTML caption and inline keyboard. Throws when Telegram rejects the call. */
  sendPhoto(
    chatId: number,
    photo: string,
    caption?: string,
    keyboard?: InlineKeyboardMarkup,
  ): Promise<void>;
  /** Answers a callback query. Never throws: a failed answer must not break the flow. */
  answerCallbackQuery(
    callbackQueryId: string,
    options?: { text?: string; showAlert?: boolean },
  ): Promise<void>;
}

function isMessageNotModified(error: unknown): boolean {
  return (
    error instanceof TelegramApiError &&
    error.description.toLowerCase().includes("message is not modified")
  );
}

/** Creates the production {@link Messenger} backed by the Telegram Bot API. */
export function createTelegramMessenger(api: TelegramApi): Messenger {
  async function sendMessage(
    chatId: number,
    text: string,
    keyboard?: OutgoingKeyboard,
  ): Promise<void> {
    await api.call("sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(keyboard ? { reply_markup: keyboard } : {}),
    });
  }

  async function sendPhoto(
    chatId: number,
    photo: string,
    caption?: string,
    keyboard?: InlineKeyboardMarkup,
  ): Promise<void> {
    await api.call("sendPhoto", {
      chat_id: chatId,
      photo,
      ...(caption ? { caption, parse_mode: "HTML" } : {}),
      ...(keyboard ? { reply_markup: keyboard } : {}),
    });
  }

  return {
    sendMessage,

    deleteMessage(chatId, messageId) {
      return api.call("deleteMessage", {
        chat_id: chatId,
        message_id: messageId,
      }).then(() => undefined);
    },

    sendPhoto,

    async editOrSendMessage(chatId, messageId, text, keyboard) {
      try {
        await api.call("editMessageText", {
          chat_id: chatId,
          message_id: messageId,
          text,
          parse_mode: "HTML",
          ...(keyboard ? { reply_markup: keyboard } : {}),
        });
      } catch (error) {
        if (isMessageNotModified(error)) {
          return;
        }
        logger.warn("editMessageText failed, sending a new message instead", {
          chatId,
          messageId,
          reason: error instanceof Error ? error.message : String(error),
        });
        await sendMessage(chatId, text, keyboard);
      }
    },

    async answerCallbackQuery(callbackQueryId, options) {
      try {
        await api.call("answerCallbackQuery", {
          callback_query_id: callbackQueryId,
          ...(options?.text ? { text: options.text } : {}),
          ...(options?.showAlert ? { show_alert: true } : {}),
        });
      } catch (error) {
        logger.warn("answerCallbackQuery failed", {
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    },
  };
}
