import { describe, expect, it } from "vitest";

import { SecretSantaBot } from "@/lib/bot";
import {
  generateGiftIdeas,
  getLocalGiftIdeas,
  parseBudgetTier,
} from "@/lib/gift-advisor";
import {
  THANK_YOU_PROMPT_TEXT,
  THANK_YOU_SENT_TEXT,
  THANK_YOU_SKIPPED_TEXT,
  buildThankYouNoteToSanta,
} from "@/lib/messages";
import { parseCallbackData } from "@/lib/parsing";
import type { Room } from "@/lib/types";
import { THANK_YOU_NOTE_VALIDATION_ERROR } from "@/lib/validators";

import { FakeMessenger } from "./helpers/fake-messenger";
import { InMemoryBotStore } from "./helpers/memory-store";
import {
  callbackPress,
  keyboardActions,
  privateText,
  type TestUser,
} from "./helpers/updates";

const BOT_USERNAME = "SecretSantaTestBot";
const BUDGET = "5,000 - 10,000 դրամ";

const ANI: TestUser = { id: 1001, first_name: "Անի", last_name: "Պետրոսյան", username: "ani_p" };
const KAREN: TestUser = { id: 1002, first_name: "Կարեն", last_name: "Հակոբյան", username: "karen_h" };
const MARIAM: TestUser = { id: 1003, first_name: "Մարիամ", last_name: "Սարգսյան" };

function createBot(): { bot: SecretSantaBot; store: InMemoryBotStore; messenger: FakeMessenger } {
  const store = new InMemoryBotStore();
  const messenger = new FakeMessenger();
  const bot = new SecretSantaBot({ store, messenger, botUsername: BOT_USERNAME });
  return { bot, store, messenger };
}

function lastRoom(store: InMemoryBotStore): Room {
  const room = store.allRooms().at(-1);
  if (!room) {
    throw new Error("Expected a room");
  }
  return room;
}

async function setupMatchedRoom() {
  const { bot, store, messenger } = createBot();
  await bot.handleUpdate(callbackPress(ANI, "create_room"));
  const room = lastRoom(store);
  await bot.handleUpdate(privateText(ANI, BUDGET));
  await bot.handleUpdate(callbackPress(ANI, "skip_event_date"));
  await bot.handleUpdate(privateText(ANI, "Գիրք և սուրճ"));
  await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));
  await bot.handleUpdate(privateText(KAREN, "Շարֆ"));
  await bot.handleUpdate(privateText(MARIAM, `/start room_${room.code}`));
  await bot.handleUpdate(privateText(MARIAM, "Բաժակ"));
  await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));
  messenger.clear();
  return { bot, store, messenger, room };
}

async function findSantaAndRecipient(
  store: InMemoryBotStore,
  roomId: string,
  recipientTelegramId: number,
) {
  const participants = await store.listParticipants(roomId);
  const santa = participants.find(
    (participant) => participant.target_telegram_id === recipientTelegramId,
  );
  const recipient = participants.find(
    (participant) => participant.telegram_id === recipientTelegramId,
  );
  if (!santa || !recipient) {
    throw new Error("Expected a Santa and recipient pair");
  }
  return { santa, recipient };
}

async function withoutLlmKeys<T>(run: () => Promise<T>): Promise<T> {
  const previousOpenAi = process.env.OPENAI_API_KEY;
  const previousGemini = process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    return await run();
  } finally {
    if (previousOpenAi === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = previousOpenAi;
    }
    if (previousGemini === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = previousGemini;
    }
  }
}

describe("v1 polish callback parsing", () => {
  it("parses gift ideas, confirm received and skip thank-you callbacks", () => {
    const roomId = "3f1c2a4b-5d6e-4f70-8a9b-0c1d2e3f4a5b";
    expect(parseCallbackData(`gift_ideas_${roomId}`)).toEqual({
      type: "gift_ideas",
      roomId,
    });
    expect(parseCallbackData(`confirm_received_${roomId}`)).toEqual({
      type: "confirm_received",
      roomId,
    });
    expect(parseCallbackData("skip_thank_you")).toEqual({ type: "skip_thank_you" });
  });
});

describe("smart gift advisor", () => {
  it("always returns three distinct Armenian ideas and respects the anti-wishlist", () => {
    const ideas = getLocalGiftIdeas({
      wishlist: "Գիրք, սուրճ, սեղանի խաղ",
      antiWishlist: "սուրճ, խաղ",
      budget: "20,000 դրամ",
    });

    expect(ideas).toHaveLength(3);
    expect(new Set(ideas).size).toBe(3);
    for (const idea of ideas) {
      expect(idea.toLowerCase()).not.toContain("սուրճ");
      expect(idea.toLowerCase()).not.toContain("խաղ");
    }
    expect(
      ideas.some((idea) => idea.toLowerCase().includes("գիրք") || idea.toLowerCase().includes("գրք")),
    ).toBe(true);
  });

  it("adapts ideas to the parsed budget tier", () => {
    expect(parseBudgetTier("2,000 դրամ")).toBe("low");
    expect(parseBudgetTier("5,000 - 10,000 դրամ")).toBe("medium");
    expect(parseBudgetTier("25,000 դրամ")).toBe("high");

    const low = getLocalGiftIdeas({ wishlist: "սուրճ", budget: "2,000 դրամ" });
    const high = getLocalGiftIdeas({ wishlist: "սուրճ", budget: "25,000 դրամ" });
    expect(low).not.toEqual(high);
  });

  it("falls back to the local engine without API keys", async () => {
    await withoutLlmKeys(async () => {
      const ideas = await generateGiftIdeas({
        wishlist: "Գիրք",
        antiWishlist: "օծանելիք",
        budget: BUDGET,
      });
      expect(ideas).toHaveLength(3);
      expect(ideas.join(" ")).not.toContain("օծանելիք");
    });
  });
});

describe("/about showcase", () => {
  it("answers /about with the Armenian showcase and feedback button", async () => {
    const { bot, messenger } = createBot();

    await bot.handleUpdate(privateText(ANI, "/about"));

    const reply = messenger.lastMessageTo(ANI.id);
    expect(reply?.text).toContain("SecretSantaArmenia");
    expect(reply?.text).toContain("Constrained Derangement");
    expect(reply?.text).toContain("QR Հրավեր Cards");
    expect(reply?.text).toContain("Digital Greeting Cards");
    expect(reply?.text).toContain("Anonymous Q&A");
    expect(reply?.text).toContain("💬 Հարցեր և առաջարկներ");
    expect(keyboardActions(reply?.keyboard)).toEqual(["start_feedback"]);
  });
});

describe("gift ideas button", () => {
  it("sends three AI/fallback gift ideas with a repeat button", async () => {
    await withoutLlmKeys(async () => {
      const { bot, store, messenger, room } = await setupMatchedRoom();

      const press = callbackPress(KAREN, `gift_ideas_${room.id}`);
      await bot.handleUpdate(press);

      const santa = await store.getParticipant(room.id, KAREN.id);
      const recipient = await store.getParticipant(
        room.id,
        santa?.target_telegram_id as number,
      );

      const ideasMessage = messenger.lastMessageTo(KAREN.id);
      expect(ideasMessage?.text).toContain(
        "💡 <b>Նվերի 3 գաղափար քո ստացողի համար</b>",
      );
      expect(ideasMessage?.text).toContain(recipient?.full_name ?? "");
      expect(ideasMessage?.text).toMatch(/\n1\. /);
      expect(ideasMessage?.text).toMatch(/\n2\. /);
      expect(ideasMessage?.text).toMatch(/\n3\. /);
      expect(keyboardActions(ideasMessage?.keyboard)).toEqual([
        `gift_ideas_${room.id}`,
      ]);
    });
  });
});

describe("gift received confirmation and thank-you note", () => {
  it("shows the confirm button only after Santa is ready and forwards the note", async () => {
    const { bot, store, messenger, room } = await setupMatchedRoom();
    const { santa } = await findSantaAndRecipient(store, room.id, ANI.id);
    const santaUser: TestUser = {
      id: santa.telegram_id,
      first_name: santa.full_name.split(" ")[0] ?? "Սանտա",
    };

    // Before the Santa is ready, the recipient's card has no confirmation button.
    await bot.handleUpdate(callbackPress(ANI, `view_room_${room.id}`, { messageId: 300 }));
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).not.toContain(
      `confirm_received_${room.id}`,
    );

    await bot.handleUpdate(callbackPress(santaUser, `gift_ready_${room.id}`));
    expect(keyboardActions(messenger.lastMessageTo(ANI.id)?.keyboard)).toEqual([
      `confirm_received_${room.id}`,
    ]);
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `view_room_${room.id}`, { messageId: 301 }));
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toContain(
      `confirm_received_${room.id}`,
    );

    messenger.clear();
    await bot.handleUpdate(
      callbackPress(ANI, `confirm_received_${room.id}`, { messageId: 301 }),
    );

    expect((await store.getParticipant(room.id, ANI.id))?.gift_received).toBe(true);
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_THANK_YOU_NOTE",
      active_room_id: room.id,
      target_user_id: santa.telegram_id,
    });
    const editedCard = messenger.lastEdited();
    expect(editedCard?.text).toContain("🎉 Նվերի ստացումը հաստատված է։");
    expect(keyboardActions(editedCard?.keyboard)).not.toContain(
      `confirm_received_${room.id}`,
    );

    const prompt = messenger.lastMessageTo(ANI.id);
    expect(prompt?.text).toBe(THANK_YOU_PROMPT_TEXT);
    expect(prompt?.text).toBe(
      "🥳 Շնորհավորում ենք։ Գրեք կարճ անանուն շնորհակալական խոսք Ձեր Գաղտնի Սանտային (կամ սեղմեք «Բաց թողնել»)․",
    );
    expect(keyboardActions(prompt?.keyboard)).toEqual(["skip_thank_you"]);

    // Invalid notes are rejected and keep the state.
    messenger.clear();
    await bot.handleUpdate(privateText(ANI, "շ"));
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_THANK_YOU_NOTE",
    });
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(THANK_YOU_NOTE_VALIDATION_ERROR);
    expect(keyboardActions(messenger.lastMessageTo(ANI.id)?.keyboard)).toEqual([
      "skip_thank_you",
    ]);

    // A valid note is forwarded to Santa in the exact HTML format.
    messenger.clear();
    await bot.handleUpdate(privateText(ANI, "  Շատ շնորհակալություն, <3  "));
    expect(await store.getUserState(ANI.id)).toBeNull();
    const noteMessage = messenger.lastMessageTo(santa.telegram_id);
    expect(noteMessage?.text).toBe(
      buildThankYouNoteToSanta({ room, note: "Շատ շնորհակալություն, <3" }),
    );
    expect(noteMessage?.text).toBe(
      `💝 <b>Շնորհակալական նամակ քո ստացողից (Խաղ #${room.code})․</b>\n\n<blockquote>Շատ շնորհակալություն, &lt;3</blockquote>`,
    );
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(THANK_YOU_SENT_TEXT);
  });

  it("lets the recipient skip the thank-you note", async () => {
    const { bot, store, messenger, room } = await setupMatchedRoom();
    const { santa } = await findSantaAndRecipient(store, room.id, MARIAM.id);
    const santaUser: TestUser = {
      id: santa.telegram_id,
      first_name: santa.full_name.split(" ")[0] ?? "Սանտա",
    };
    await bot.handleUpdate(callbackPress(santaUser, `gift_ready_${room.id}`));
    await bot.handleUpdate(callbackPress(MARIAM, `confirm_received_${room.id}`));
    messenger.clear();

    await bot.handleUpdate(
      callbackPress(MARIAM, "skip_thank_you", { messageId: 450 }),
    );

    expect(await store.getUserState(MARIAM.id)).toBeNull();
    expect(messenger.lastEdited()).toMatchObject({
      chatId: MARIAM.id,
      messageId: 450,
      text: THANK_YOU_SKIPPED_TEXT,
    });
    // Nothing is forwarded to Santa when the note is skipped.
    expect(messenger.sent.some((message) => message.chatId === santa.telegram_id)).toBe(false);
  });
});
