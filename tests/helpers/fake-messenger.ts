import type { OutgoingKeyboard, Messenger } from "@/lib/telegram";

export interface SentMessage {
  chatId: number;
  text: string;
  keyboard?: OutgoingKeyboard;
}

export interface EditedMessage {
  chatId: number;
  messageId: number;
  text: string;
  keyboard?: OutgoingKeyboard;
}

export interface SentPhoto {
  chatId: number;
  photo: string;
  caption?: string;
  keyboard?: OutgoingKeyboard;
}

export interface DeletedMessage {
  chatId: number;
  messageId: number;
}

export interface CallbackAnswer {
  callbackQueryId: string;
  text?: string;
  showAlert?: boolean;
}

/** Records every outgoing Telegram call and can simulate delivery failures. */
export class FakeMessenger implements Messenger {
  readonly sent: SentMessage[] = [];
  readonly photos: SentPhoto[] = [];
  readonly deleted: DeletedMessage[] = [];
  readonly edited: EditedMessage[] = [];
  readonly answers: CallbackAnswer[] = [];

  /** Private chats that reject messages (simulates a user who blocked the bot). */
  readonly failingChatIds = new Set<number>();

  async sendMessage(chatId: number, text: string, keyboard?: OutgoingKeyboard): Promise<void> {
    if (this.failingChatIds.has(chatId)) {
      throw new Error(`sendMessage failed for chat ${chatId}`);
    }
    this.sent.push({ chatId, text, ...(keyboard ? { keyboard } : {}) });
  }

  async sendPhoto(
    chatId: number,
    photo: string,
    caption?: string,
    keyboard?: OutgoingKeyboard,
  ): Promise<void> {
    if (this.failingChatIds.has(chatId)) {
      throw new Error(`sendPhoto failed for chat ${chatId}`);
    }
    this.photos.push({
      chatId,
      photo,
      ...(caption ? { caption } : {}),
      ...(keyboard ? { keyboard } : {}),
    });
  }

  async deleteMessage(chatId: number, messageId: number): Promise<void> {
    this.deleted.push({ chatId, messageId });
  }

  async editOrSendMessage(
    chatId: number,
    messageId: number,
    text: string,
    keyboard?: OutgoingKeyboard,
  ): Promise<void> {
    this.edited.push({ chatId, messageId, text, ...(keyboard ? { keyboard } : {}) });
  }

  async answerCallbackQuery(
    callbackQueryId: string,
    options?: { text?: string; showAlert?: boolean },
  ): Promise<void> {
    this.answers.push({
      callbackQueryId,
      ...(options?.text ? { text: options.text } : {}),
      ...(options?.showAlert ? { showAlert: true } : {}),
    });
  }

  messagesTo(chatId: number): SentMessage[] {
    return this.sent.filter((message) => message.chatId === chatId);
  }

  lastMessageTo(chatId: number): SentMessage | undefined {
    const messages = this.messagesTo(chatId);
    return messages[messages.length - 1];
  }

  lastEdited(): EditedMessage | undefined {
    return this.edited[this.edited.length - 1];
  }

  lastAnswer(): CallbackAnswer | undefined {
    return this.answers[this.answers.length - 1];
  }

  /** Resets recorded calls (keeps failure configuration). */
  clear(): void {
    this.sent.length = 0;
    this.photos.length = 0;
    this.deleted.length = 0;
    this.edited.length = 0;
    this.answers.length = 0;
  }
}
