import { randomUUID } from "node:crypto";

import {
  DuplicateRoomCodeError,
  type AssignmentUpdate,
  type BotStore,
  type CreateFeedbackInput,
  type CreateRoomInput,
  type NewParticipantInput,
} from "@/lib/store";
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
} from "@/lib/types";

function participantKey(roomId: string, telegramId: number): string {
  return `${roomId}:${telegramId}`;
}

/**
 * In-memory implementation of BotStore used by the bot flow tests.
 * It mirrors the behavior of the Supabase schema (unique code, unique
 * participant per room, cascade deletes, atomic draw claim).
 */
export class InMemoryBotStore implements BotStore {
  private readonly rooms = new Map<string, Room>();
  private readonly participants = new Map<string, Participant>();
  private readonly states = new Map<number, UserState>();
  private readonly exclusions = new Map<string, RoomExclusion>();
  private readonly feedback = new Map<string, FeedbackMessage>();

  // ---- failure injection hooks for tests -----------------------------------
  /** Number of upcoming createRoom calls that should fail. */
  failCreateRoomTimes = 0;
  /** Error thrown by the injected createRoom failures. */
  failCreateRoomWith: Error = new DuplicateRoomCodeError("DUPLICATE");
  /** When set, saveAssignments rejects with this error. */
  failSaveAssignmentsWith: Error | null = null;

  // ---- helpers for assertions ----------------------------------------------
  allRooms(): Room[] {
    return [...this.rooms.values()];
  }

  allParticipants(): Participant[] {
    return [...this.participants.values()];
  }

  allStates(): UserState[] {
    return [...this.states.values()];
  }

  allExclusions(): RoomExclusion[] {
    return [...this.exclusions.values()];
  }

  allFeedback(): FeedbackMessage[] {
    return [...this.feedback.values()];
  }

  // ---- rooms ---------------------------------------------------------------
  async createRoom({ code, creatorId }: CreateRoomInput): Promise<Room> {
    if (this.failCreateRoomTimes > 0) {
      this.failCreateRoomTimes -= 1;
      throw this.failCreateRoomWith;
    }
    if ([...this.rooms.values()].some((room) => room.code === code)) {
      throw new DuplicateRoomCodeError(code);
    }
    const room: Room = {
      id: randomUUID(),
      code,
      creator_id: creatorId,
      budget: null,
      event_date: null,
      status: "waiting",
      created_at: new Date().toISOString(),
    };
    this.rooms.set(room.id, room);
    return { ...room };
  }

  async getRoomById(roomId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    return room ? { ...room } : null;
  }

  async getRoomByCode(code: string): Promise<Room | null> {
    const room = [...this.rooms.values()].find((candidate) => candidate.code === code);
    return room ? { ...room } : null;
  }

  async listUserRooms(telegramId: number): Promise<Room[]> {
    return [...this.rooms.values()]
      .filter(
        (room) =>
          room.creator_id === telegramId || this.participants.has(participantKey(room.id, telegramId)),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((room) => ({ ...room }));
  }

  async updateRoom(
    roomId: string,
    patch: { budget?: string; event_date?: string | null; status?: RoomStatus },
  ): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) {
      return;
    }
    this.rooms.set(roomId, {
      ...room,
      ...(patch.budget !== undefined ? { budget: patch.budget } : {}),
      ...(patch.event_date !== undefined ? { event_date: patch.event_date } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
    });
  }

  async deleteRoom(roomId: string): Promise<void> {
    this.rooms.delete(roomId);
    for (const [key, participant] of this.participants) {
      if (participant.room_id === roomId) {
        this.participants.delete(key);
      }
    }
    for (const [exclusionId, exclusion] of this.exclusions) {
      if (exclusion.room_id === roomId) {
        this.exclusions.delete(exclusionId);
      }
    }
    for (const [telegramId, state] of this.states) {
      if (state.active_room_id === roomId) {
        // Mirrors ON DELETE SET NULL of user_states.active_room_id.
        this.states.set(telegramId, {
          ...state,
          active_room_id: null,
          target_user_id: null,
          active_feedback_id: null,
        });
      }
    }
  }

  async claimRoomForDraw(roomId: string): Promise<boolean> {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== "waiting") {
      return false;
    }
    this.rooms.set(roomId, { ...room, status: "matched" });
    return true;
  }

  async releaseRoomDrawClaim(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (room && room.status === "matched") {
      this.rooms.set(roomId, { ...room, status: "waiting" });
    }
  }

  // ---- participants --------------------------------------------------------
  async addParticipant({ roomId, telegramId, fullName, username }: NewParticipantInput): Promise<void> {
    const key = participantKey(roomId, telegramId);
    if (this.participants.has(key)) {
      return;
    }
    this.participants.set(key, {
      id: randomUUID(),
      room_id: roomId,
      telegram_id: telegramId,
      full_name: fullName,
      username,
      wishlist: null,
      anti_wishlist: null,
      gift_status: "preparing",
      gift_received: false,
      target_telegram_id: null,
      joined_at: new Date().toISOString(),
    });
  }

  async getParticipant(roomId: string, telegramId: number): Promise<Participant | null> {
    const participant = this.participants.get(participantKey(roomId, telegramId));
    return participant ? { ...participant } : null;
  }

  async listParticipants(roomId: string): Promise<Participant[]> {
    return [...this.participants.values()]
      .filter((participant) => participant.room_id === roomId)
      .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
      .map((participant) => ({ ...participant }));
  }

  async countParticipants(roomId: string): Promise<number> {
    return [...this.participants.values()].filter((participant) => participant.room_id === roomId).length;
  }

  async removeParticipant(roomId: string, telegramId: number): Promise<void> {
    this.participants.delete(participantKey(roomId, telegramId));
    for (const [exclusionId, exclusion] of this.exclusions) {
      if (
        exclusion.room_id === roomId &&
        (exclusion.user_a_telegram_id === telegramId ||
          exclusion.user_b_telegram_id === telegramId)
      ) {
        this.exclusions.delete(exclusionId);
      }
    }
  }

  async updateWishlist(roomId: string, telegramId: number, wishlist: string): Promise<void> {
    const key = participantKey(roomId, telegramId);
    const participant = this.participants.get(key);
    if (participant) {
      this.participants.set(key, { ...participant, wishlist });
    }
  }

  async updateAntiWishlist(
    roomId: string,
    telegramId: number,
    antiWishlist: string,
  ): Promise<void> {
    const key = participantKey(roomId, telegramId);
    const participant = this.participants.get(key);
    if (participant) {
      this.participants.set(key, { ...participant, anti_wishlist: antiWishlist });
    }
  }

  async updateGiftStatus(
    roomId: string,
    telegramId: number,
    giftStatus: GiftStatus,
  ): Promise<void> {
    const key = participantKey(roomId, telegramId);
    const participant = this.participants.get(key);
    if (participant) {
      this.participants.set(key, { ...participant, gift_status: giftStatus });
    }
  }

  async updateGiftReceived(
    roomId: string,
    telegramId: number,
    giftReceived: boolean,
  ): Promise<void> {
    const key = participantKey(roomId, telegramId);
    const participant = this.participants.get(key);
    if (participant) {
      this.participants.set(key, { ...participant, gift_received: giftReceived });
    }
  }

  async saveAssignments(roomId: string, assignments: readonly AssignmentUpdate[]): Promise<void> {
    if (this.failSaveAssignmentsWith) {
      throw this.failSaveAssignmentsWith;
    }
    for (const assignment of assignments) {
      const key = participantKey(roomId, assignment.telegramId);
      const participant = this.participants.get(key);
      if (participant) {
        this.participants.set(key, { ...participant, target_telegram_id: assignment.targetTelegramId });
      }
    }
  }

  async clearAssignments(roomId: string): Promise<void> {
    for (const [key, participant] of this.participants) {
      if (participant.room_id === roomId) {
        this.participants.set(key, { ...participant, target_telegram_id: null });
      }
    }
  }

  // ---- exclusions ----------------------------------------------------------

  async listExclusions(roomId: string): Promise<RoomExclusion[]> {
    return [...this.exclusions.values()]
      .filter((exclusion) => exclusion.room_id === roomId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((exclusion) => ({ ...exclusion }));
  }

  async getExclusionById(exclusionId: string): Promise<RoomExclusion | null> {
    const exclusion = this.exclusions.get(exclusionId);
    return exclusion ? { ...exclusion } : null;
  }

  async addExclusion(
    roomId: string,
    userATelegramId: number,
    userBTelegramId: number,
  ): Promise<void> {
    const userA = Math.min(userATelegramId, userBTelegramId);
    const userB = Math.max(userATelegramId, userBTelegramId);
    const alreadyExists = [...this.exclusions.values()].some(
      (exclusion) =>
        exclusion.room_id === roomId &&
        exclusion.user_a_telegram_id === userA &&
        exclusion.user_b_telegram_id === userB,
    );
    if (alreadyExists) {
      return;
    }
    const exclusion: RoomExclusion = {
      id: randomUUID(),
      room_id: roomId,
      user_a_telegram_id: userA,
      user_b_telegram_id: userB,
      created_at: new Date().toISOString(),
    };
    this.exclusions.set(exclusion.id, exclusion);
  }

  async removeExclusion(roomId: string, exclusionId: string): Promise<void> {
    const exclusion = this.exclusions.get(exclusionId);
    if (exclusion && exclusion.room_id === roomId) {
      this.exclusions.delete(exclusionId);
    }
  }

  // ---- feedback -------------------------------------------------------------

  async createFeedback({
    senderTelegramId,
    senderName,
    senderUsername,
    message,
  }: CreateFeedbackInput): Promise<FeedbackMessage> {
    const feedback: FeedbackMessage = {
      id: randomUUID(),
      sender_telegram_id: senderTelegramId,
      sender_name: senderName,
      sender_username: senderUsername,
      message,
      admin_reply: null,
      status: "open",
      created_at: new Date().toISOString(),
    };
    this.feedback.set(feedback.id, feedback);
    return { ...feedback };
  }

  async getFeedbackById(feedbackId: string): Promise<FeedbackMessage | null> {
    const feedback = this.feedback.get(feedbackId);
    return feedback ? { ...feedback } : null;
  }

  async updateFeedbackReply(feedbackId: string, adminReply: string): Promise<void> {
    const feedback = this.feedback.get(feedbackId);
    if (feedback) {
      this.feedback.set(feedbackId, {
        ...feedback,
        admin_reply: adminReply,
        status: "replied",
      });
    }
  }

  async listOpenFeedback(limit = 5): Promise<FeedbackMessage[]> {
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    return [...this.feedback.values()]
      .map((feedback, index) => ({ feedback, index }))
      .filter(({ feedback }) => feedback.status === "open")
      .sort(
        (a, b) =>
          b.feedback.created_at.localeCompare(a.feedback.created_at) || b.index - a.index,
      )
      .slice(0, safeLimit)
      .map(({ feedback }) => ({ ...feedback }));
  }

  // ---- admin analytics -----------------------------------------------------

  async getAdminStats(): Promise<AdminStats> {
    const rooms = [...this.rooms.values()];
    const participants = [...this.participants.values()];
    return {
      totalRooms: rooms.length,
      waitingRooms: rooms.filter((room) => room.status === "waiting").length,
      matchedRooms: rooms.filter((room) => room.status === "matched").length,
      revealedRooms: rooms.filter((room) => room.status === "revealed").length,
      totalParticipants: participants.length,
      uniqueTelegramUsers: new Set(participants.map((participant) => participant.telegram_id)).size,
      readyGifts: participants.filter((participant) => participant.gift_status === "ready").length,
      openFeedback: [...this.feedback.values()].filter((feedback) => feedback.status === "open").length,
    };
  }

  // ---- conversation state --------------------------------------------------
  async getUserState(telegramId: number): Promise<UserState | null> {
    const state = this.states.get(telegramId);
    return state ? { ...state } : null;
  }

  async setUserState(
    telegramId: number,
    state: UserStateName | null,
    activeRoomId: string | null,
    targetUserId: number | null = null,
    activeFeedbackId: string | null = null,
  ): Promise<void> {
    if (state === null) {
      this.states.delete(telegramId);
      return;
    }
    this.states.set(telegramId, {
      telegram_id: telegramId,
      state,
      active_room_id: activeRoomId,
      target_user_id: targetUserId,
      active_feedback_id: activeFeedbackId,
      updated_at: new Date().toISOString(),
    });
  }

  async clearUserStatesForRoom(roomId: string): Promise<void> {
    for (const [telegramId, state] of this.states) {
      if (state.active_room_id === roomId) {
        this.states.delete(telegramId);
      }
    }
  }
}
