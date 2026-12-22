/**
 * Domain types shared by the bot, the data store and the Telegram layer.
 */

export type RoomStatus = "waiting" | "matched" | "revealed";

export type GiftStatus = "preparing" | "ready";

export type QuickQuestionTopic = "color" | "sweets" | "size" | "hobby";

export type UserStateName =
  | "AWAITING_BUDGET"
  | "AWAITING_EVENT_DATE"
  | "AWAITING_WISHLIST"
  | "AWAITING_ANTI_WISHLIST"
  | "AWAITING_ANON_MSG_TO_RECIPIENT"
  | "AWAITING_ANON_MSG_TO_SANTA";

export interface Room {
  id: string;
  code: string;
  creator_id: number;
  budget: string | null;
  event_date: string | null;
  status: RoomStatus;
  created_at: string;
}

export interface Participant {
  id: string;
  room_id: string;
  telegram_id: number;
  full_name: string;
  username: string | null;
  wishlist: string | null;
  anti_wishlist: string | null;
  gift_status: GiftStatus;
  target_telegram_id: number | null;
  joined_at: string;
}

export interface UserState {
  telegram_id: number;
  state: UserStateName | null;
  active_room_id: string | null;
  /** Telegram ID of the user currently receiving an anonymous message (if any). */
  target_user_id: number | null;
  updated_at: string;
}

/**
 * A mutual exclusion between two participants of a room.
 * Stored normalized as min(telegram_id), max(telegram_id) so the pair is unique.
 */
export interface RoomExclusion {
  id: string;
  room_id: string;
  user_a_telegram_id: number;
  user_b_telegram_id: number;
  created_at: string;
}
