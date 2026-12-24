/**
 * Secret Santa bot logic.
 *
 * All conversation flows live here. The class depends only on the BotStore and
 * Messenger interfaces, which keeps the logic independent from Supabase and
 * the Telegram HTTP API and makes it fully testable.
 */

import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "./codes";
import {
  MESSAGE_SEND_CONCURRENCY,
  MIN_PARTICIPANTS_TO_DRAW,
  ROOM_CODE_MAX_ATTEMPTS,
  ROOM_DEEPLINK_PREFIX,
} from "./constants";
import {
  buildConstrainedAssignments,
  isValidDerangement,
  NoValidAssignmentsError,
} from "./derangement";
import { buildFullName, normalizeUsername } from "./format";
import { generateGiftIdeas } from "./gift-advisor";
import { logger } from "./logger";
import {
  ALERTS,
  ANON_CONTEXT_LOST_TEXT,
  ANON_DELIVERY_FAILED_TEXT,
  ANON_SENT_TO_RECIPIENT_TEXT,
  ANON_SENT_TO_SANTA_TEXT,
  ANON_TO_RECIPIENT_PROMPT,
  ANON_TO_SANTA_PROMPT,
  ADMIN_FORBIDDEN_TEXT,
  BUTTONS,
  buildAddExclusionStep1Keyboard,
  buildAddExclusionStep1Prompt,
  buildAddExclusionStep2Keyboard,
  buildAddExclusionStep2Prompt,
  buildAboutKeyboard,
  buildAboutText,
  buildAdminDashboardKeyboard,
  buildAdminDashboardText,
  buildAdminOpenFeedbackKeyboard,
  buildAdminOpenFeedbackText,
  buildAdminReplyPrompt,
  buildAdminReplyToUserText,
  buildAfterDeleteKeyboard,
  buildAnonToRecipientKeyboard,
  buildAssignmentMessage,
  buildCancelStateKeyboard,
  buildConfirmDeleteRoomKeyboard,
  buildConfirmDeleteRoomText,
  buildConfirmReceivedKeyboard,
  buildCreateRoomKeyboard,
  buildCreateRoomPrompt,
  buildDrawPartialMessage,
  buildDrawSuccessMessage,
  buildEditAntiWishlistPrompt,
  buildEditWishlistPrompt,
  buildEventDateKeyboard,
  buildEventDatePrompt,
  buildExclusionsDashboard,
  buildFallbackText,
  buildFeedbackAdminKeyboard,
  buildFeedbackAdminNotification,
  buildFeedbackWriteAgainKeyboard,
  buildGameAlreadyStartedText,
  buildGiftIdeasKeyboard,
  buildGiftIdeasText,
  buildGiftReadyNotification,
  buildHowToPlayKeyboard,
  buildHowToPlayText,
  buildJoinGameKeyboard,
  buildJoinRoomPrompt,
  buildKickedNotificationText,
  buildLeftRoomText,
  buildMainMenuKeyboard,
  buildMakeCardPrompt,
  buildManageUsersPrompt,
  buildMatchedRoomDashboard,
  buildMatchedRoomUnavailableText,
  buildMyGamesList,
  buildOpenBotKeyboard,
  buildParticipantsList,
  buildQrInviteCaption,
  buildQrInviteKeyboard,
  buildQuickQuestionText,
  buildRecipientToSantaMessage,
  buildRecipientUpdateNotification,
  buildReplyToSantaKeyboard,
  buildResumeBudgetPrompt,
  buildRevealConfirmationKeyboard,
  buildRevealConfirmationText,
  buildRevealedRoomDashboard,
  buildRevealSummaryText,
  buildRoomCard,
  buildRoomDeletedNotificationText,
  buildRoomNotFoundText,
  buildSantaToRecipientMessage,
  buildThankYouNoteToSanta,
  buildThankYouPromptKeyboard,
  buildUnreadyReminderText,
  buildWaitingRoomDashboard,
  buildWelcomeCaption,
  buildWelcomeKeyboard,
  buildWishlistPromptAfterBudget,
  WELCOME_MENU_HINT,
  buildWriteAgainKeyboard,
  CANCEL_ADMIN_REPLY_TEXT,
  CANCEL_ANON_TEXT,
  CANCEL_ANTI_WISHLIST_TEXT,
  CANCEL_BUDGET_TEXT,
  CANCEL_CARD_TEXT,
  CANCEL_EVENT_DATE_TEXT,
  CANCEL_THANK_YOU_TEXT,
  CANCEL_FEEDBACK_TEXT,
  CANCEL_NOTHING_TEXT,
  CANCEL_WISHLIST_TEXT,
  CARD_CONTEXT_LOST_TEXT,
  CARD_DELIVERY_FAILED_TEXT,
  DRAW_FAILED_ROLLBACK_TEXT,
  FEEDBACK_CONTEXT_LOST_TEXT,
  FEEDBACK_PROMPT_TEXT,
  FEEDBACK_REPLY_FAILED_TEXT,
  FEEDBACK_REPLY_SENT_TEXT,
  FEEDBACK_SENT_TEXT,
  GAME_NOT_READY_TEXT,
  GENERIC_ERROR_TEXT,
  GROUP_JOIN_HINT_TEXT,
  GROUP_START_HINT_TEXT,
  NON_TEXT_MESSAGE_TEXT,
  NON_TEXT_STATE_MESSAGE_TEXT,
  QR_INVITE_FAILED_TEXT,
  QUICK_QUESTION_SENT_TEXT,
  ROOM_CONTEXT_LOST_TEXT,
  ROOM_DELETED_SUCCESS_TEXT,
  THANK_YOU_CONTEXT_LOST_TEXT,
  THANK_YOU_DELIVERY_FAILED_TEXT,
  THANK_YOU_PROMPT_TEXT,
  THANK_YOU_SENT_TEXT,
  THANK_YOU_SKIPPED_TEXT,
  UNKNOWN_COMMAND_TEXT,
  WISHLIST_GAME_STARTED_TEXT,
  WISHLIST_NOT_PARTICIPANT_TEXT,
  WISHLIST_ROOM_MISSING_TEXT,
  type RoomCardMode,
} from "./messages";
import {
  parseCallbackData,
  parseCommand,
  parseStartPayload,
  runWithConcurrency,
} from "./parsing";
import { DuplicateRoomCodeError, type BotStore } from "./store";
import {
  ADMIN_REPLY_VALIDATION_ERROR,
  ANON_MESSAGE_VALIDATION_ERROR,
  BUDGET_VALIDATION_ERROR,
  CARD_MESSAGE_VALIDATION_ERROR,
  EVENT_DATE_VALIDATION_ERROR,
  FEEDBACK_VALIDATION_ERROR,
  THANK_YOU_NOTE_VALIDATION_ERROR,
  WISHLIST_VALIDATION_ERROR,
  validateAdminReply,
  validateAnonMessage,
  validateBudget,
  validateCardMessage,
  validateEventDate,
  validateFeedbackMessage,
  validateThankYouNote,
  validateWishlistText,
} from "./validators";
import type {
  InlineKeyboardMarkup,
  Messenger,
  OutgoingKeyboard,
  TelegramCallbackQuery,
  TelegramMessage,
  TelegramUpdate,
  TelegramUser,
} from "./telegram";
import type {
  GiftStatus,
  Participant,
  QuickQuestionTopic,
  Room,
  RoomExclusion,
  UserState,
} from "./types";

export interface BotDependencies {
  store: BotStore;
  messenger: Messenger;
  /** Bot username without "@". Used to build invite links. */
  botUsername: string;
  /** Optional public origin used to build QR image URLs (e.g. https://app.example.com). */
  publicBaseUrl?: string;
}

interface PlannedAssignment {
  giver: Participant;
  receiver: Participant;
}

function exclusionPairKey(first: number, second: number): string {
  return first <= second ? `${first}:${second}` : `${second}:${first}`;
}

function hasText(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Reads the numeric Telegram ID of the bot admin from the environment, if configured. */
function resolveAdminTelegramId(): number | null {
  const raw = process.env.ADMIN_TELEGRAM_ID?.trim();
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const adminId = Number(raw);
  return Number.isSafeInteger(adminId) && adminId > 0 ? adminId : null;
}

export class SecretSantaBot {
  private readonly store: BotStore;
  private readonly messenger: Messenger;
  private readonly botUsername: string;
  private readonly publicBaseUrl: string | null;

  constructor(deps: BotDependencies) {
    this.store = deps.store;
    this.messenger = deps.messenger;
    this.botUsername = deps.botUsername.replace(/^@+/, "");
    this.publicBaseUrl = deps.publicBaseUrl?.trim().replace(/\/+$/, "") || null;
  }

  // -------------------------------------------------------------------------
  // Entry point
  // -------------------------------------------------------------------------

  /**
   * Processes a single Telegram update.
   * Never throws: errors are logged and reported to the user when possible so
   * the webhook can always answer Telegram with HTTP 200.
   */
  async handleUpdate(update: TelegramUpdate): Promise<void> {
    try {
      if (update.callback_query) {
        await this.handleCallbackQuery(update.callback_query);
        return;
      }
      if (update.message) {
        await this.handleMessage(update.message);
      }
    } catch (error) {
      logger.error("Failed to process Telegram update", error, { updateId: update.update_id });
      await this.notifyUnexpectedError(update);
    }
  }

  // -------------------------------------------------------------------------
  // Messages (private chats + group hints)
  // -------------------------------------------------------------------------

  private async handleMessage(message: TelegramMessage): Promise<void> {
    const from = message.from;
    if (!from || from.is_bot) {
      return;
    }

    const chat = message.chat;
    const chatId = chat.id;
    const text = message.text;

    // Groups: only react to /start, and only to point users to the private chat.
    // Everything else is ignored so private data never leaks into group chats.
    if (chat.type !== "private") {
      if (!text) {
        return;
      }
      const groupCommand = parseCommand(text);
      if (groupCommand?.command === "start" && this.isAddressedToMe(groupCommand.mention)) {
        await this.handleGroupStart(chatId, groupCommand.args);
      }
      return;
    }

    if (!text) {
      const state = await this.store.getUserState(from.id);
      await this.messenger.sendMessage(
        chatId,
        state?.state ? NON_TEXT_STATE_MESSAGE_TEXT : NON_TEXT_MESSAGE_TEXT,
      );
      return;
    }

    const command = parseCommand(text);
    if (command) {
      if (!this.isAddressedToMe(command.mention)) {
        return; // Command addressed to another bot.
      }
      switch (command.command) {
        case "start":
          await this.handleStart(from, chatId, command.args);
          return;
        case "mygames":
          await this.handleMyGames(from, chatId);
          return;
        case "about":
          await this.messenger.sendMessage(chatId, buildAboutText(), buildAboutKeyboard());
          return;
        case "admin":
          await this.handleAdminCommand(from, chatId);
          return;
        case "help":
          await this.messenger.sendMessage(chatId, buildHowToPlayText(), buildHowToPlayKeyboard());
          return;
        case "feedback":
          await this.handleStartFeedback(from, chatId);
          return;
        case "cancel":
          await this.handleCancel(from, chatId);
          return;
        default:
          await this.messenger.sendMessage(chatId, UNKNOWN_COMMAND_TEXT);
          return;
      }
    }

    await this.handlePlainText(from, chatId, text);
  }

  private isAddressedToMe(mention: string | null): boolean {
    return !mention || mention.toLowerCase() === this.botUsername.toLowerCase();
  }

  private async handleGroupStart(chatId: number, args: string): Promise<void> {
    const rawPayload = args.trim();
    const isRoomPayload = /^room_[A-Za-z0-9_-]+$/.test(rawPayload);

    if (isRoomPayload) {
      const code = normalizeRoomCode(rawPayload.slice(ROOM_DEEPLINK_PREFIX.length));
      await this.messenger.sendMessage(
        chatId,
        GROUP_JOIN_HINT_TEXT,
        buildJoinGameKeyboard(this.botUsername, code),
      );
      return;
    }

    await this.messenger.sendMessage(
      chatId,
      GROUP_START_HINT_TEXT,
      buildOpenBotKeyboard(this.botUsername),
    );
  }

  // -------------------------------------------------------------------------
  // /start and deep-link join
  // -------------------------------------------------------------------------

  private async handleStart(user: TelegramUser, chatId: number, args: string): Promise<void> {
    const payload = parseStartPayload(args);

    if (payload.kind === "room") {
      await this.handleJoinByCode(user, chatId, payload.code);
      return;
    }

    // Plain /start and unknown payloads both show the welcome screen.
    await this.sendWelcomeScreen(chatId);
  }

  /**
   * Sends the dynamic welcome banner with inline quick-start buttons, then
   * installs the persistent bottom menu. Falls back to a text card when the
   * photo cannot be delivered.
   */
  private async sendWelcomeScreen(chatId: number): Promise<void> {
    const caption = buildWelcomeCaption();
    const inlineKeyboard = buildWelcomeKeyboard();
    const mainMenu = buildMainMenuKeyboard();

    try {
      await this.messenger.sendPhoto(
        chatId,
        `${this.resolveQrBaseUrl()}/api/welcome`,
        caption,
        inlineKeyboard,
      );
      await this.safelySendMessage(chatId, WELCOME_MENU_HINT, mainMenu);
      return;
    } catch (error) {
      logger.warn("Failed to send the welcome banner photo, falling back to text", {
        chatId,
        reason: errorMessage(error),
      });
    }

    await this.safelySendMessage(chatId, caption, inlineKeyboard);
    await this.safelySendMessage(chatId, WELCOME_MENU_HINT, mainMenu);
  }

  private async handleJoinByCode(user: TelegramUser, chatId: number, rawCode: string): Promise<void> {
    const code = normalizeRoomCode(rawCode);
    const room = isValidRoomCode(code) ? await this.store.getRoomByCode(code) : null;

    if (!room) {
      await this.messenger.sendMessage(
        chatId,
        buildRoomNotFoundText(),
        buildCreateRoomKeyboard(),
      );
      return;
    }

    if (room.status !== "waiting") {
      await this.messenger.sendMessage(
        chatId,
        buildGameAlreadyStartedText(),
        buildCreateRoomKeyboard(),
      );
      return;
    }

    if (!hasText(room.budget)) {
      // The creator opened their own invite link before entering the budget.
      if (room.creator_id === user.id) {
        await this.store.setUserState(user.id, "AWAITING_BUDGET", room.id);
        await this.messenger.sendMessage(
          chatId,
          buildResumeBudgetPrompt(),
          buildCancelStateKeyboard(),
        );
        return;
      }
      // Nobody else can receive the invite link this early, but stay defensive.
      await this.messenger.sendMessage(chatId, GAME_NOT_READY_TEXT);
      return;
    }

    const existingParticipant = await this.store.getParticipant(room.id, user.id);
    await this.abandonDraftRoom(user.id, room.id);

    if (existingParticipant && hasText(existingParticipant.wishlist)) {
      // Already fully joined: show the room card again instead of asking again.
      await this.store.setUserState(user.id, null, null);
      const card = await this.buildCardContentWithCounts(room, existingParticipant, "view");
      await this.messenger.sendMessage(chatId, card.text, card.keyboard);
      return;
    }

    // New participant (or someone who joined earlier but has not sent a wishlist yet).
    await this.store.addParticipant({
      roomId: room.id,
      telegramId: user.id,
      fullName: buildFullName(user),
      username: normalizeUsername(user.username),
    });
    await this.store.setUserState(user.id, "AWAITING_WISHLIST", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildJoinRoomPrompt(room.budget, Boolean(existingParticipant)),
      buildCancelStateKeyboard(),
    );
  }

  // -------------------------------------------------------------------------
  // Room creation
  // -------------------------------------------------------------------------

  private async handleCreateRoom(user: TelegramUser, chatId: number): Promise<void> {
    // Pressing "create" again while a draft awaits its budget (e.g. a double
    // tap or an old message button) resumes that draft instead of creating
    // duplicates.
    const currentState = await this.store.getUserState(user.id);
    if (currentState?.state === "AWAITING_BUDGET" && currentState.active_room_id) {
      const draft = await this.store.getRoomById(currentState.active_room_id);
      if (
        draft &&
        draft.creator_id === user.id &&
        draft.status === "waiting" &&
        !hasText(draft.budget)
      ) {
        await this.messenger.sendMessage(
          chatId,
          buildResumeBudgetPrompt(),
          buildCancelStateKeyboard(),
        );
        return;
      }
    }

    const room = await this.insertRoomWithUniqueCode(user.id);

    try {
      await this.store.addParticipant({
        roomId: room.id,
        telegramId: user.id,
        fullName: buildFullName(user),
        username: normalizeUsername(user.username),
      });
      await this.store.setUserState(user.id, "AWAITING_BUDGET", room.id);
    } catch (error) {
      // Roll back the half-created room so no orphan draft stays behind.
      try {
        await this.store.deleteRoom(room.id);
      } catch (cleanupError) {
        logger.error("Failed to roll back room after creation error", cleanupError, {
          roomId: room.id,
        });
      }
      throw error;
    }

    await this.messenger.sendMessage(chatId, buildCreateRoomPrompt(), buildCancelStateKeyboard());
  }

  /** Inserts a room, retrying with a new random code on unique-code collisions. */
  private async insertRoomWithUniqueCode(creatorId: number): Promise<Room> {
    for (let attempt = 1; attempt <= ROOM_CODE_MAX_ATTEMPTS; attempt += 1) {
      const code = generateRoomCode();
      try {
        return await this.store.createRoom({ code, creatorId });
      } catch (error) {
        if (error instanceof DuplicateRoomCodeError) {
          logger.warn("Room code collision, generating another code", { attempt });
          continue;
        }
        throw error;
      }
    }
    throw new Error(`Could not generate a unique room code after ${ROOM_CODE_MAX_ATTEMPTS} attempts.`);
  }

  /**
   * Deletes the caller's unfinished draft room (waiting, no budget, created by
   * the caller) when they move on to another room. Best effort: failures are
   * logged and never block the main flow.
   */
  private async abandonDraftRoom(userId: number, keepRoomId: string): Promise<void> {
    const state = await this.store.getUserState(userId);
    if (
      !state ||
      state.state !== "AWAITING_BUDGET" ||
      !state.active_room_id ||
      state.active_room_id === keepRoomId
    ) {
      return;
    }

    const draft = await this.store.getRoomById(state.active_room_id);
    if (
      draft &&
      draft.creator_id === userId &&
      draft.status === "waiting" &&
      !hasText(draft.budget)
    ) {
      try {
        await this.store.deleteRoom(draft.id);
      } catch (error) {
        logger.warn("Failed to delete abandoned draft room", {
          roomId: draft.id,
          reason: errorMessage(error),
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // Plain text inputs (budget + wishlist)
  // -------------------------------------------------------------------------

  private async handlePlainText(user: TelegramUser, chatId: number, text: string): Promise<void> {
    const shortcut = text.trim();

    // Persistent bottom-menu shortcuts work regardless of any active text state.
    if (shortcut === BUTTONS.CREATE_ROOM) {
      await this.handleCreateRoom(user, chatId);
      return;
    }
    if (shortcut === BUTTONS.MY_GAMES) {
      await this.handleMyGames(user, chatId);
      return;
    }
    if (shortcut === BUTTONS.HOW_TO_PLAY) {
      await this.messenger.sendMessage(chatId, buildHowToPlayText(), buildHowToPlayKeyboard());
      return;
    }
    if (shortcut === BUTTONS.FEEDBACK) {
      await this.handleStartFeedback(user, chatId);
      return;
    }

    const state = await this.store.getUserState(user.id);

    if (!state?.state) {
      await this.messenger.sendMessage(chatId, buildFallbackText(), buildMainMenuKeyboard());
      return;
    }

    switch (state.state) {
      case "AWAITING_BUDGET":
        await this.handleBudgetInput(user, chatId, state, text);
        return;
      case "AWAITING_EVENT_DATE":
        await this.handleEventDateInput(user, chatId, state, text);
        return;
      case "AWAITING_WISHLIST":
        await this.handleWishlistInput(user, chatId, state, text);
        return;
      case "AWAITING_ANTI_WISHLIST":
        await this.handleAntiWishlistInput(user, chatId, state, text);
        return;
      case "AWAITING_ANON_MSG_TO_RECIPIENT":
        await this.handleAnonToRecipientInput(user, chatId, state, text);
        return;
      case "AWAITING_ANON_MSG_TO_SANTA":
        await this.handleAnonToSantaInput(user, chatId, state, text);
        return;
      case "AWAITING_FEEDBACK":
        await this.handleFeedbackInput(user, chatId, text);
        return;
      case "AWAITING_ADMIN_REPLY":
        await this.handleAdminReplyInput(user, chatId, state, text);
        return;
      case "AWAITING_CARD_MESSAGE":
        await this.handleCardMessageInput(user, chatId, state, text);
        return;
      case "AWAITING_THANK_YOU_NOTE":
        await this.handleThankYouNoteInput(user, chatId, state, text);
        return;
      default:
        // Unknown/legacy state: clear it and fall back to the hint.
        await this.store.setUserState(user.id, null, null);
        await this.messenger.sendMessage(chatId, buildFallbackText(), buildMainMenuKeyboard());
    }
  }

  private async handleBudgetInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;

    if (!room || room.creator_id !== user.id) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        ROOM_CONTEXT_LOST_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    if (room.status !== "waiting") {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        buildGameAlreadyStartedText(),
        buildMainMenuKeyboard(),
      );
      return;
    }

    const validation = validateBudget(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? BUDGET_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const budget = validation.normalized;

    await this.store.updateRoom(room.id, { budget });
    await this.store.setUserState(user.id, "AWAITING_EVENT_DATE", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildEventDatePrompt(budget),
      buildEventDateKeyboard(),
    );
  }

  private async handleEventDateInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;

    if (!room || room.creator_id !== user.id) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        ROOM_CONTEXT_LOST_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    if (room.status !== "waiting") {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        buildGameAlreadyStartedText(),
        buildMainMenuKeyboard(),
      );
      return;
    }

    const validation = validateEventDate(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? EVENT_DATE_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const eventDate = validation.normalized;

    await this.store.updateRoom(room.id, { event_date: eventDate });
    await this.store.setUserState(user.id, "AWAITING_WISHLIST", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildWishlistPromptAfterBudget(room.budget ?? "", eventDate),
      buildCancelStateKeyboard(),
    );
  }

  private async handleSkipEventDate(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
  ): Promise<void> {
    await this.messenger.answerCallbackQuery(cbq.id);

    const state = await this.store.getUserState(from.id);
    if (!state || state.state !== "AWAITING_EVENT_DATE") {
      await this.messenger.sendMessage(chatId, ROOM_CONTEXT_LOST_TEXT, buildMainMenuKeyboard());
      return;
    }

    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;
    if (!room || room.creator_id !== from.id || room.status !== "waiting") {
      await this.store.setUserState(from.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        room && room.status !== "waiting"
          ? buildGameAlreadyStartedText()
          : ROOM_CONTEXT_LOST_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    await this.store.setUserState(from.id, "AWAITING_WISHLIST", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildWishlistPromptAfterBudget(room.budget ?? "", null),
      buildCancelStateKeyboard(),
    );
  }

  private async handleWishlistInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;

    if (!room) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        WISHLIST_ROOM_MISSING_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    const participant = await this.store.getParticipant(room.id, user.id);
    if (!participant) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        room.status !== "waiting"
          ? WISHLIST_GAME_STARTED_TEXT
          : WISHLIST_NOT_PARTICIPANT_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    if (room.status === "revealed") {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        buildGameAlreadyStartedText(),
        buildMainMenuKeyboard(),
      );
      return;
    }

    const validation = validateWishlistText(text, "Նվերի ցանկություն");
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? WISHLIST_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const wishlist = validation.normalized;

    const isEdit = hasText(participant.wishlist);

    await this.store.updateWishlist(room.id, user.id, wishlist);
    await this.store.setUserState(user.id, null, null);

    const updatedParticipant: Participant = { ...participant, wishlist };
    const card = await this.buildCardContentWithCounts(
      room,
      updatedParticipant,
      isEdit ? "updated" : "saved",
    );
    if (room.status === "matched") {
      await this.notifySantaAboutRecipientUpdate(room, updatedParticipant);
    }
    await this.messenger.sendMessage(chatId, card.text, card.keyboard);
  }

  private async handleAntiWishlistInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;

    if (!room) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        WISHLIST_ROOM_MISSING_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    const participant = await this.store.getParticipant(room.id, user.id);
    if (!participant) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        room.status !== "waiting"
          ? WISHLIST_GAME_STARTED_TEXT
          : WISHLIST_NOT_PARTICIPANT_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    if (room.status === "revealed") {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        buildGameAlreadyStartedText(),
        buildMainMenuKeyboard(),
      );
      return;
    }

    const validation = validateWishlistText(text, "Ինչ չնվիրել");
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? WISHLIST_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const antiWishlist = validation.normalized;

    await this.store.updateAntiWishlist(room.id, user.id, antiWishlist);
    await this.store.setUserState(user.id, null, null);

    const updatedParticipant: Participant = { ...participant, anti_wishlist: antiWishlist };
    const card = await this.buildCardContentWithCounts(room, updatedParticipant, "view");
    if (room.status === "matched") {
      await this.notifySantaAboutRecipientUpdate(room, updatedParticipant);
    }
    await this.messenger.sendMessage(chatId, card.text, card.keyboard);
  }

  private async notifySantaAboutRecipientUpdate(
    room: Room,
    recipient: Participant,
  ): Promise<void> {
    try {
      const participants = await this.store.listParticipants(room.id);
      const santa = participants.find(
        (participant) => participant.target_telegram_id === recipient.telegram_id,
      );
      if (!santa) {
        return;
      }
      await this.messenger.sendMessage(
        santa.telegram_id,
        buildRecipientUpdateNotification({ room, recipient }),
      );
    } catch (error) {
      logger.warn("Failed to notify Santa about a recipient list update", {
        roomId: room.id,
        recipientTelegramId: recipient.telegram_id,
        reason: errorMessage(error),
      });
    }
  }

  private buildCardContent(
    room: Room,
    participant: Participant,
    participantCount: number,
    mode: RoomCardMode,
    readyCount = 0,
    exclusionsCount = 0,
    santaReady = false,
  ): { text: string; keyboard: InlineKeyboardMarkup } {
    return buildRoomCard({
      room,
      participant,
      botUsername: this.botUsername,
      participantCount,
      readyCount,
      exclusionsCount,
      santaReady,
      mode,
    });
  }

  private async buildCardContentWithCounts(
    room: Room,
    participant: Participant,
    mode: RoomCardMode,
  ): Promise<{ text: string; keyboard: InlineKeyboardMarkup }> {
    const participants = await this.store.listParticipants(room.id);
    const readyCount = participants.filter(
      (candidate) => candidate.gift_status === "ready",
    ).length;
    const santaReady = participants.some(
      (candidate) =>
        candidate.target_telegram_id === participant.telegram_id &&
        candidate.gift_status === "ready",
    );
    const exclusionsCount =
      room.status === "waiting" && room.creator_id === participant.telegram_id
        ? (await this.store.listExclusions(room.id)).length
        : 0;
    return this.buildCardContent(
      room,
      participant,
      participants.length,
      mode,
      readyCount,
      exclusionsCount,
      santaReady,
    );
  }

  // -------------------------------------------------------------------------
  // /cancel
  // -------------------------------------------------------------------------

  private async handleCancel(user: TelegramUser, chatId: number): Promise<void> {
    const state = await this.store.getUserState(user.id);

    if (!state?.state) {
      await this.messenger.sendMessage(chatId, CANCEL_NOTHING_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_BUDGET") {
      if (state.active_room_id) {
        const draft = await this.store.getRoomById(state.active_room_id);
        if (
          draft &&
          draft.creator_id === user.id &&
          draft.status === "waiting" &&
          !hasText(draft.budget)
        ) {
          try {
            await this.store.deleteRoom(draft.id);
          } catch (error) {
            logger.warn("Failed to delete cancelled draft room", {
              roomId: draft.id,
              reason: errorMessage(error),
            });
          }
        }
      }
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, CANCEL_BUDGET_TEXT, buildMainMenuKeyboard());
      return;
    }

    await this.store.setUserState(user.id, null, null);

    if (state.state === "AWAITING_EVENT_DATE") {
      await this.messenger.sendMessage(chatId, CANCEL_EVENT_DATE_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_WISHLIST") {
      await this.messenger.sendMessage(chatId, CANCEL_WISHLIST_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_ANTI_WISHLIST") {
      await this.messenger.sendMessage(chatId, CANCEL_ANTI_WISHLIST_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_FEEDBACK") {
      await this.messenger.sendMessage(chatId, CANCEL_FEEDBACK_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_ADMIN_REPLY") {
      await this.messenger.sendMessage(chatId, CANCEL_ADMIN_REPLY_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_CARD_MESSAGE") {
      await this.messenger.sendMessage(chatId, CANCEL_CARD_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (state.state === "AWAITING_THANK_YOU_NOTE") {
      await this.messenger.sendMessage(chatId, CANCEL_THANK_YOU_TEXT, buildMainMenuKeyboard());
      return;
    }

    if (
      state.state === "AWAITING_ANON_MSG_TO_RECIPIENT" ||
      state.state === "AWAITING_ANON_MSG_TO_SANTA"
    ) {
      await this.messenger.sendMessage(chatId, CANCEL_ANON_TEXT, buildMainMenuKeyboard());
      return;
    }

    await this.messenger.sendMessage(chatId, CANCEL_NOTHING_TEXT, buildMainMenuKeyboard());
  }

  // -------------------------------------------------------------------------
  // Callback queries
  // -------------------------------------------------------------------------

  private async handleCallbackQuery(cbq: TelegramCallbackQuery): Promise<void> {
    const message = cbq.message;
    const chat = message?.chat;

    if (!message || !chat) {
      await this.messenger.answerCallbackQuery(cbq.id, {
        text: ALERTS.UNKNOWN_ACTION,
        showAlert: true,
      });
      return;
    }

    // The game is managed in private chats only: group members could otherwise
    // see buttons and press them on behalf of someone else.
    if (chat.type !== "private") {
      await this.messenger.answerCallbackQuery(cbq.id, {
        text: ALERTS.PRIVATE_CHAT_ONLY,
        showAlert: true,
      });
      return;
    }

    const action = parseCallbackData(cbq.data ?? "");
    const from = cbq.from;

    switch (action.type) {
      case "create_room":
        await this.messenger.answerCallbackQuery(cbq.id);
        await this.handleCreateRoom(from, chat.id);
        return;
      case "my_games":
        await this.messenger.answerCallbackQuery(cbq.id);
        await this.handleMyGames(from, chat.id);
        return;
      case "my_game":
        await this.handleMyGame(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "view_room":
      case "back":
        await this.handleBackToCard(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "draw":
        await this.handleDraw(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "edit_wishlist":
        await this.handleEditWishlist(cbq, from, chat.id, action.roomId);
        return;
      case "edit_anti_wishlist":
        await this.handleEditAntiWishlist(cbq, from, chat.id, action.roomId);
        return;
      case "skip_event_date":
        await this.handleSkipEventDate(cbq, from, chat.id);
        return;
      case "gift_ready":
        await this.handleGiftStatus(cbq, from, chat.id, message.message_id, action.roomId, "ready");
        return;
      case "gift_reset":
        await this.handleGiftStatus(
          cbq,
          from,
          chat.id,
          message.message_id,
          action.roomId,
          "preparing",
        );
        return;
      case "quick_question":
        await this.handleQuickQuestion(
          cbq,
          from,
          chat.id,
          action.roomId,
          action.topic,
        );
        return;
      case "confirm_reveal":
        await this.handleConfirmReveal(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "reveal_santas":
        await this.handleRevealSantas(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "participants":
        await this.handleShowParticipants(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "manage_users":
        await this.handleManageUsers(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "exclusions":
        await this.handleShowExclusions(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "delete_exclusion":
        await this.handleDeleteExclusion(cbq, from, chat.id, message.message_id, action.exclusionId);
        return;
      case "add_exclusion_step1":
        await this.handleAddExclusionStep1(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "add_exclusion_step2":
        await this.handleAddExclusionStep2(
          cbq,
          from,
          chat.id,
          message.message_id,
          action.roomId,
          action.userAId,
        );
        return;
      case "save_exclusion":
        await this.handleSaveExclusion(
          cbq,
          from,
          chat.id,
          message.message_id,
          action.roomId,
          action.userAId,
          action.userBId,
        );
        return;
      case "remove_participant":
        await this.handleRemoveParticipant(
          cbq,
          from,
          chat.id,
          message.message_id,
          action.roomId,
          action.telegramId,
        );
        return;
      case "leave_room":
        await this.handleLeaveRoom(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "confirm_delete_room":
        await this.handleConfirmDeleteRoom(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "delete_room":
        await this.handleDeleteRoom(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "anon_to_recipient":
        await this.handleAnonToRecipient(cbq, from, chat.id, action.roomId);
        return;
      case "anon_to_santa":
        await this.handleAnonToSanta(cbq, from, chat.id, action.roomId, action.santaTelegramId);
        return;
      case "cancel_state":
      case "cancel_anon":
        await this.handleCancelState(cbq, from, chat.id);
        return;
      case "qr_invite":
        await this.handleQrInvite(cbq, from, chat.id, action.roomId);
        return;
      case "delete_msg":
        await this.handleDeleteMessage(cbq, chat.id, message.message_id);
        return;
      case "start_feedback":
        await this.messenger.answerCallbackQuery(cbq.id);
        await this.handleStartFeedback(from, chat.id);
        return;
      case "reply_feedback":
        await this.handleReplyFeedback(cbq, from, chat.id, action.feedbackId);
        return;
      case "nudge_unready":
        await this.handleNudgeUnready(cbq, from, action.roomId);
        return;
      case "make_card":
        await this.handleMakeCard(cbq, from, chat.id, action.roomId);
        return;
      case "gift_ideas":
        await this.handleGiftIdeas(cbq, from, chat.id, action.roomId);
        return;
      case "confirm_received":
        await this.handleConfirmReceived(cbq, from, chat.id, message.message_id, action.roomId);
        return;
      case "skip_thank_you":
        await this.handleSkipThankYou(cbq, from, chat.id, message.message_id);
        return;
      case "admin_stats":
        await this.handleAdminStats(cbq, from, chat.id, message.message_id);
        return;
      case "admin_open_feedback":
        await this.handleAdminOpenFeedback(cbq, from, chat.id, message.message_id);
        return;
      default:
        await this.messenger.answerCallbackQuery(cbq.id, {
          text: ALERTS.UNKNOWN_ACTION,
          showAlert: true,
        });
    }
  }

  private async handleQrInvite(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id, { text: ALERTS.PREPARING_QR });

    const photoUrl = `${this.resolveQrBaseUrl()}/api/qr/${encodeURIComponent(room.code)}?t=${Date.now()}`;
    try {
      await this.messenger.sendPhoto(
        chatId,
        photoUrl,
        buildQrInviteCaption(room, this.botUsername),
        buildQrInviteKeyboard(),
      );
    } catch (error) {
      logger.warn("Failed to send the QR invite photo", {
        roomId: room.id,
        chatId,
        reason: errorMessage(error),
      });
      await this.safelySendMessage(chatId, QR_INVITE_FAILED_TEXT);
    }
  }

  private async handleDeleteMessage(
    cbq: TelegramCallbackQuery,
    chatId: number,
    messageId: number,
  ): Promise<void> {
    try {
      await this.messenger.deleteMessage(chatId, messageId);
    } catch (error) {
      logger.warn("Failed to delete the QR invite photo", {
        chatId,
        messageId,
        reason: errorMessage(error),
      });
    }
    await this.messenger.answerCallbackQuery(cbq.id);
  }

  private resolveQrBaseUrl(): string {
    if (this.publicBaseUrl) {
      return this.publicBaseUrl;
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (appUrl) {
      return appUrl.replace(/\/+$/, "");
    }
    const vercelUrl = process.env.VERCEL_URL?.trim();
    if (vercelUrl) {
      const withoutProtocol = vercelUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
      return `https://${withoutProtocol}`;
    }
    return "";
  }

  private async handleEditWishlist(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    if (room.status === "revealed") {
      await this.alert(cbq, ALERTS.GAME_ALREADY_REVEALED);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.setUserState(from.id, "AWAITING_WISHLIST", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildEditWishlistPrompt(participant.wishlist),
      buildCancelStateKeyboard(),
    );
  }

  private async handleEditAntiWishlist(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    if (room.status === "revealed") {
      await this.alert(cbq, ALERTS.GAME_ALREADY_REVEALED);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.setUserState(from.id, "AWAITING_ANTI_WISHLIST", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildEditAntiWishlistPrompt(participant.anti_wishlist),
      buildCancelStateKeyboard(),
    );
  }

  private async handleGiftStatus(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
    giftStatus: GiftStatus,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    if (room.status === "revealed") {
      await this.alert(cbq, ALERTS.GAME_ALREADY_REVEALED);
      return;
    }

    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.GIFT_ONLY_AFTER_DRAW);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.updateGiftStatus(room.id, from.id, giftStatus);
    const updatedParticipant: Participant = { ...participant, gift_status: giftStatus };

    if (giftStatus === "ready" && participant.target_telegram_id !== null) {
      try {
        await this.messenger.sendMessage(
          participant.target_telegram_id,
          buildGiftReadyNotification(room),
          buildConfirmReceivedKeyboard(room.id),
        );
      } catch (error) {
        logger.warn("Failed to deliver the gift-ready notification", {
          roomId: room.id,
          recipientTelegramId: participant.target_telegram_id,
          reason: errorMessage(error),
        });
      }
    }

    const card = await this.buildCardContentWithCounts(room, updatedParticipant, "view");
    await this.messenger.editOrSendMessage(chatId, messageId, card.text, card.keyboard);
  }

  private async handleConfirmReveal(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_REVEAL);
      return;
    }
    if (room.status === "revealed") {
      await this.alert(cbq, ALERTS.GAME_ALREADY_REVEALED);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.REVEAL_ONLY_AFTER_DRAW);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildRevealConfirmationText(),
      buildRevealConfirmationKeyboard(room.id),
    );
  }

  private async handleRevealSantas(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_REVEAL);
      return;
    }
    if (room.status === "revealed") {
      await this.alert(cbq, ALERTS.GAME_ALREADY_REVEALED);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.REVEAL_ONLY_AFTER_DRAW);
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.updateRoom(room.id, { status: "revealed" });

    try {
      await this.store.clearUserStatesForRoom(room.id);
    } catch (error) {
      logger.warn("Failed to clear user states after revealing Santas", {
        roomId: room.id,
        reason: errorMessage(error),
      });
    }

    const revealedRoom: Room = { ...room, status: "revealed" };
    const creator = participants.find((participant) => participant.telegram_id === from.id);
    if (creator) {
      try {
        const readyCount = participants.filter(
          (candidate) => candidate.gift_status === "ready",
        ).length;
        const card = this.buildCardContent(
          revealedRoom,
          creator,
          participants.length,
          "view",
          readyCount,
        );
        await this.messenger.editOrSendMessage(chatId, messageId, card.text, card.keyboard);
      } catch (error) {
        logger.warn("Failed to refresh the creator's room card after the reveal", {
          roomId: room.id,
          reason: errorMessage(error),
        });
      }
    }

    const summary = buildRevealSummaryText({ room: revealedRoom, participants });
    await runWithConcurrency(
      participants,
      MESSAGE_SEND_CONCURRENCY,
      async (participant): Promise<boolean> => {
        try {
          await this.messenger.sendMessage(participant.telegram_id, summary);
          return true;
        } catch (error) {
          logger.warn("Failed to deliver the Santa reveal summary", {
            roomId: room.id,
            telegramId: participant.telegram_id,
            reason: errorMessage(error),
          });
          return false;
        }
      },
    );
  }

  private async handleShowParticipants(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    const requester = await this.store.getParticipant(room.id, from.id);
    if (!requester) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    await this.messenger.answerCallbackQuery(cbq.id);

    const { text, keyboard } = buildParticipantsList({
      room,
      participants,
      requesterId: from.id,
    });
    await this.messenger.editOrSendMessage(chatId, messageId, text, keyboard);
  }

  private async handleBackToCard(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);

    const card = await this.buildCardContentWithCounts(room, participant, "view");
    await this.messenger.editOrSendMessage(chatId, messageId, card.text, card.keyboard);
  }

  // -------------------------------------------------------------------------
  // /mygames and room dashboard
  // -------------------------------------------------------------------------

  private async handleMyGames(user: TelegramUser, chatId: number): Promise<void> {
    const rooms = await this.store.listUserRooms(user.id);
    const { text, keyboard } = buildMyGamesList({ rooms, requesterId: user.id });
    await this.messenger.sendMessage(chatId, text, keyboard);
  }

  private async handleMyGame(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);

    if (room.status === "waiting") {
      const participants = await this.store.listParticipants(room.id);
      const exclusionsCount =
        room.creator_id === from.id ? (await this.store.listExclusions(room.id)).length : 0;
      const { text, keyboard } = buildWaitingRoomDashboard({
        room,
        participants,
        viewerId: from.id,
        botUsername: this.botUsername,
        exclusionsCount,
      });
      await this.messenger.editOrSendMessage(chatId, messageId, text, keyboard);
      return;
    }

    if (room.status === "revealed") {
      const participants = await this.store.listParticipants(room.id);
      const { text, keyboard } = buildRevealedRoomDashboard({
        room,
        participants,
        viewerId: from.id,
      });
      await this.messenger.editOrSendMessage(chatId, messageId, text, keyboard);
      return;
    }

    const recipient = participant.target_telegram_id
      ? await this.store.getParticipant(room.id, participant.target_telegram_id)
      : null;

    if (!recipient) {
      await this.messenger.editOrSendMessage(
        chatId,
        messageId,
        buildMatchedRoomUnavailableText(room),
      );
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    const readyCount = participants.filter(
      (candidate) => candidate.gift_status === "ready",
    ).length;
    const santaReady = participants.some(
      (candidate) =>
        candidate.target_telegram_id === from.id && candidate.gift_status === "ready",
    );
    const { text, keyboard } = buildMatchedRoomDashboard({
      room,
      recipient,
      viewerId: from.id,
      viewer: participant,
      readyCount,
      totalCount: participants.length,
      santaReady,
    });
    await this.messenger.editOrSendMessage(chatId, messageId, text, keyboard);
  }

  // -------------------------------------------------------------------------
  // Creator exclusion rules ("who cannot gift whom")
  // -------------------------------------------------------------------------

  /** Loads a waiting room and verifies the caller is its creator. */
  private async requireCreatorWaitingRoom(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    roomId: string,
  ): Promise<Room | null> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return null;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_MANAGE_EXCLUSIONS);
      return null;
    }
    if (room.status !== "waiting") {
      await this.alert(cbq, ALERTS.ALREADY_MATCHED);
      return null;
    }
    return room;
  }

  private async buildExclusionsDashboardContent(room: Room): Promise<{
    text: string;
    keyboard: InlineKeyboardMarkup;
  }> {
    const [participants, exclusions] = await Promise.all([
      this.store.listParticipants(room.id),
      this.store.listExclusions(room.id),
    ]);
    return buildExclusionsDashboard({ room, participants, exclusions });
  }

  private async handleShowExclusions(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.requireCreatorWaitingRoom(cbq, from, roomId);
    if (!room) {
      return;
    }

    const dashboard = await this.buildExclusionsDashboardContent(room);
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(chatId, messageId, dashboard.text, dashboard.keyboard);
  }

  private async handleAddExclusionStep1(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.requireCreatorWaitingRoom(cbq, from, roomId);
    if (!room) {
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildAddExclusionStep1Prompt(),
      buildAddExclusionStep1Keyboard(room.id, participants),
    );
  }

  private async handleAddExclusionStep2(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
    userAId: number,
  ): Promise<void> {
    const room = await this.requireCreatorWaitingRoom(cbq, from, roomId);
    if (!room) {
      return;
    }

    const [participants, exclusions] = await Promise.all([
      this.store.listParticipants(room.id),
      this.store.listExclusions(room.id),
    ]);
    const userA = participants.find((participant) => participant.telegram_id === userAId);
    if (!userA) {
      await this.alert(cbq, ALERTS.PARTICIPANT_NOT_FOUND);
      return;
    }

    const alreadyExcluded = new Set<number>();
    for (const exclusion of exclusions) {
      if (exclusion.user_a_telegram_id === userAId) {
        alreadyExcluded.add(exclusion.user_b_telegram_id);
      } else if (exclusion.user_b_telegram_id === userAId) {
        alreadyExcluded.add(exclusion.user_a_telegram_id);
      }
    }
    const candidates = participants.filter(
      (participant) =>
        participant.telegram_id !== userAId && !alreadyExcluded.has(participant.telegram_id),
    );

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildAddExclusionStep2Prompt(userA.full_name),
      buildAddExclusionStep2Keyboard(room.id, userAId, candidates),
    );
  }

  private async handleSaveExclusion(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
    userAId: number,
    userBId: number,
  ): Promise<void> {
    const room = await this.requireCreatorWaitingRoom(cbq, from, roomId);
    if (!room) {
      return;
    }
    if (userAId === userBId) {
      await this.alert(cbq, ALERTS.CANNOT_EXCLUDE_SELF);
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    const userA = participants.find((participant) => participant.telegram_id === userAId);
    const userB = participants.find((participant) => participant.telegram_id === userBId);
    if (!userA || !userB) {
      await this.alert(cbq, ALERTS.PARTICIPANT_NOT_FOUND);
      return;
    }

    await this.store.addExclusion(room.id, userAId, userBId);
    const dashboard = await this.buildExclusionsDashboardContent(room);
    await this.messenger.answerCallbackQuery(cbq.id, { text: ALERTS.EXCLUSION_ADDED });
    await this.messenger.editOrSendMessage(chatId, messageId, dashboard.text, dashboard.keyboard);
  }

  private async handleDeleteExclusion(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    exclusionId: string,
  ): Promise<void> {
    const exclusion = await this.store.getExclusionById(exclusionId);
    if (!exclusion) {
      await this.alert(cbq, ALERTS.EXCLUSION_NOT_FOUND);
      return;
    }

    const room = await this.requireCreatorWaitingRoom(cbq, from, exclusion.room_id);
    if (!room) {
      return;
    }

    await this.store.removeExclusion(room.id, exclusionId);
    const dashboard = await this.buildExclusionsDashboardContent(room);
    await this.messenger.answerCallbackQuery(cbq.id, { text: ALERTS.EXCLUSION_REMOVED });
    await this.messenger.editOrSendMessage(chatId, messageId, dashboard.text, dashboard.keyboard);
  }

  // -------------------------------------------------------------------------
  // Creator participant removal (only while the room is waiting)
  // -------------------------------------------------------------------------

  private async handleManageUsers(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_MANAGE);
      return;
    }
    if (room.status !== "waiting") {
      await this.alert(cbq, ALERTS.ALREADY_MATCHED);
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    const { text, keyboard } = buildManageUsersPrompt({
      room,
      participants,
      creatorId: from.id,
    });
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(chatId, messageId, text, keyboard);
  }

  private async handleRemoveParticipant(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
    targetTelegramId: number,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_MANAGE);
      return;
    }
    if (room.status !== "waiting") {
      await this.alert(cbq, ALERTS.ALREADY_MATCHED);
      return;
    }
    if (targetTelegramId === room.creator_id) {
      await this.alert(cbq, ALERTS.CANNOT_REMOVE_CREATOR);
      return;
    }

    const target = await this.store.getParticipant(room.id, targetTelegramId);
    if (!target) {
      await this.alert(cbq, ALERTS.PARTICIPANT_NOT_FOUND);
      return;
    }

    await this.store.removeParticipant(room.id, targetTelegramId);

    // Drop a pending wishlist/input state of the removed participant for this room.
    try {
      const removedState = await this.store.getUserState(targetTelegramId);
      if (removedState?.active_room_id === room.id) {
        await this.store.setUserState(targetTelegramId, null, null);
      }
    } catch (error) {
      logger.warn("Failed to clear state of a removed participant", {
        roomId: room.id,
        targetTelegramId,
        reason: errorMessage(error),
      });
    }

    // Politely notify the removed participant (best effort: they may have blocked the bot).
    await this.safelySendMessage(
      targetTelegramId,
      buildKickedNotificationText(room.code),
    );

    // Refresh the creator's removal menu immediately in place.
    const remainingParticipants = await this.store.listParticipants(room.id);
    const menu = buildManageUsersPrompt({
      room,
      participants: remainingParticipants,
      creatorId: from.id,
    });
    try {
      await this.messenger.editOrSendMessage(chatId, messageId, menu.text, menu.keyboard);
    } catch (error) {
      logger.warn("Failed to refresh the participant removal menu", {
        roomId: room.id,
        reason: errorMessage(error),
      });
    }

    await this.messenger.answerCallbackQuery(cbq.id, {
      text: ALERTS.PARTICIPANT_REMOVED,
    });
  }

  private async handleLeaveRoom(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "waiting") {
      await this.alert(cbq, ALERTS.LEAVE_ONLY_WHILE_WAITING);
      return;
    }
    if (room.creator_id === from.id) {
      await this.alert(cbq, ALERTS.CANNOT_LEAVE_AS_CREATOR);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    await this.store.removeParticipant(room.id, from.id);

    try {
      const state = await this.store.getUserState(from.id);
      if (state?.active_room_id === room.id) {
        await this.store.setUserState(from.id, null, null);
      }
    } catch (error) {
      logger.warn("Failed to clear state after leaving a room", {
        roomId: room.id,
        telegramId: from.id,
        reason: errorMessage(error),
      });
    }

    await this.messenger.answerCallbackQuery(cbq.id, { text: ALERTS.LEFT_ROOM });
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildLeftRoomText(room),
      buildAfterDeleteKeyboard(),
    );
  }

  private async handleConfirmDeleteRoom(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_DELETE);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildConfirmDeleteRoomText(room),
      buildConfirmDeleteRoomKeyboard(room),
    );
  }

  private async handleDeleteRoom(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_DELETE);
      return;
    }

    // Fetch members before deleting so they can still be notified afterwards.
    const participants = await this.store.listParticipants(room.id);

    await this.messenger.answerCallbackQuery(cbq.id);

    try {
      await this.store.clearUserStatesForRoom(room.id);
    } catch (error) {
      logger.warn("Failed to clear user states before deleting a room", {
        roomId: room.id,
        reason: errorMessage(error),
      });
    }
    await this.store.deleteRoom(room.id);

    const otherParticipants = participants.filter(
      (participant) => participant.telegram_id !== room.creator_id,
    );
    await runWithConcurrency(
      otherParticipants,
      MESSAGE_SEND_CONCURRENCY,
      async (participant): Promise<boolean> => {
        await this.safelySendMessage(
          participant.telegram_id,
          buildRoomDeletedNotificationText(room.code),
        );
        return true;
      },
    );

    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      ROOM_DELETED_SUCCESS_TEXT,
      buildAfterDeleteKeyboard(),
    );
  }

  // -------------------------------------------------------------------------
  // Anonymous chat (Santa <-> Recipient)
  // -------------------------------------------------------------------------

  private async handleAnonToRecipient(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.ANON_ONLY_AFTER_DRAW);
      return;
    }

    const participant = await this.store.getParticipant(room.id, from.id);
    if (!participant) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    const targetId = participant.target_telegram_id;
    const target = targetId ? await this.store.getParticipant(room.id, targetId) : null;
    if (!targetId || !target) {
      await this.alert(cbq, ALERTS.ANON_TARGET_NOT_FOUND);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.setUserState(
      from.id,
      "AWAITING_ANON_MSG_TO_RECIPIENT",
      room.id,
      targetId,
    );
    await this.messenger.sendMessage(
      chatId,
      ANON_TO_RECIPIENT_PROMPT,
      buildAnonToRecipientKeyboard(room.id),
    );
  }

  private async handleQuickQuestion(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
    topic: QuickQuestionTopic,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.ANON_ONLY_AFTER_DRAW);
      return;
    }

    const santa = await this.store.getParticipant(room.id, from.id);
    if (!santa) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    const targetId = santa.target_telegram_id;
    const target = targetId ? await this.store.getParticipant(room.id, targetId) : null;
    if (!targetId || !target) {
      await this.alert(cbq, ALERTS.ANON_TARGET_NOT_FOUND);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);

    try {
      await this.messenger.sendMessage(
        targetId,
        buildSantaToRecipientMessage({ room, text: buildQuickQuestionText(topic) }),
        buildReplyToSantaKeyboard(room.id, from.id),
      );
    } catch (error) {
      logger.warn("Failed to deliver a quick question to the recipient", {
        roomId: room.id,
        senderTelegramId: from.id,
        targetTelegramId: targetId,
        reason: errorMessage(error),
      });
      await this.store.setUserState(from.id, null, null);
      await this.safelySendMessage(chatId, ANON_DELIVERY_FAILED_TEXT);
      return;
    }

    await this.store.setUserState(from.id, null, null);
    await this.messenger.sendMessage(chatId, QUICK_QUESTION_SENT_TEXT);
  }

  private async handleAnonToSanta(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
    santaTelegramId: number,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.ANON_ONLY_AFTER_DRAW);
      return;
    }

    const recipient = await this.store.getParticipant(room.id, from.id);
    if (!recipient) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    const santa = await this.store.getParticipant(room.id, santaTelegramId);
    if (!santa || santa.telegram_id === from.id) {
      await this.alert(cbq, ALERTS.ANON_TARGET_NOT_FOUND);
      return;
    }
    if (santa.target_telegram_id !== from.id) {
      await this.alert(cbq, ALERTS.ANON_NOT_RECIPIENT);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.setUserState(from.id, "AWAITING_ANON_MSG_TO_SANTA", room.id, santaTelegramId);
    await this.messenger.sendMessage(chatId, ANON_TO_SANTA_PROMPT, buildCancelStateKeyboard());
  }

  private async handleCancelState(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
  ): Promise<void> {
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.handleCancel(from, chatId);
  }

  private async handleAnonToRecipientInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const validation = validateAnonMessage(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? ANON_MESSAGE_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const messageText = validation.normalized;

    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;
    const targetId = state.target_user_id;

    if (!room || room.status !== "matched" || !targetId) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, ANON_CONTEXT_LOST_TEXT);
      return;
    }

    const santa = await this.store.getParticipant(room.id, user.id);
    if (!santa || santa.target_telegram_id !== targetId) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, ANON_CONTEXT_LOST_TEXT);
      return;
    }

    try {
      await this.messenger.sendMessage(
        targetId,
        buildSantaToRecipientMessage({ room, text: messageText }),
        buildReplyToSantaKeyboard(room.id, user.id),
      );
    } catch (error) {
      logger.warn("Failed to deliver an anonymous message to the recipient", {
        roomId: room.id,
        senderTelegramId: user.id,
        targetTelegramId: targetId,
        reason: errorMessage(error),
      });
      await this.store.setUserState(user.id, null, null);
      await this.safelySendMessage(chatId, ANON_DELIVERY_FAILED_TEXT);
      return;
    }

    await this.store.setUserState(user.id, null, null);
    await this.messenger.sendMessage(chatId, ANON_SENT_TO_RECIPIENT_TEXT);
  }

  private async handleAnonToSantaInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const validation = validateAnonMessage(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? ANON_MESSAGE_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const messageText = validation.normalized;

    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;
    const santaId = state.target_user_id;

    if (!room || room.status !== "matched" || !santaId) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, ANON_CONTEXT_LOST_TEXT);
      return;
    }

    const santa = await this.store.getParticipant(room.id, santaId);
    if (!santa || santa.target_telegram_id !== user.id) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, ANON_CONTEXT_LOST_TEXT);
      return;
    }

    try {
      await this.messenger.sendMessage(
        santaId,
        buildRecipientToSantaMessage({ room, text: messageText }),
        buildWriteAgainKeyboard(room.id),
      );
    } catch (error) {
      logger.warn("Failed to deliver an anonymous reply to Santa", {
        roomId: room.id,
        senderTelegramId: user.id,
        targetTelegramId: santaId,
        reason: errorMessage(error),
      });
      await this.store.setUserState(user.id, null, null);
      await this.safelySendMessage(chatId, ANON_DELIVERY_FAILED_TEXT);
      return;
    }

    await this.store.setUserState(user.id, null, null);
    await this.messenger.sendMessage(chatId, ANON_SENT_TO_SANTA_TEXT);
  }

  // -------------------------------------------------------------------------
  // Questions & suggestions (user feedback -> admin reply)
  // -------------------------------------------------------------------------

  private async handleStartFeedback(user: TelegramUser, chatId: number): Promise<void> {
    await this.store.setUserState(user.id, "AWAITING_FEEDBACK", null);
    await this.messenger.sendMessage(chatId, FEEDBACK_PROMPT_TEXT, buildCancelStateKeyboard());
  }

  private async handleFeedbackInput(
    user: TelegramUser,
    chatId: number,
    text: string,
  ): Promise<void> {
    const validation = validateFeedbackMessage(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? FEEDBACK_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }

    const feedback = await this.store.createFeedback({
      senderTelegramId: user.id,
      senderName: buildFullName(user),
      senderUsername: normalizeUsername(user.username),
      message: validation.normalized,
    });
    await this.store.setUserState(user.id, null, null);
    await this.messenger.sendMessage(chatId, FEEDBACK_SENT_TEXT);

    const adminId = resolveAdminTelegramId();
    if (adminId !== null) {
      try {
        await this.messenger.sendMessage(
          adminId,
          buildFeedbackAdminNotification(feedback),
          buildFeedbackAdminKeyboard(feedback.id),
        );
      } catch (error) {
        logger.warn("Failed to forward feedback to the admin", {
          feedbackId: feedback.id,
          adminTelegramId: adminId,
          reason: errorMessage(error),
        });
      }
    }
  }

  private async handleReplyFeedback(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    feedbackId: string,
  ): Promise<void> {
    const adminId = resolveAdminTelegramId();
    if (adminId === null || from.id !== adminId) {
      await this.alert(cbq, ALERTS.ONLY_ADMIN_CAN_REPLY);
      return;
    }

    const feedback = await this.store.getFeedbackById(feedbackId);
    if (!feedback) {
      await this.alert(cbq, ALERTS.FEEDBACK_NOT_FOUND);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.setUserState(
      from.id,
      "AWAITING_ADMIN_REPLY",
      null,
      feedback.sender_telegram_id,
      feedback.id,
    );
    await this.messenger.sendMessage(
      chatId,
      buildAdminReplyPrompt(feedback.sender_name),
      buildCancelStateKeyboard(),
    );
  }

  private async handleAdminReplyInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const validation = validateAdminReply(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? ADMIN_REPLY_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }

    const senderId = state.target_user_id;
    const feedbackId = state.active_feedback_id;
    const feedback = feedbackId ? await this.store.getFeedbackById(feedbackId) : null;
    if (!senderId || !feedback || feedback.sender_telegram_id !== senderId) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(
        chatId,
        FEEDBACK_CONTEXT_LOST_TEXT,
        buildMainMenuKeyboard(),
      );
      return;
    }

    const reply = validation.normalized;
    try {
      await this.messenger.sendMessage(
        senderId,
        buildAdminReplyToUserText(reply),
        buildFeedbackWriteAgainKeyboard(),
      );
    } catch (error) {
      logger.warn("Failed to deliver the admin reply to the user", {
        feedbackId,
        senderTelegramId: senderId,
        reason: errorMessage(error),
      });
      await this.store.setUserState(user.id, null, null);
      await this.safelySendMessage(chatId, FEEDBACK_REPLY_FAILED_TEXT, buildMainMenuKeyboard());
      return;
    }

    await this.store.updateFeedbackReply(feedback.id, reply);
    await this.store.setUserState(user.id, null, null);
    await this.messenger.sendMessage(chatId, FEEDBACK_REPLY_SENT_TEXT);
  }

  // -------------------------------------------------------------------------
  // Admin analytics dashboard (/admin)
  // -------------------------------------------------------------------------

  private isAdmin(userId: number): boolean {
    const adminId = resolveAdminTelegramId();
    return adminId !== null && userId === adminId;
  }

  private async handleAdminCommand(user: TelegramUser, chatId: number): Promise<void> {
    if (!this.isAdmin(user.id)) {
      await this.messenger.sendMessage(chatId, ADMIN_FORBIDDEN_TEXT);
      return;
    }

    const stats = await this.store.getAdminStats();
    await this.messenger.sendMessage(
      chatId,
      buildAdminDashboardText(stats),
      buildAdminDashboardKeyboard(),
    );
  }

  private async handleAdminStats(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
  ): Promise<void> {
    if (!this.isAdmin(from.id)) {
      await this.alert(cbq, ALERTS.ADMIN_FORBIDDEN);
      return;
    }

    const stats = await this.store.getAdminStats();
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildAdminDashboardText(stats),
      buildAdminDashboardKeyboard(),
    );
  }

  private async handleAdminOpenFeedback(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
  ): Promise<void> {
    if (!this.isAdmin(from.id)) {
      await this.alert(cbq, ALERTS.ADMIN_FORBIDDEN);
      return;
    }

    const openFeedback = await this.store.listOpenFeedback(5);
    await this.messenger.answerCallbackQuery(cbq.id);
    await this.messenger.editOrSendMessage(
      chatId,
      messageId,
      buildAdminOpenFeedbackText(openFeedback),
      buildAdminOpenFeedbackKeyboard(openFeedback),
    );
  }

  // -------------------------------------------------------------------------
  // Smart nudge reminder for the room creator
  // -------------------------------------------------------------------------

  private async handleNudgeUnready(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_NUDGE);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.NUDGE_ONLY_WHEN_MATCHED);
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    const unreadyList = participants.filter((participant) => participant.gift_status !== "ready");
    if (unreadyList.length === 0) {
      await this.alert(cbq, ALERTS.NO_UNREADY_PARTICIPANTS);
      return;
    }

    await runWithConcurrency(
      unreadyList,
      MESSAGE_SEND_CONCURRENCY,
      async (participant): Promise<boolean> => {
        try {
          await this.messenger.sendMessage(
            participant.telegram_id,
            buildUnreadyReminderText(room),
          );
          return true;
        } catch (error) {
          logger.warn("Failed to deliver a gentle gift reminder", {
            roomId: room.id,
            telegramId: participant.telegram_id,
            reason: errorMessage(error),
          });
          return false;
        }
      },
    );

    await this.messenger.answerCallbackQuery(cbq.id, {
      text: `✅ Հիշեցումն ուղարկվեց ${unreadyList.length} մասնակցի։`,
      showAlert: true,
    });
  }

  // -------------------------------------------------------------------------
  // Personalized holiday gift card
  // -------------------------------------------------------------------------

  private async handleMakeCard(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.CARD_ONLY_AFTER_DRAW);
      return;
    }

    const santa = await this.store.getParticipant(room.id, from.id);
    if (!santa) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    const targetId = santa.target_telegram_id;
    const recipient = targetId ? await this.store.getParticipant(room.id, targetId) : null;
    if (!recipient) {
      await this.alert(cbq, ALERTS.CARD_TARGET_NOT_FOUND);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.setUserState(from.id, "AWAITING_CARD_MESSAGE", room.id);
    await this.messenger.sendMessage(
      chatId,
      buildMakeCardPrompt(recipient.full_name),
      buildCancelStateKeyboard(),
    );
  }

  private async handleCardMessageInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const validation = validateCardMessage(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? CARD_MESSAGE_VALIDATION_ERROR,
        buildCancelStateKeyboard(),
      );
      return;
    }
    const message = validation.normalized;

    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;
    if (!room || room.status !== "matched") {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, CARD_CONTEXT_LOST_TEXT, buildMainMenuKeyboard());
      return;
    }

    const santa = await this.store.getParticipant(room.id, user.id);
    const targetId = santa?.target_telegram_id;
    const recipient = targetId ? await this.store.getParticipant(room.id, targetId) : null;
    if (!santa || !recipient) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, CARD_CONTEXT_LOST_TEXT, buildMainMenuKeyboard());
      return;
    }

    const recipientName = recipient.full_name.trim() || "ընկեր";
    const cardUrl = `${this.resolveQrBaseUrl()}/api/card?to=${encodeURIComponent(
      recipientName,
    )}&msg=${encodeURIComponent(message)}&code=${encodeURIComponent(room.code)}`;

    await this.store.setUserState(user.id, null, null);
    try {
      await this.messenger.sendPhoto(chatId, cardUrl);
    } catch (error) {
      logger.warn("Failed to send the personalized holiday gift card", {
        roomId: room.id,
        chatId,
        reason: errorMessage(error),
      });
      await this.safelySendMessage(chatId, CARD_DELIVERY_FAILED_TEXT);
    }
  }

  // -------------------------------------------------------------------------
  // Smart gift advisor, gift received confirmation and thank-you notes
  // -------------------------------------------------------------------------

  private async handleGiftIdeas(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.GIFT_IDEAS_ONLY_AFTER_DRAW);
      return;
    }

    const santa = await this.store.getParticipant(room.id, from.id);
    if (!santa) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }

    const targetId = santa.target_telegram_id;
    const recipient = targetId ? await this.store.getParticipant(room.id, targetId) : null;
    if (!recipient) {
      await this.alert(cbq, ALERTS.GIFT_IDEAS_TARGET_NOT_FOUND);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);

    const ideas = await generateGiftIdeas({
      wishlist: recipient.wishlist,
      antiWishlist: recipient.anti_wishlist,
      budget: room.budget,
      recipientName: recipient.full_name,
      variant: Math.floor(Math.random() * 997),
    });

    await this.safelySendMessage(
      chatId,
      buildGiftIdeasText({
        recipientFullName: recipient.full_name,
        budget: room.budget,
        ideas,
      }),
      buildGiftIdeasKeyboard(room.id),
    );
  }

  private async handleConfirmReceived(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }
    if (room.status !== "matched") {
      await this.alert(cbq, ALERTS.CONFIRM_RECEIVED_UNAVAILABLE);
      return;
    }

    const recipient = await this.store.getParticipant(room.id, from.id);
    if (!recipient) {
      await this.alert(cbq, ALERTS.NOT_PARTICIPANT);
      return;
    }
    if (recipient.gift_received) {
      await this.alert(cbq, ALERTS.CONFIRM_RECEIVED_ALREADY);
      return;
    }

    const participants = await this.store.listParticipants(room.id);
    const santa = participants.find((candidate) => candidate.target_telegram_id === from.id);
    if (!santa) {
      await this.alert(cbq, ALERTS.CONFIRM_RECEIVED_SANTA_NOT_FOUND);
      return;
    }
    if (santa.gift_status !== "ready") {
      await this.alert(cbq, ALERTS.CONFIRM_RECEIVED_NOT_READY);
      return;
    }

    await this.messenger.answerCallbackQuery(cbq.id);
    await this.store.updateGiftReceived(room.id, from.id, true);
    const updatedRecipient: Participant = { ...recipient, gift_received: true };

    try {
      const card = await this.buildCardContentWithCounts(room, updatedRecipient, "view");
      await this.messenger.editOrSendMessage(chatId, messageId, card.text, card.keyboard);
    } catch (error) {
      logger.warn("Failed to refresh the room card after gift confirmation", {
        roomId: room.id,
        telegramId: from.id,
        reason: errorMessage(error),
      });
    }

    await this.store.setUserState(
      from.id,
      "AWAITING_THANK_YOU_NOTE",
      room.id,
      santa.telegram_id,
    );
    await this.messenger.sendMessage(chatId, THANK_YOU_PROMPT_TEXT, buildThankYouPromptKeyboard());
  }

  private async handleSkipThankYou(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
  ): Promise<void> {
    await this.messenger.answerCallbackQuery(cbq.id);
    const state = await this.store.getUserState(from.id);
    if (state?.state === "AWAITING_THANK_YOU_NOTE") {
      await this.store.setUserState(from.id, null, null);
    }
    await this.messenger.editOrSendMessage(chatId, messageId, THANK_YOU_SKIPPED_TEXT);
  }

  private async handleThankYouNoteInput(
    user: TelegramUser,
    chatId: number,
    state: UserState,
    text: string,
  ): Promise<void> {
    const validation = validateThankYouNote(text);
    if (!validation.valid || !validation.normalized) {
      await this.messenger.sendMessage(
        chatId,
        validation.error ?? THANK_YOU_NOTE_VALIDATION_ERROR,
        buildThankYouPromptKeyboard(),
      );
      return;
    }
    const note = validation.normalized;

    const room = state.active_room_id ? await this.store.getRoomById(state.active_room_id) : null;
    const santaId = state.target_user_id;
    if (!room || room.status !== "matched" || !santaId) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, THANK_YOU_CONTEXT_LOST_TEXT, buildMainMenuKeyboard());
      return;
    }

    const santa = await this.store.getParticipant(room.id, santaId);
    if (!santa || santa.target_telegram_id !== user.id) {
      await this.store.setUserState(user.id, null, null);
      await this.messenger.sendMessage(chatId, THANK_YOU_CONTEXT_LOST_TEXT, buildMainMenuKeyboard());
      return;
    }

    try {
      await this.messenger.sendMessage(santaId, buildThankYouNoteToSanta({ room, note }));
    } catch (error) {
      logger.warn("Failed to deliver the anonymous thank-you note to Santa", {
        roomId: room.id,
        senderTelegramId: user.id,
        targetTelegramId: santaId,
        reason: errorMessage(error),
      });
      await this.store.setUserState(user.id, null, null);
      await this.safelySendMessage(chatId, THANK_YOU_DELIVERY_FAILED_TEXT);
      return;
    }

    await this.store.setUserState(user.id, null, null);
    await this.messenger.sendMessage(chatId, THANK_YOU_SENT_TEXT);
  }

  // -------------------------------------------------------------------------
  // Drawing pairs
  // -------------------------------------------------------------------------

  private async handleDraw(
    cbq: TelegramCallbackQuery,
    from: TelegramUser,
    chatId: number,
    messageId: number,
    roomId: string,
  ): Promise<void> {
    const room = await this.store.getRoomById(roomId);
    if (!room) {
      await this.alert(cbq, ALERTS.ROOM_NOT_FOUND);
      return;
    }

    if (room.creator_id !== from.id) {
      await this.alert(cbq, ALERTS.ONLY_CREATOR_CAN_DRAW);
      return;
    }

    if (room.status !== "waiting") {
      await this.alert(cbq, ALERTS.ALREADY_MATCHED);
      return;
    }

    const currentParticipants = await this.store.listParticipants(room.id);
    if (currentParticipants.length < MIN_PARTICIPANTS_TO_DRAW) {
      await this.alert(cbq, ALERTS.NOT_ENOUGH_PARTICIPANTS);
      return;
    }

    // Check feasibility before claiming the room so impossible exclusions are
    // reported with a clear alert and leave the room untouched.
    const currentExclusions = await this.store.listExclusions(room.id);
    try {
      this.planAssignments(currentParticipants, currentExclusions);
    } catch (error) {
      if (error instanceof NoValidAssignmentsError) {
        await this.alert(cbq, ALERTS.IMPOSSIBLE_EXCLUSIONS);
        return;
      }
      throw error;
    }

    // Answer immediately: delivering N private messages can take a while and
    // the Telegram client should stop showing the loading spinner.
    await this.messenger.answerCallbackQuery(cbq.id);

    // Atomic "waiting -> matched" transition. Only one request can win, which
    // protects against double taps and duplicate webhook deliveries.
    const claimed = await this.store.claimRoomForDraw(room.id);
    if (!claimed) {
      logger.info("Draw claim lost to a concurrent request", { roomId: room.id });
      return;
    }

    let participants: Participant[];
    let assignments: PlannedAssignment[];
    try {
      // Re-read after claiming: once the room is "matched" nobody else can
      // join, so this list is the final set of participants.
      ({ participants, assignments } = await this.planAndSaveDraw(room.id));
    } catch (error) {
      await this.rollbackDraw(room.id);
      if (error instanceof NoValidAssignmentsError) {
        logger.warn("Draw is impossible due to exclusion constraints", { roomId: room.id });
        await this.safelySendMessage(chatId, ALERTS.IMPOSSIBLE_EXCLUSIONS);
        return;
      }
      logger.error("Draw failed, rolling back the room", error, { roomId: room.id });
      await this.safelySendMessage(chatId, DRAW_FAILED_ROLLBACK_TEXT);
      return;
    }

    // Pending wishlist/budget inputs for this room are irrelevant now.
    try {
      await this.store.clearUserStatesForRoom(room.id);
    } catch (error) {
      logger.warn("Failed to clear user states after the draw", {
        roomId: room.id,
        reason: errorMessage(error),
      });
    }

    // Send every participant their assignment in a private message.
    const deliveryResults = await runWithConcurrency(
      assignments,
      MESSAGE_SEND_CONCURRENCY,
      async ({ giver, receiver }): Promise<boolean> => {
        try {
          await this.messenger.sendMessage(
            giver.telegram_id,
            buildAssignmentMessage({
              recipient: receiver,
              budget: room.budget,
              eventDate: room.event_date,
            }),
          );
          return true;
        } catch (error) {
          logger.warn("Failed to deliver an assignment message", {
            roomId: room.id,
            giverTelegramId: giver.telegram_id,
            reason: errorMessage(error),
          });
          return false;
        }
      },
    );

    const successCount = deliveryResults.filter(Boolean).length;
    const failedCount = deliveryResults.length - successCount;

    // Refresh the creator's card so the "draw" button disappears (best effort).
    const creator = participants.find((participant) => participant.telegram_id === from.id);
    if (creator) {
      try {
        const matchedRoom: Room = { ...room, status: "matched" };
        const card = this.buildCardContent(matchedRoom, creator, participants.length, "view");
        await this.messenger.editOrSendMessage(chatId, messageId, card.text, card.keyboard);
      } catch (error) {
        logger.warn("Failed to refresh the creator's room card after the draw", {
          roomId: room.id,
          reason: errorMessage(error),
        });
      }
    }

    const summary =
      failedCount === 0
        ? buildDrawSuccessMessage(successCount)
        : buildDrawPartialMessage(successCount, failedCount);
    await this.safelySendMessage(chatId, summary);
  } // end handleDraw

  /**
   * Loads the final participant list and exclusions of a claimed room, builds
   * a constrained derangement, validates it and persists the giver -> target pairs.
   */
  private async planAndSaveDraw(
    roomId: string,
  ): Promise<{ participants: Participant[]; assignments: PlannedAssignment[] }> {
    const [participants, exclusions] = await Promise.all([
      this.store.listParticipants(roomId),
      this.store.listExclusions(roomId),
    ]);
    if (participants.length < MIN_PARTICIPANTS_TO_DRAW) {
      throw new Error(
        `Expected at least ${MIN_PARTICIPANTS_TO_DRAW} participants after claiming the room, got ${participants.length}.`,
      );
    }

    const assignments = this.planAssignments(participants, exclusions);
    await this.store.saveAssignments(
      roomId,
      assignments.map(({ giver, receiver }) => ({
        telegramId: giver.telegram_id,
        targetTelegramId: receiver.telegram_id,
      })),
    );
    return { participants, assignments };
  }

  /**
   * Builds a constrained derangement (no self-gifting, no excluded pairs in
   * either direction) and double-checks it before anything is saved.
   */
  private planAssignments(
    participants: readonly Participant[],
    exclusions: readonly RoomExclusion[],
  ): PlannedAssignment[] {
    const excludedPairs = new Set<string>();
    for (const exclusion of exclusions) {
      excludedPairs.add(
        exclusionPairKey(exclusion.user_a_telegram_id, exclusion.user_b_telegram_id),
      );
    }
    const isExcludedPair = (firstKey: string | number, secondKey: string | number): boolean =>
      excludedPairs.has(exclusionPairKey(Number(firstKey), Number(secondKey)));

    const assignments = buildConstrainedAssignments(participants, {
      getKey: (participant) => participant.telegram_id,
      isExcluded: isExcludedPair,
    });
    const plannedTargets = new Map<number, number>();
    for (const { giver, receiver } of assignments) {
      plannedTargets.set(giver.telegram_id, receiver.telegram_id);
    }

    const valid = isValidDerangement(
      participants,
      (participant) => participant.telegram_id,
      (participant) => plannedTargets.get(participant.telegram_id),
      (giverKey, receiverKey) => !isExcludedPair(giverKey, receiverKey),
    );
    if (!valid) {
      throw new Error("Generated assignments are not a valid constrained derangement.");
    }
    return assignments;
  }

  private async rollbackDraw(roomId: string): Promise<void> {
    try {
      await this.store.clearAssignments(roomId);
    } catch (error) {
      logger.error("Failed to clear assignments during draw rollback", error, { roomId });
    }
    try {
      await this.store.releaseRoomDrawClaim(roomId);
    } catch (error) {
      logger.error("Failed to release the room draw claim during rollback", error, { roomId });
    }
  }

  // -------------------------------------------------------------------------
  // Small helpers
  // -------------------------------------------------------------------------

  private async alert(cbq: TelegramCallbackQuery, text: string): Promise<void> {
    await this.messenger.answerCallbackQuery(cbq.id, { text, showAlert: true });
  }

  private async safelySendMessage(
    chatId: number,
    text: string,
    keyboard?: OutgoingKeyboard,
  ): Promise<void> {
    try {
      await this.messenger.sendMessage(chatId, text, keyboard);
    } catch (error) {
      logger.error("Failed to send Telegram message", error, { chatId });
    }
  }

  private async notifyUnexpectedError(update: TelegramUpdate): Promise<void> {
    const cbq = update.callback_query;
    if (cbq) {
      await this.messenger.answerCallbackQuery(cbq.id, {
        text: GENERIC_ERROR_TEXT,
        showAlert: true,
      });
      const chat = cbq.message?.chat;
      if (chat?.type === "private") {
        await this.safelySendMessage(chat.id, GENERIC_ERROR_TEXT);
      }
      return;
    }

    const message = update.message;
    if (message?.chat.type === "private") {
      await this.safelySendMessage(message.chat.id, GENERIC_ERROR_TEXT);
    }
  }
}
