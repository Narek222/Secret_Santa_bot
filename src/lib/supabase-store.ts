import type { SupabaseClient } from "@supabase/supabase-js";

import {
  DuplicateRoomCodeError,
  type AssignmentUpdate,
  type BotStore,
  type CreateFeedbackInput,
  type CreateRoomInput,
  type NewParticipantInput,
} from "./store";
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

/** How many participant updates are sent to Supabase in parallel. */
const ASSIGNMENT_WRITE_CHUNK_SIZE = 10;

interface PostgrestErrorLike {
  message: string;
  code?: string;
  details?: string;
}

function fail(context: string, error: PostgrestErrorLike | null): never {
  const detail = error
    ? `${error.message}${error.code ? ` (code ${error.code})` : ""}`
    : "no data returned";
  throw new Error(`[supabase-store] ${context} failed: ${detail}`);
}

/**
 * Supabase/PostgreSQL implementation of {@link BotStore}.
 */
export class SupabaseBotStore implements BotStore {
  private readonly db: SupabaseClient;

  constructor(db: SupabaseClient) {
    this.db = db;
  }

  // ---- rooms ---------------------------------------------------------------

  async createRoom({ code, creatorId }: CreateRoomInput): Promise<Room> {
    const { data, error } = await this.db
      .from("rooms")
      .insert({ code, creator_id: creatorId })
      .select("*")
      .single();

    if (error) {
      // 23505 = unique_violation (rooms.code is unique).
      if (error.code === "23505") {
        throw new DuplicateRoomCodeError(code);
      }
      fail("createRoom", error);
    }
    if (!data) {
      fail("createRoom", null);
    }
    return data as Room;
  }

  async getRoomById(roomId: string): Promise<Room | null> {
    const { data, error } = await this.db.from("rooms").select("*").eq("id", roomId).maybeSingle();
    if (error) {
      fail("getRoomById", error);
    }
    return (data as Room | null) ?? null;
  }

  async getRoomByCode(code: string): Promise<Room | null> {
    const { data, error } = await this.db.from("rooms").select("*").eq("code", code).maybeSingle();
    if (error) {
      fail("getRoomByCode", error);
    }
    return (data as Room | null) ?? null;
  }

  async listUserRooms(telegramId: number): Promise<Room[]> {
    const [createdResult, membershipResult] = await Promise.all([
      this.db
        .from("rooms")
        .select("*")
        .eq("creator_id", telegramId)
        .order("created_at", { ascending: false }),
      this.db.from("participants").select("room_id").eq("telegram_id", telegramId),
    ]);

    if (createdResult.error) {
      fail("listUserRooms(created)", createdResult.error);
    }
    if (membershipResult.error) {
      fail("listUserRooms(memberships)", membershipResult.error);
    }

    const roomsById = new Map<string, Room>();
    for (const room of (createdResult.data as Room[] | null) ?? []) {
      roomsById.set(room.id, room);
    }

    const joinedRoomIds = [
      ...new Set(
        ((membershipResult.data as Array<{ room_id: string }> | null) ?? []).map((row) => row.room_id),
      ),
    ].filter((roomId) => !roomsById.has(roomId));

    if (joinedRoomIds.length > 0) {
      const joinedResult = await this.db.from("rooms").select("*").in("id", joinedRoomIds);
      if (joinedResult.error) {
        fail("listUserRooms(joined)", joinedResult.error);
      }
      for (const room of (joinedResult.data as Room[] | null) ?? []) {
        roomsById.set(room.id, room);
      }
    }

    return [...roomsById.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async updateRoom(
    roomId: string,
    patch: { budget?: string; event_date?: string | null; status?: RoomStatus },
  ): Promise<void> {
    const { error } = await this.db.from("rooms").update(patch).eq("id", roomId);
    if (error) {
      fail("updateRoom", error);
    }
  }

  async deleteRoom(roomId: string): Promise<void> {
    const { error } = await this.db.from("rooms").delete().eq("id", roomId);
    if (error) {
      fail("deleteRoom", error);
    }
  }

  async claimRoomForDraw(roomId: string): Promise<boolean> {
    const { data, error } = await this.db
      .from("rooms")
      .update({ status: "matched" })
      .eq("id", roomId)
      .eq("status", "waiting")
      .select("id");

    if (error) {
      fail("claimRoomForDraw", error);
    }
    return Array.isArray(data) && data.length > 0;
  }

  async releaseRoomDrawClaim(roomId: string): Promise<void> {
    const { error } = await this.db
      .from("rooms")
      .update({ status: "waiting" })
      .eq("id", roomId)
      .eq("status", "matched");
    if (error) {
      fail("releaseRoomDrawClaim", error);
    }
  }

  // ---- participants --------------------------------------------------------

  async addParticipant({ roomId, telegramId, fullName, username }: NewParticipantInput): Promise<void> {
    const { error } = await this.db.from("participants").upsert(
      {
        room_id: roomId,
        telegram_id: telegramId,
        full_name: fullName,
        username,
      },
      { onConflict: "room_id,telegram_id", ignoreDuplicates: true },
    );
    if (error) {
      fail("addParticipant", error);
    }
  }

  async getParticipant(roomId: string, telegramId: number): Promise<Participant | null> {
    const { data, error } = await this.db
      .from("participants")
      .select("*")
      .eq("room_id", roomId)
      .eq("telegram_id", telegramId)
      .maybeSingle();
    if (error) {
      fail("getParticipant", error);
    }
    return (data as Participant | null) ?? null;
  }

  async listParticipants(roomId: string): Promise<Participant[]> {
    const { data, error } = await this.db
      .from("participants")
      .select("*")
      .eq("room_id", roomId)
      .order("joined_at", { ascending: true })
      .order("id", { ascending: true });
    if (error) {
      fail("listParticipants", error);
    }
    return (data as Participant[] | null) ?? [];
  }

  async countParticipants(roomId: string): Promise<number> {
    const { count, error } = await this.db
      .from("participants")
      .select("id", { count: "exact", head: true })
      .eq("room_id", roomId);
    if (error) {
      fail("countParticipants", error);
    }
    if (count === null) {
      fail("countParticipants", null);
    }
    return count;
  }

  async removeParticipant(roomId: string, telegramId: number): Promise<void> {
    const { error } = await this.db
      .from("participants")
      .delete()
      .eq("room_id", roomId)
      .eq("telegram_id", telegramId);
    if (error) {
      fail("removeParticipant", error);
    }

    // Drop exclusions that referenced the removed participant.
    const { error: exclusionsError } = await this.db
      .from("room_exclusions")
      .delete()
      .eq("room_id", roomId)
      .or(`user_a_telegram_id.eq.${telegramId},user_b_telegram_id.eq.${telegramId}`);
    if (exclusionsError) {
      fail("removeParticipant(exclusions)", exclusionsError);
    }
  }

  async updateWishlist(roomId: string, telegramId: number, wishlist: string): Promise<void> {
    const { error } = await this.db
      .from("participants")
      .update({ wishlist })
      .eq("room_id", roomId)
      .eq("telegram_id", telegramId);
    if (error) {
      fail("updateWishlist", error);
    }
  }

  async updateAntiWishlist(roomId: string, telegramId: number, antiWishlist: string): Promise<void> {
    const { error } = await this.db
      .from("participants")
      .update({ anti_wishlist: antiWishlist })
      .eq("room_id", roomId)
      .eq("telegram_id", telegramId);
    if (error) {
      fail("updateAntiWishlist", error);
    }
  }

  async updateGiftStatus(
    roomId: string,
    telegramId: number,
    giftStatus: GiftStatus,
  ): Promise<void> {
    const { error } = await this.db
      .from("participants")
      .update({ gift_status: giftStatus })
      .eq("room_id", roomId)
      .eq("telegram_id", telegramId);
    if (error) {
      fail("updateGiftStatus", error);
    }
  }

  async updateGiftReceived(
    roomId: string,
    telegramId: number,
    giftReceived: boolean,
  ): Promise<void> {
    const { error } = await this.db
      .from("participants")
      .update({ gift_received: giftReceived })
      .eq("room_id", roomId)
      .eq("telegram_id", telegramId);
    if (error) {
      fail("updateGiftReceived", error);
    }
  }

  async saveAssignments(roomId: string, assignments: readonly AssignmentUpdate[]): Promise<void> {
    for (let i = 0; i < assignments.length; i += ASSIGNMENT_WRITE_CHUNK_SIZE) {
      const chunk = assignments.slice(i, i + ASSIGNMENT_WRITE_CHUNK_SIZE);
      const results = await Promise.all(
        chunk.map((assignment) =>
          this.db
            .from("participants")
            .update({ target_telegram_id: assignment.targetTelegramId })
            .eq("room_id", roomId)
            .eq("telegram_id", assignment.telegramId),
        ),
      );
      const failed = results.find((result) => result.error);
      if (failed?.error) {
        fail("saveAssignments", failed.error);
      }
    }
  }

  async clearAssignments(roomId: string): Promise<void> {
    const { error } = await this.db
      .from("participants")
      .update({ target_telegram_id: null })
      .eq("room_id", roomId);
    if (error) {
      fail("clearAssignments", error);
    }
  }

  // ---- exclusions ----------------------------------------------------------

  async listExclusions(roomId: string): Promise<RoomExclusion[]> {
    const { data, error } = await this.db
      .from("room_exclusions")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true });
    if (error) {
      fail("listExclusions", error);
    }
    return (data as RoomExclusion[] | null) ?? [];
  }

  async getExclusionById(exclusionId: string): Promise<RoomExclusion | null> {
    const { data, error } = await this.db
      .from("room_exclusions")
      .select("*")
      .eq("id", exclusionId)
      .maybeSingle();
    if (error) {
      fail("getExclusionById", error);
    }
    return (data as RoomExclusion | null) ?? null;
  }

  async addExclusion(
    roomId: string,
    userATelegramId: number,
    userBTelegramId: number,
  ): Promise<void> {
    const userA = Math.min(userATelegramId, userBTelegramId);
    const userB = Math.max(userATelegramId, userBTelegramId);
    const { error } = await this.db.from("room_exclusions").upsert(
      {
        room_id: roomId,
        user_a_telegram_id: userA,
        user_b_telegram_id: userB,
      },
      { onConflict: "room_id,user_a_telegram_id,user_b_telegram_id", ignoreDuplicates: true },
    );
    if (error) {
      fail("addExclusion", error);
    }
  }

  async removeExclusion(roomId: string, exclusionId: string): Promise<void> {
    const { error } = await this.db
      .from("room_exclusions")
      .delete()
      .eq("room_id", roomId)
      .eq("id", exclusionId);
    if (error) {
      fail("removeExclusion", error);
    }
  }

  // ---- feedback -------------------------------------------------------------

  async createFeedback({
    senderTelegramId,
    senderName,
    senderUsername,
    message,
  }: CreateFeedbackInput): Promise<FeedbackMessage> {
    const { data, error } = await this.db
      .from("feedback_messages")
      .insert({
        sender_telegram_id: senderTelegramId,
        sender_name: senderName,
        sender_username: senderUsername,
        message,
      })
      .select("*")
      .single();
    if (error) {
      fail("createFeedback", error);
    }
    if (!data) {
      fail("createFeedback", null);
    }
    return data as FeedbackMessage;
  }

  async getFeedbackById(feedbackId: string): Promise<FeedbackMessage | null> {
    const { data, error } = await this.db
      .from("feedback_messages")
      .select("*")
      .eq("id", feedbackId)
      .maybeSingle();
    if (error) {
      fail("getFeedbackById", error);
    }
    return (data as FeedbackMessage | null) ?? null;
  }

  async updateFeedbackReply(feedbackId: string, adminReply: string): Promise<void> {
    const { error } = await this.db
      .from("feedback_messages")
      .update({ admin_reply: adminReply, status: "replied" })
      .eq("id", feedbackId);
    if (error) {
      fail("updateFeedbackReply", error);
    }
  }

  async listOpenFeedback(limit = 5): Promise<FeedbackMessage[]> {
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    const { data, error } = await this.db
      .from("feedback_messages")
      .select("*")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (error) {
      fail("listOpenFeedback", error);
    }
    return (data as FeedbackMessage[] | null) ?? [];
  }

  // ---- admin analytics -----------------------------------------------------

  async getAdminStats(): Promise<AdminStats> {
    const [
      totalRoomsResult,
      waitingRoomsResult,
      matchedRoomsResult,
      revealedRoomsResult,
      totalParticipantsResult,
      readyGiftsResult,
      openFeedbackResult,
      uniqueUsersResult,
    ] = await Promise.all([
      this.db.from("rooms").select("id", { count: "exact", head: true }),
      this.db.from("rooms").select("id", { count: "exact", head: true }).eq("status", "waiting"),
      this.db.from("rooms").select("id", { count: "exact", head: true }).eq("status", "matched"),
      this.db.from("rooms").select("id", { count: "exact", head: true }).eq("status", "revealed"),
      this.db.from("participants").select("id", { count: "exact", head: true }),
      this.db
        .from("participants")
        .select("id", { count: "exact", head: true })
        .eq("gift_status", "ready"),
      this.db.from("feedback_messages").select("id", { count: "exact", head: true }).eq("status", "open"),
      this.db.from("participants").select("telegram_id"),
    ]);

    const results = [
      ["getAdminStats(rooms)", totalRoomsResult],
      ["getAdminStats(rooms waiting)", waitingRoomsResult],
      ["getAdminStats(rooms matched)", matchedRoomsResult],
      ["getAdminStats(rooms revealed)", revealedRoomsResult],
      ["getAdminStats(participants)", totalParticipantsResult],
      ["getAdminStats(ready gifts)", readyGiftsResult],
      ["getAdminStats(open feedback)", openFeedbackResult],
      ["getAdminStats(unique users)", uniqueUsersResult],
    ] as const;
    for (const [context, result] of results) {
      if (result.error) {
        fail(context, result.error);
      }
    }

    const uniqueUsers = new Set(
      ((uniqueUsersResult.data as Array<{ telegram_id: number }> | null) ?? []).map(
        (row) => row.telegram_id,
      ),
    ).size;

    return {
      totalRooms: totalRoomsResult.count ?? 0,
      waitingRooms: waitingRoomsResult.count ?? 0,
      matchedRooms: matchedRoomsResult.count ?? 0,
      revealedRooms: revealedRoomsResult.count ?? 0,
      totalParticipants: totalParticipantsResult.count ?? 0,
      uniqueTelegramUsers: uniqueUsers,
      readyGifts: readyGiftsResult.count ?? 0,
      openFeedback: openFeedbackResult.count ?? 0,
    };
  }

  // ---- conversation state --------------------------------------------------

  async getUserState(telegramId: number): Promise<UserState | null> {
    const { data, error } = await this.db
      .from("user_states")
      .select("*")
      .eq("telegram_id", telegramId)
      .maybeSingle();
    if (error) {
      fail("getUserState", error);
    }
    return (data as UserState | null) ?? null;
  }

  async setUserState(
    telegramId: number,
    state: UserStateName | null,
    activeRoomId: string | null,
    targetUserId: number | null = null,
    activeFeedbackId: string | null = null,
  ): Promise<void> {
    if (state === null) {
      const { error } = await this.db.from("user_states").delete().eq("telegram_id", telegramId);
      if (error) {
        fail("setUserState(clear)", error);
      }
      return;
    }

    const { error } = await this.db.from("user_states").upsert(
      {
        telegram_id: telegramId,
        state,
        active_room_id: activeRoomId,
        target_user_id: targetUserId,
        active_feedback_id: activeFeedbackId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "telegram_id" },
    );
    if (error) {
      fail("setUserState", error);
    }
  }

  async clearUserStatesForRoom(roomId: string): Promise<void> {
    const { error } = await this.db.from("user_states").delete().eq("active_room_id", roomId);
    if (error) {
      fail("clearUserStatesForRoom", error);
    }
  }
}
