import { describe, expect, it } from "vitest";

import {
  parseCallbackData,
  parseCommand,
  parseStartPayload,
  runWithConcurrency,
} from "@/lib/parsing";

const ROOM_ID = "3f1c2a4b-5d6e-4f70-8a9b-0c1d2e3f4a5b";

describe("parseCommand", () => {
  it("parses commands with and without arguments", () => {
    expect(parseCommand("/start")).toEqual({ command: "start", mention: null, args: "" });
    expect(parseCommand("  /start room_ABC123  ")).toEqual({
      command: "start",
      mention: null,
      args: "room_ABC123",
    });
    expect(parseCommand("/HELP")).toEqual({ command: "help", mention: null, args: "" });
  });

  it("parses bot mentions", () => {
    expect(parseCommand("/start@SecretSantaBot room_K7M2QX")).toEqual({
      command: "start",
      mention: "secretsantabot",
      args: "room_K7M2QX",
    });
  });

  it("keeps multi-line arguments", () => {
    expect(parseCommand("/start first\nsecond")).toEqual({
      command: "start",
      mention: null,
      args: "first\nsecond",
    });
  });

  it("returns null for non-commands", () => {
    expect(parseCommand("hello")).toBeNull();
    expect(parseCommand("")).toBeNull();
    expect(parseCommand("/")).toBeNull();
    expect(parseCommand("/start!")).toBeNull();
  });
});

describe("parseStartPayload", () => {
  it("detects an empty payload", () => {
    expect(parseStartPayload("")).toEqual({ kind: "none" });
    expect(parseStartPayload("   ")).toEqual({ kind: "none" });
  });

  it("extracts and normalizes room codes", () => {
    expect(parseStartPayload("room_k7m2qx")).toEqual({ kind: "room", code: "K7M2QX" });
    expect(parseStartPayload("ROOM_K7M2QX")).toEqual({ kind: "room", code: "K7M2QX" });
  });

  it("keeps malformed room payloads as room codes so the bot can answer 'not found'", () => {
    expect(parseStartPayload("room_")).toEqual({ kind: "room", code: "" });
    expect(parseStartPayload("room_abc")).toEqual({ kind: "room", code: "ABC" });
  });

  it("marks anything else as unknown", () => {
    expect(parseStartPayload("promo2026")).toEqual({ kind: "unknown", raw: "promo2026" });
  });
});

describe("parseCallbackData", () => {
  it("parses every supported action", () => {
    expect(parseCallbackData("create_room")).toEqual({ type: "create_room" });
    expect(parseCallbackData(`draw_${ROOM_ID}`)).toEqual({ type: "draw", roomId: ROOM_ID });
    expect(parseCallbackData(`edit_wishlist_${ROOM_ID}`)).toEqual({
      type: "edit_wishlist",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`participants_${ROOM_ID}`)).toEqual({
      type: "participants",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`back_${ROOM_ID}`)).toEqual({ type: "back", roomId: ROOM_ID });
    expect(parseCallbackData(`view_room_${ROOM_ID}`)).toEqual({
      type: "view_room",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`manage_users_${ROOM_ID}`)).toEqual({
      type: "manage_users",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`kick_${ROOM_ID}_12345`)).toEqual({
      type: "remove_participant",
      roomId: ROOM_ID,
      telegramId: 12345,
    });
    expect(parseCallbackData(`rmuser_${ROOM_ID}_12345`)).toEqual({
      type: "remove_participant",
      roomId: ROOM_ID,
      telegramId: 12345,
    });
    expect(parseCallbackData(`confirm_delete_room_${ROOM_ID}`)).toEqual({
      type: "confirm_delete_room",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`delete_room_${ROOM_ID}`)).toEqual({
      type: "delete_room",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`leave_room_${ROOM_ID}`)).toEqual({
      type: "leave_room",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`edit_anti_wishlist_${ROOM_ID}`)).toEqual({
      type: "edit_anti_wishlist",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData("skip_event_date")).toEqual({ type: "skip_event_date" });
    expect(parseCallbackData(`gift_ready_${ROOM_ID}`)).toEqual({
      type: "gift_ready",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`gift_reset_${ROOM_ID}`)).toEqual({
      type: "gift_reset",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`quick_q_${ROOM_ID}_color`)).toEqual({
      type: "quick_question",
      roomId: ROOM_ID,
      topic: "color",
    });
    expect(parseCallbackData(`quick_q_${ROOM_ID}_hobby`)).toEqual({
      type: "quick_question",
      roomId: ROOM_ID,
      topic: "hobby",
    });
    expect(parseCallbackData(`confirm_reveal_${ROOM_ID}`)).toEqual({
      type: "confirm_reveal",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`reveal_santas_${ROOM_ID}`)).toEqual({
      type: "reveal_santas",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData("cancel_state")).toEqual({ type: "cancel_state" });
    expect(parseCallbackData("cancel_anon")).toEqual({ type: "cancel_anon" });
    expect(parseCallbackData(`qr_invite_${ROOM_ID}`)).toEqual({
      type: "qr_invite",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`nudge_unready_${ROOM_ID}`)).toEqual({
      type: "nudge_unready",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData(`make_card_${ROOM_ID}`)).toEqual({
      type: "make_card",
      roomId: ROOM_ID,
    });
    expect(parseCallbackData("admin_stats")).toEqual({ type: "admin_stats" });
    expect(parseCallbackData("admin_open_feedback")).toEqual({ type: "admin_open_feedback" });
    expect(parseCallbackData("delete_msg")).toEqual({ type: "delete_msg" });
  });

  it("rejects unknown actions and malformed room ids", () => {
    expect(parseCallbackData("")).toEqual({ type: "unknown" });
    expect(parseCallbackData("draw_")).toEqual({ type: "unknown" });
    expect(parseCallbackData("draw_not-a-uuid")).toEqual({ type: "unknown" });
    expect(parseCallbackData(`draw_${ROOM_ID}; DROP TABLE rooms`)).toEqual({ type: "unknown" });
    expect(parseCallbackData(`unknown_${ROOM_ID}`)).toEqual({ type: "unknown" });
    expect(parseCallbackData(`quick_q_${ROOM_ID}_unknown`)).toEqual({ type: "unknown" });
    expect(parseCallbackData("quick_q_not-a-uuid_color")).toEqual({ type: "unknown" });
    expect(parseCallbackData(`nudge_unready_${ROOM_ID}_extra`)).toEqual({ type: "unknown" });
    expect(parseCallbackData("make_card_not-a-uuid")).toEqual({ type: "unknown" });
  });

  it("keeps all callback payloads within Telegram's 64-byte limit", () => {
    const payloads = [
      "create_room",
      `draw_${ROOM_ID}`,
      `edit_wishlist_${ROOM_ID}`,
      `participants_${ROOM_ID}`,
      `back_${ROOM_ID}`,
      `view_room_${ROOM_ID}`,
      `manage_users_${ROOM_ID}`,
      `kick_${ROOM_ID}_1234567890`,
      `confirm_delete_room_${ROOM_ID}`,
      `delete_room_${ROOM_ID}`,
      `leave_room_${ROOM_ID}`,
      `qr_invite_${ROOM_ID}`,
      `nudge_unready_${ROOM_ID}`,
      `make_card_${ROOM_ID}`,
      "admin_stats",
      "admin_open_feedback",
      `edit_anti_wishlist_${ROOM_ID}`,
      `gift_ready_${ROOM_ID}`,
      `gift_reset_${ROOM_ID}`,
      `quick_q_${ROOM_ID}_sweets`,
      `confirm_reveal_${ROOM_ID}`,
      `reveal_santas_${ROOM_ID}`,
      "delete_msg",
    ];
    for (const payload of payloads) {
      expect(Buffer.byteLength(payload, "utf8")).toBeLessThanOrEqual(64);
    }
  });
});

describe("runWithConcurrency", () => {
  it("preserves order and never exceeds the concurrency limit", async () => {
    let active = 0;
    let peak = 0;

    const results = await runWithConcurrency([1, 2, 3, 4, 5, 6, 7, 8], 3, async (item) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return item * 10;
    });

    expect(results).toEqual([10, 20, 30, 40, 50, 60, 70, 80]);
    expect(peak).toBeLessThanOrEqual(3);
    expect(peak).toBeGreaterThan(1);
  });

  it("handles empty input and propagates errors", async () => {
    await expect(runWithConcurrency([], 2, async () => 1)).resolves.toEqual([]);
    await expect(
      runWithConcurrency([1, 2], 2, async (item) => {
        if (item === 2) {
          throw new Error("boom");
        }
        return item;
      }),
    ).rejects.toThrow("boom");
  });
});
