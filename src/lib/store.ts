import type {
  AdminStats,
  FeedbackMessage,
  GiftStatus,
  Participant,
  Room,
  RoomExclusion,
  RoomStatus,
  UserState,
  UserStateName,
} from "./types";

/**
 * Thrown by {@link BotStore.createRoom} when the generated invite code is
 * already taken. The bot catches it and retries with a fresh code.
 */
export class DuplicateRoomCodeError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Room code already exists: ${code}`);
    this.name = "DuplicateRoomCodeError";
    this.code = code;
  }
}

export interface CreateRoomInput {
  code: string;
  creatorId: number;
}

export interface NewParticipantInput {
  roomId: string;
  telegramId: number;
  fullName: string;
  username: string | null;
}

export interface AssignmentUpdate {
  telegramId: number;
  targetTelegramId: number;
}

export interface CreateFeedbackInput {
  senderTelegramId: number;
  senderName: string;
  senderUsername: string | null;
  message: string;
}

/**
 * Persistence boundary used by the bot logic.
 *
 * The production implementation is backed by Supabase
 * (see `supabase-store.ts`); tests use a fast in-memory implementation.
 */
export interface BotStore {
  // ---- rooms -------------------------------------------------------------
  /** Inserts a room. Throws {@link DuplicateRoomCodeError} on a code collision. */
  createRoom(input: CreateRoomInput): Promise<Room>;
  getRoomById(roomId: string): Promise<Room | null>;
  getRoomByCode(code: string): Promise<Room | null>;
  /** All rooms the Telegram user has created or joined (newest first). */
  listUserRooms(telegramId: number): Promise<Room[]>;
  updateRoom(
    roomId: string,
    patch: { budget?: string; event_date?: string | null; status?: RoomStatus },
  ): Promise<void>;
  deleteRoom(roomId: string): Promise<void>;

  /**
   * Atomically flips a room from "waiting" to "matched".
   * Returns true only for the caller that won the transition, which makes
   * concurrent/repeated draw requests safe.
   */
  claimRoomForDraw(roomId: string): Promise<boolean>;
  /** Rolls back {@link claimRoomForDraw} when the draw failed before completion. */
  releaseRoomDrawClaim(roomId: string): Promise<void>;

  // ---- participants --------------------------------------------------------
  /** Adds a participant to a room. Idempotent: an existing row is left untouched. */
  addParticipant(input: NewParticipantInput): Promise<void>;
  getParticipant(roomId: string, telegramId: number): Promise<Participant | null>;
  /** All participants of a room ordered by join time (oldest first). */
  listParticipants(roomId: string): Promise<Participant[]>;
  countParticipants(roomId: string): Promise<number>;
  /** Removes a participant from a room (used by the room creator before the draw). */
  removeParticipant(roomId: string, telegramId: number): Promise<void>;
  updateWishlist(roomId: string, telegramId: number, wishlist: string): Promise<void>;
  updateAntiWishlist(roomId: string, telegramId: number, antiWishlist: string): Promise<void>;
  updateGiftStatus(roomId: string, telegramId: number, giftStatus: GiftStatus): Promise<void>;
  /** Marks whether the recipient confirmed receiving their gift. */
  updateGiftReceived(roomId: string, telegramId: number, giftReceived: boolean): Promise<void>;
  /** Persists giver -> target pairs for a room. */
  saveAssignments(roomId: string, assignments: readonly AssignmentUpdate[]): Promise<void>;
  /** Clears all targets of a room (used when rolling back a failed draw). */
  clearAssignments(roomId: string): Promise<void>;

  // ---- exclusions ----------------------------------------------------------
  /** All exclusion pairs of a room (ordered by creation time). */
  listExclusions(roomId: string): Promise<RoomExclusion[]>;
  getExclusionById(exclusionId: string): Promise<RoomExclusion | null>;
  /**
   * Persists a mutual exclusion between two participants. The pair is stored
   * normalized as min(a, b), max(a, b); adding an existing pair is a no-op.
   */
  addExclusion(roomId: string, userATelegramId: number, userBTelegramId: number): Promise<void>;
  removeExclusion(roomId: string, exclusionId: string): Promise<void>;

  // ---- feedback -------------------------------------------------------------
  /** Saves a new user feedback message addressed to the bot admin. */
  createFeedback(input: CreateFeedbackInput): Promise<FeedbackMessage>;
  getFeedbackById(feedbackId: string): Promise<FeedbackMessage | null>;
  /** Stores the admin reply and marks the feedback as replied. */
  updateFeedbackReply(feedbackId: string, adminReply: string): Promise<void>;
  /** Latest open feedback messages, newest first. */
  listOpenFeedback(limit?: number): Promise<FeedbackMessage[]>;

  // ---- admin analytics -----------------------------------------------------
  /** Aggregated counts for the admin dashboard. */
  getAdminStats(): Promise<AdminStats>;

  // ---- conversation state --------------------------------------------------
  getUserState(telegramId: number): Promise<UserState | null>;
  /**
   * Sets or clears (state = null) the conversation state of a Telegram user.
   * `targetUserId` is used by the anonymous messaging and admin reply states.
   * `activeFeedbackId` links an admin reply state to a feedback row.
   */
  setUserState(
    telegramId: number,
    state: UserStateName | null,
    activeRoomId: string | null,
    targetUserId?: number | null,
    activeFeedbackId?: string | null,
  ): Promise<void>;
  /** Removes every state pointing at a room (e.g. after the pairs are drawn). */
  clearUserStatesForRoom(roomId: string): Promise<void>;
}
