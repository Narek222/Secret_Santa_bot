import { describe, expect, it } from "vitest";

import { buildConstrainedAssignments, NoValidAssignmentsError } from "@/lib/derangement";
import { SecretSantaBot } from "@/lib/bot";
import { ALERTS } from "@/lib/messages";

import { FakeMessenger } from "./helpers/fake-messenger";
import { InMemoryBotStore } from "./helpers/memory-store";
import {
  callbackIdOf,
  callbackPress,
  keyboardActions,
  privateText,
  type TestUser,
} from "./helpers/updates";

const CREATOR: TestUser = { id: 1001, first_name: "Անի", username: "ani" };
const KAREN: TestUser = { id: 1002, first_name: "Կարեն", username: "karen" };
const MARIAM: TestUser = { id: 1003, first_name: "Մարիամ", username: "mariam" };
const DAVID: TestUser = { id: 1004, first_name: "Դավիթ", username: "david" };

async function setupFour(): Promise<{
  bot: SecretSantaBot;
  store: InMemoryBotStore;
  messenger: FakeMessenger;
  roomId: string;
}> {
  const store = new InMemoryBotStore();
  const messenger = new FakeMessenger();
  const bot = new SecretSantaBot({ store, messenger, botUsername: "TestBot" });
  await bot.handleUpdate(privateText(CREATOR, "/start"));
  await bot.handleUpdate(callbackPress(CREATOR, "create_room"));
  const room = store.allRooms()[0]!;
  await bot.handleUpdate(privateText(CREATOR, "5000"));
  await bot.handleUpdate(callbackPress(CREATOR, "skip_event_date"));
  await bot.handleUpdate(privateText(CREATOR, "book"));
  for (const member of [KAREN, MARIAM, DAVID]) {
    await bot.handleUpdate(privateText(member, `/start room_${room.code}`));
    await bot.handleUpdate(privateText(member, "gift"));
  }
  messenger.clear();
  return { bot, store, messenger, roomId: room.id };
}

describe("constrained derangement", () => {
  it("never assigns excluded pairs in either direction", () => {
    const participants = [1, 2, 3, 4].map((id) => ({ id }));
    const excluded = new Set(["1:2", "3:4"]);
    for (let trial = 0; trial < 100; trial += 1) {
      const assignments = buildConstrainedAssignments(participants, {
        getKey: (p) => p.id,
        isExcluded: (a, b) => {
          const key = Number(a) < Number(b) ? `${a}:${b}` : `${b}:${a}`;
          return excluded.has(key);
        },
      });
      expect(assignments).toHaveLength(4);
      expect(new Set(assignments.map((a) => a.receiver.id)).size).toBe(4);
      for (const { giver, receiver } of assignments) {
        expect(giver.id).not.toBe(receiver.id);
        const key = giver.id < receiver.id ? `${giver.id}:${receiver.id}` : `${receiver.id}:${giver.id}`;
        expect(excluded.has(key)).toBe(false);
      }
    }
  });

  it("throws when constraints make a matching impossible", () => {
    const participants = [1, 2, 3].map((id) => ({ id }));
    expect(() =>
      buildConstrainedAssignments(participants, {
        getKey: (p) => p.id,
        isExcluded: (a, b) =>
          (Number(a) === 1 && Number(b) === 2) || (Number(a) === 2 && Number(b) === 1),
      }),
    ).toThrow(NoValidAssignmentsError);
  });
});

describe("bot exclusion flow", () => {
  it("lists, adds, counts and deletes exclusions via creator callbacks", async () => {
    const { bot, store, messenger, roomId } = await setupFour();

    await bot.handleUpdate(callbackPress(CREATOR, `exclusions_${roomId}`, { messageId: 10 }));
    expect(messenger.lastEdited()?.text).toContain("⛔ <b>Բացառությունների կանոններ</b>");
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toContain(`add_excl_step1_${roomId}`);

    await bot.handleUpdate(
      callbackPress(CREATOR, `add_excl_step1_${roomId}`, { messageId: 10 }),
    );
    expect(messenger.lastEdited()?.text).toBe("Ընտրեք առաջին մասնակցին․");

    await bot.handleUpdate(
      callbackPress(CREATOR, `add_excl_step2_${roomId}_${CREATOR.id}`, { messageId: 10 }),
    );
    expect(messenger.lastEdited()?.text).toContain("Ընտրեք երկրորդ մասնակցին");
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toContain(
      `save_excl_${roomId}_${CREATOR.id}_${KAREN.id}`,
    );

    const saveUpdate = callbackPress(
      CREATOR,
      `save_excl_${roomId}_${CREATOR.id}_${KAREN.id}`,
      { messageId: 10 },
    );
    await bot.handleUpdate(saveUpdate);
    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(saveUpdate),
      text: "✅ Բացառությունը ավելացվեց",
    });
    expect(store.allExclusions()).toHaveLength(1);
    expect(store.allExclusions()[0]?.user_a_telegram_id).toBe(CREATOR.id);
    expect(store.allExclusions()[0]?.user_b_telegram_id).toBe(KAREN.id);

    const exclusionId = store.allExclusions()[0]!.id;
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toContain(`del_excl_${exclusionId}`);
    expect(messenger.lastEdited()?.keyboard).toMatchObject({
      inline_keyboard: expect.arrayContaining([
        [
          {
            text: "🗑 Անի ↔️ Կարեն",
            callback_data: `del_excl_${exclusionId}`,
          },
        ],
      ]),
    });

    await bot.handleUpdate(callbackPress(CREATOR, `view_room_${roomId}`, { messageId: 11 }));
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toContain(`exclusions_${roomId}`);
    expect(messenger.lastEdited()?.keyboard).toMatchObject({
      inline_keyboard: expect.arrayContaining([
        [
          {
            text: "⛔ Բացառություններ (1)",
            callback_data: `exclusions_${roomId}`,
          },
        ],
      ]),
    });

    const deleteUpdate = callbackPress(CREATOR, `del_excl_${exclusionId}`, { messageId: 12 });
    await bot.handleUpdate(deleteUpdate);
    expect(store.allExclusions()).toHaveLength(0);
    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(deleteUpdate),
      text: "✅ Բացառությունը հեռացվեց",
    });
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).not.toContain(
      `del_excl_${exclusionId}`,
    );
  });

  it("shows the Armenian alert and keeps the room waiting when exclusions are impossible", async () => {
    const { bot, store, messenger, roomId } = await setupFour();
    await store.addExclusion(roomId, CREATOR.id, KAREN.id);
    await store.addExclusion(roomId, MARIAM.id, DAVID.id);
    // 4 participants with two disjoint excluded pairs is actually possible
    // (1->3, 2->4, 3->2, 4->1), so use 3 participants for impossibility.
    await store.removeParticipant(roomId, DAVID.id);
    await store.addExclusion(roomId, CREATOR.id, KAREN.id);

    messenger.clear();
    const drawUpdate = callbackPress(CREATOR, `draw_${roomId}`);
    await bot.handleUpdate(drawUpdate);
    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(drawUpdate),
      text: ALERTS.IMPOSSIBLE_EXCLUSIONS,
      showAlert: true,
    });
    expect((await store.getRoomById(roomId))?.status).toBe("waiting");
    expect(store.allParticipants().every((p) => p.target_telegram_id === null)).toBe(true);
  });
});
