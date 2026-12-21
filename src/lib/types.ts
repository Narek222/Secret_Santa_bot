/**
 * Domain types shared by the bot, the data store and the Telegram layer.
 */

export type RoomStatus = "waiting" | "matched";

export type UserStateName =
  | "AWAITING_BUDGET"
  | "AWAITING_WISHLIST"
  | "AWAITING_ANON_MSG_TO_RECIPIENT"
  | "AWAITING_ANON_MSG_TO_SANTA";

export interface Room {
  id: string;
  code: string;
  creator_id: number;
  budget: string | null;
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
