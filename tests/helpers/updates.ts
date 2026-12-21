import type {
  InlineKeyboardButton,
  OutgoingKeyboard,
  TelegramUpdate,
  TelegramUser,
} from "@/lib/telegram";

export interface TestUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
}

let updateCounter = 0;
let messageCounter = 0;
let callbackCounter = 0;

export function toTelegramUser(user: TestUser): TelegramUser {
  return {
    id: user.id,
    is_bot: false,
    first_name: user.first_name,
    ...(user.last_name !== undefined ? { last_name: user.last_name } : {}),
    ...(user.username !== undefined ? { username: user.username } : {}),
  };
}

/** Builds a private text message update (the user's private chat id equals their user id). */
export function privateText(user: TestUser, text: string): TelegramUpdate {
  return {
    update_id: ++updateCounter,
    message: {
      message_id: ++messageCounter,
      from: toTelegramUser(user),
      chat: { id: user.id, type: "private" },
      date: Math.floor(Date.now() / 1000),
      text,
    },
  };
}

/** Builds a private message update without text (sticker, photo, ...). */
export function privateNonText(user: TestUser): TelegramUpdate {
  return {
    update_id: ++updateCounter,
    message: {
      message_id: ++messageCounter,
      from: toTelegramUser(user),
      chat: { id: user.id, type: "private" },
      date: Math.floor(Date.now() / 1000),
    },
  };
}

/** Builds a text message update in a group chat. */
export function groupText(user: TestUser, chatId: number, text: string): TelegramUpdate {
  return {
    update_id: ++updateCounter,
    message: {
      message_id: ++messageCounter,
      from: toTelegramUser(user),
      chat: { id: chatId, type: "group", title: "Ընկերներ" },
      date: Math.floor(Date.now() / 1000),
      text,
    },
  };
}

export interface CallbackOptions {
  messageId?: number;
  chatId?: number;
  chatType?: "private" | "group" | "supergroup";
}

/** Builds an inline keyboard callback update. By default the message lives in the user's private chat. */
export function callbackPress(
  user: TestUser,
  data: string,
  options: CallbackOptions = {},
): TelegramUpdate {
  const messageId = options.messageId ?? 100;
  const chatId = options.chatId ?? user.id;
  const chatType = options.chatType ?? "private";

  return {
    update_id: ++updateCounter,
    callback_query: {
      id: `cbq-${++callbackCounter}`,
      from: toTelegramUser(user),
      data,
      message: {
        message_id: messageId,
        chat: { id: chatId, type: chatType },
        date: Math.floor(Date.now() / 1000),
      },
    },
  };
}

export function callbackIdOf(update: TelegramUpdate): string {
  return update.callback_query?.id ?? "";
}

/** Flattens all callback_data / url values of an inline keyboard. */
export function keyboardActions(keyboard: OutgoingKeyboard | undefined): string[] {
  if (!keyboard || !("inline_keyboard" in keyboard)) {
    return [];
  }
  return keyboard.inline_keyboard.flat().map((button) => {
    const inlineButton: InlineKeyboardButton = button;
    return inlineButton.callback_data ?? inlineButton.url ?? "";
  });
}
