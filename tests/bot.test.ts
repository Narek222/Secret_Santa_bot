import { describe, expect, it, vi } from "vitest";

import { SecretSantaBot } from "@/lib/bot";
import { DuplicateRoomCodeError } from "@/lib/store";
import {
  ALERTS,
  CANCEL_ANON_TEXT,
  CANCEL_BUDGET_TEXT,
  CANCEL_NOTHING_TEXT,
  CANCEL_WISHLIST_TEXT,
  DRAW_FAILED_ROLLBACK_TEXT,
  FEEDBACK_PROMPT_TEXT,
  GENERIC_ERROR_TEXT,
  NON_TEXT_MESSAGE_TEXT,
  UNKNOWN_COMMAND_TEXT,
  WISHLIST_ROOM_MISSING_TEXT,
  buildGameAlreadyStartedText,
  buildHowToPlayText,
} from "@/lib/messages";
import {
  BUDGET_VALIDATION_ERROR,
  WISHLIST_VALIDATION_ERROR,
} from "@/lib/validators";
import type { Room } from "@/lib/types";

import { FakeMessenger } from "./helpers/fake-messenger";
import { InMemoryBotStore } from "./helpers/memory-store";
import {
  callbackIdOf,
  callbackPress,
  groupText,
  keyboardActions,
  privateNonText,
  privateText,
  type TestUser,
} from "./helpers/updates";

const BOT_USERNAME = "SecretSantaTestBot";
const BUDGET = "5,000 - 10,000 դրամ";

const ANI: TestUser = { id: 1001, first_name: "Անի", last_name: "Պետրոսյան", username: "ani_p" };
const KAREN: TestUser = { id: 1002, first_name: "Կարեն", last_name: "Հակոբյան", username: "karen_h" };
const MARIAM: TestUser = { id: 1003, first_name: "Մարիամ", last_name: "Սարգսյան" };

const ANI_WISHLIST = "Գիրք ֆանտաստիկա ժանրից և տաք շարֆ";
const KAREN_WISHLIST = "Խոհանոցային գոգնոց";
const MARIAM_WISHLIST = "Նոթատետր և գրիչներ";

import type { OutgoingKeyboard } from "@/lib/telegram";

function inlineRows(keyboard: OutgoingKeyboard | undefined) {
  return keyboard && "inline_keyboard" in keyboard ? keyboard.inline_keyboard : [];
}

function createBot(): { bot: SecretSantaBot; store: InMemoryBotStore; messenger: FakeMessenger } {
  const store = new InMemoryBotStore();
  const messenger = new FakeMessenger();
  const bot = new SecretSantaBot({ store, messenger, botUsername: BOT_USERNAME });
  return { bot, store, messenger };
}

function lastRoom(store: InMemoryBotStore): Room {
  const room = store.allRooms().at(-1);
  if (!room) {
    throw new Error("Expected a room to exist");
  }
  return room;
}

/** Taps "🎅 Ստեղծել նոր խաղ" (or sends /start + tap on a fresh bot). */
async function createRoomAs(
  bot: SecretSantaBot,
  store: InMemoryBotStore,
  creator: TestUser = ANI,
): Promise<Room> {
  await bot.handleUpdate(privateText(creator, "/start"));
  await bot.handleUpdate(callbackPress(creator, "create_room"));
  return lastRoom(store);
}

async function finishCreatorSetup(bot: SecretSantaBot): Promise<void> {
  await bot.handleUpdate(privateText(ANI, BUDGET));
  await bot.handleUpdate(callbackPress(ANI, "skip_event_date"));
  await bot.handleUpdate(privateText(ANI, ANI_WISHLIST));
}

async function joinAndSubmitWishlist(
  bot: SecretSantaBot,
  user: TestUser,
  code: string,
  wishlist: string,
): Promise<void> {
  await bot.handleUpdate(privateText(user, `/start room_${code}`));
  await bot.handleUpdate(privateText(user, wishlist));
}

async function setupThreeParticipantRoom(): Promise<{
  bot: SecretSantaBot;
  store: InMemoryBotStore;
  messenger: FakeMessenger;
  room: Room;
}> {
  const { bot, store, messenger } = createBot();
  const room = await createRoomAs(bot, store);
  await finishCreatorSetup(bot);
  await joinAndSubmitWishlist(bot, KAREN, room.code, KAREN_WISHLIST);
  await joinAndSubmitWishlist(bot, MARIAM, room.code, MARIAM_WISHLIST);
  return { bot, store, messenger, room };
}

function assignmentMessages(messenger: FakeMessenger) {
  return messenger.sent.filter((message) => message.text.includes("🎁 Դուք նվեր եք ընտրում՝"));
}

describe("/start and room creation", () => {
  it("sends the welcome banner with inline quick-start and persistent main menu for a plain /start", async () => {
    const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    try {
      const { bot, messenger, store } = createBot();

      await bot.handleUpdate(privateText(ANI, "/start"));

      const photo = messenger.photos[0];
      expect(photo?.chatId).toBe(ANI.id);
      expect(photo?.photo).toBe("https://example.com/api/welcome");
      expect(photo?.caption).toContain("🎅 <b>Բարի գալուստ «Գաղտնի Սանտա»</b>");
      expect(photo?.caption).toContain("Ստեղծիր խաղի սենյակ, հրավիրիր ընկերներիդ QR կոդով կամ հղումով");
      expect(photo?.caption).toContain("👇 Ընտրիր գործողությունը ստորև․");
      expect(photo?.keyboard).toEqual({
        inline_keyboard: [
          [
            { text: "🎅 Ստեղծել նոր խաղ", callback_data: "create_room" },
            { text: "🎮 Իմ խաղերը", callback_data: "my_games" },
          ],
        ],
      });

      const message = messenger.sent[0];
      expect(message?.chatId).toBe(ANI.id);
      expect(message?.keyboard).toEqual({
        keyboard: [
          [{ text: "🎅 Ստեղծել նոր խաղ" }, { text: "🎮 Իմ խաղերը" }],
          [{ text: "ℹ️ Ինչպես խաղալ" }, { text: "💬 Հարցեր և առաջարկներ" }],
        ],
        resize_keyboard: true,
        is_persistent: true,
      });
      expect(store.allRooms()).toHaveLength(0);
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
      }
    }
  });

  it("treats an unknown /start payload like a plain /start", async () => {
    const { bot, messenger } = createBot();

    await bot.handleUpdate(privateText(ANI, "/start some_promo"));

    expect(messenger.photos[0]?.photo).toMatch(/\/api\/welcome$/);
    expect(messenger.photos[0]?.caption).toContain("Բարի գալուստ «Գաղտնի Սանտա»");
    expect(messenger.photos[0]?.keyboard).toMatchObject({
      inline_keyboard: [
        [
          { text: "🎅 Ստեղծել նոր խաղ", callback_data: "create_room" },
          { text: "🎮 Իմ խաղերը", callback_data: "my_games" },
        ],
      ],
    });
    expect(messenger.sent[0]?.keyboard).toMatchObject({
      resize_keyboard: true,
      is_persistent: true,
    });
  });

  it("falls back to sendMessage when the welcome banner photo fails", async () => {
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { bot, messenger, store } = createBot();
    vi.spyOn(messenger, "sendPhoto").mockRejectedValueOnce(new Error("photo rejected"));

    await bot.handleUpdate(privateText(ANI, "/start"));

    expect(messenger.photos).toHaveLength(0);
    expect(messenger.sent[0]?.text).toContain("Բարի գալուստ «Գաղտնի Սանտա»");
    expect(messenger.sent[0]?.keyboard).toMatchObject({
      inline_keyboard: [
        [
          { text: "🎅 Ստեղծել նոր խաղ", callback_data: "create_room" },
          { text: "🎮 Իմ խաղերը", callback_data: "my_games" },
        ],
      ],
    });
    expect(messenger.sent[1]?.keyboard).toMatchObject({
      resize_keyboard: true,
      is_persistent: true,
    });
    expect(store.allRooms()).toHaveLength(0);
    consoleWarn.mockRestore();
  });

  it("creates a room, adds the creator as participant and asks for the budget", async () => {
    const { bot, store, messenger } = createBot();

    const createUpdate = callbackPress(ANI, "create_room");
    await bot.handleUpdate(createUpdate);

    // Callback is acknowledged without an alert.
    expect(messenger.answers[0]).toEqual({ callbackQueryId: callbackIdOf(createUpdate) });

    const room = lastRoom(store);
    expect(room.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(room.creator_id).toBe(ANI.id);
    expect(room.status).toBe("waiting");
    expect(room.budget).toBeNull();

    const participant = await store.getParticipant(room.id, ANI.id);
    expect(participant).toMatchObject({
      full_name: "Անի Պետրոսյան",
      username: "ani_p",
      wishlist: null,
      target_telegram_id: null,
    });

    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_BUDGET",
      active_room_id: room.id,
    });

    const prompt = messenger.lastMessageTo(ANI.id);
    expect(prompt?.text).toContain("🎉 Նոր խաղը ստեղծված է։");
    expect(prompt?.text).toContain("Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)։");
  });

  it("resumes the pending draft when create_room is pressed twice", async () => {
    const { bot, store, messenger } = createBot();

    await bot.handleUpdate(callbackPress(ANI, "create_room"));
    const firstRoom = lastRoom(store);
    await bot.handleUpdate(callbackPress(ANI, "create_room"));

    expect(store.allRooms()).toHaveLength(1);
    expect(lastRoom(store).id).toBe(firstRoom.id);
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("դեռ սպասում է բյուջեի նշմանը");
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Նշեք նվերի բյուջեն");
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_BUDGET",
      active_room_id: firstRoom.id,
    });
  });

  it("retries with a new code when the generated room code already exists", async () => {
    const { bot, store } = createBot();
    store.failCreateRoomTimes = 2;
    store.failCreateRoomWith = new DuplicateRoomCodeError("AAAAAA");

    await bot.handleUpdate(callbackPress(ANI, "create_room"));

    expect(store.failCreateRoomTimes).toBe(0);
    expect(store.allRooms()).toHaveLength(1);
  });

  it("reports a generic error and leaves no room behind when room creation keeps failing", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { bot, store, messenger } = createBot();
    store.failCreateRoomTimes = 10;
    store.failCreateRoomWith = new DuplicateRoomCodeError("AAAAAA");

    const update = callbackPress(ANI, "create_room");
    await expect(bot.handleUpdate(update)).resolves.toBeUndefined();

    expect(store.allRooms()).toHaveLength(0);
    expect(await store.getUserState(ANI.id)).toBeNull();
    expect(messenger.answers.some((answer) => answer.showAlert && answer.text === GENERIC_ERROR_TEXT)).toBe(true);
    expect(messenger.sent.some((message) => message.text === GENERIC_ERROR_TEXT)).toBe(true);
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("budget and wishlist input handling", () => {
  it("validates the budget, saves it and then asks for the wishlist", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);

    // Whitespace only: rejected, state kept.
    await bot.handleUpdate(privateText(ANI, "   "));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(BUDGET_VALIDATION_ERROR);
    expect((await store.getRoomById(room.id))?.budget).toBeNull();
    expect((await store.getUserState(ANI.id))?.state).toBe("AWAITING_BUDGET");

    // Too long / without digits: rejected, state kept.
    await bot.handleUpdate(privateText(ANI, "x".repeat(41)));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(BUDGET_VALIDATION_ERROR);
    expect((await store.getRoomById(room.id))?.budget).toBeNull();
    expect((await store.getUserState(ANI.id))?.state).toBe("AWAITING_BUDGET");

    // Valid budget: saved, state moves to AWAITING_EVENT_DATE.
    await bot.handleUpdate(privateText(ANI, "  5,000 \n -  10,000   դրամ "));
    expect((await store.getRoomById(room.id))?.budget).toBe(BUDGET);
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_EVENT_DATE",
      active_room_id: room.id,
    });
    const datePrompt = messenger.lastMessageTo(ANI.id);
    expect(datePrompt?.text).toContain("✅ Բյուջեն պահպանված է՝ <b>5,000 - 10,000 դրամ</b>");
    expect(datePrompt?.text).toContain("Միջոցառման օրը");
    expect(inlineRows(datePrompt?.keyboard)).toEqual([
      [{ text: "⏭ Բաց թողնել", callback_data: "skip_event_date" }],
    ]);

    // Skipping the event date moves on to the wishlist.
    await bot.handleUpdate(callbackPress(ANI, "skip_event_date"));
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_WISHLIST",
      active_room_id: room.id,
    });
    const prompt = messenger.lastMessageTo(ANI.id);
    expect(prompt?.text).toContain("✅ Բյուջեն պահպանված է՝ <b>5,000 - 10,000 դրամ</b>");
    expect(prompt?.text).toContain("Հիմա գրեք Ձեր նվերի ցանկությունները");
  });

  it("saves the optional event date and shows it on the room card", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await bot.handleUpdate(privateText(ANI, BUDGET));

    await bot.handleUpdate(privateText(ANI, "  Դեկտեմբերի 30, 19:00  "));
    expect((await store.getRoomById(room.id))?.event_date).toBe("Դեկտեմբերի 30, 19:00");
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_WISHLIST",
      active_room_id: room.id,
    });
    const prompt = messenger.lastMessageTo(ANI.id);
    expect(prompt?.text).toContain("Դեկտեմբերի 30, 19:00");
    expect(prompt?.text).toContain("Հիմա գրեք Ձեր նվերի ցանկությունները");

    await bot.handleUpdate(privateText(ANI, ANI_WISHLIST));
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("📅 Միջոցառման օրը՝ Դեկտեմբերի 30, 19:00");
  });

  it("validates the wishlist length and saves the trimmed wishlist", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await bot.handleUpdate(privateText(ANI, BUDGET));
    await bot.handleUpdate(callbackPress(ANI, "skip_event_date"));

    await bot.handleUpdate(privateText(ANI, " \n "));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(WISHLIST_VALIDATION_ERROR);
    expect((await store.getUserState(ANI.id))?.state).toBe("AWAITING_WISHLIST");

    await bot.handleUpdate(privateText(ANI, "ա".repeat(501)));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(WISHLIST_VALIDATION_ERROR);
    expect((await store.getParticipant(room.id, ANI.id))?.wishlist).toBeNull();
    expect((await store.getUserState(ANI.id))?.state).toBe("AWAITING_WISHLIST");

    await bot.handleUpdate(privateText(ANI, `  ${ANI_WISHLIST}\n\nԵվ բաժակ  `));
    expect((await store.getParticipant(room.id, ANI.id))?.wishlist).toBe(
      `${ANI_WISHLIST}\n\nԵվ բաժակ`,
    );
    expect(await store.getUserState(ANI.id)).toBeNull();
  });

  it("recovers when a budget is sent after the room started or the room is gone", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);

    // Simulate the room having been matched in the meantime.
    await store.updateRoom(room.id, { status: "matched" });
    await bot.handleUpdate(privateText(ANI, BUDGET));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(buildGameAlreadyStartedText());
    expect(await store.getUserState(ANI.id)).toBeNull();
    expect((await store.getRoomById(room.id))?.budget).toBeNull();

    // Wishlist input whose room no longer exists.
    await store.setUserState(ANI.id, "AWAITING_WISHLIST", null);
    await bot.handleUpdate(privateText(ANI, "ինչ-որ ցանկություն"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(WISHLIST_ROOM_MISSING_TEXT);
    expect(await store.getUserState(ANI.id)).toBeNull();
  });
});

describe("deep-link joining", () => {
  it("adds a new participant, shows the budget and asks for the wishlist", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    messenger.clear();

    // Payload is case-insensitive; Telegram delivers it after "/start ".
    await bot.handleUpdate(privateText(KAREN, `/start room_${room.code.toLowerCase()}`));

    const participant = await store.getParticipant(room.id, KAREN.id);
    expect(participant).toMatchObject({
      full_name: "Կարեն Հակոբյան",
      username: "karen_h",
      wishlist: null,
    });
    expect(await store.getUserState(KAREN.id)).toMatchObject({
      state: "AWAITING_WISHLIST",
      active_room_id: room.id,
    });
    const prompt = messenger.lastMessageTo(KAREN.id);
    expect(prompt?.text).toContain("Դուք հաջողությամբ միացել եք խաղին։");
    expect(prompt?.text).toContain(`💰 Բյուջե՝ <b>${BUDGET}</b>`);
    expect(prompt?.text).toContain("Գրեք Ձեր նվերի ցանկությունները");
  });

  it("does not duplicate an existing participant and handles reopening the link", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);

    await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));
    messenger.clear();

    // Second tap on the same invite link before submitting a wishlist.
    await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));
    expect(messenger.lastMessageTo(KAREN.id)?.text).toContain("Դուք արդեն միացած եք այս խաղին։");
    expect(await store.countParticipants(room.id)).toBe(2);
    expect((await store.getUserState(KAREN.id))?.state).toBe("AWAITING_WISHLIST");

    // Submitting the wishlist sends the room card.
    await bot.handleUpdate(privateText(KAREN, KAREN_WISHLIST));
    const card = messenger.lastMessageTo(KAREN.id);
    expect(card?.text).toContain("✅ Ձեր ցանկությունը պահպանված է։");
    expect(card?.text).toContain(`https://t.me/${BOT_USERNAME}?start=room_${room.code}`);
    expect(keyboardActions(card?.keyboard)).toEqual([
      expect.stringContaining("https://t.me/share/url?url="),
      `qr_invite_${room.id}`,
      `edit_wishlist_${room.id}`,
      `participants_${room.id}`,
      `edit_anti_wishlist_${room.id}`,
      `leave_room_${room.id}`,
      `view_room_${room.id}`,
    ]);
    const rows = "inline_keyboard" in (card?.keyboard ?? {})
      ? (card?.keyboard as { inline_keyboard: Array<Array<{ text: string }>> }).inline_keyboard
      : [];
    expect(rows.map((row) => row.map((button) => button.text))).toEqual([
      ["📤 Կիսվել հղումով", "📲 QR Հրավեր"],
      ["✏️ Փոխել ցանկությունը", "👥 Մասնակիցներ (2)"],
      ["🚫 Ինչ չնվիրել"],
      ["🚪 Դուրս գալ խաղից", "🔄 Թարմացնել"],
    ]);

    // Start editing, then reopen the invite link: edit mode is dropped and the card is shown.
    await bot.handleUpdate(callbackPress(KAREN, `edit_wishlist_${room.id}`));
    expect((await store.getUserState(KAREN.id))?.state).toBe("AWAITING_WISHLIST");
    messenger.clear();

    await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));
    const reopened = messenger.lastMessageTo(KAREN.id);
    expect(reopened?.text).toContain("🎄 Ձեր խաղի քարտը");
    expect(reopened?.text).toContain(KAREN_WISHLIST);
    expect(reopened?.text).not.toContain("Գրեք Ձեր նվերի ցանկությունները");
    expect(await store.getUserState(KAREN.id)).toBeNull();
    expect(await store.countParticipants(room.id)).toBe(2);
  });

  it("asks the creator for the budget again if they open their own link before entering it", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    messenger.clear();

    await bot.handleUpdate(privateText(ANI, `/start room_${room.code}`));

    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("դեռ սպասում է բյուջեի նշմանը");
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Նշեք նվերի բյուջեն");
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_BUDGET",
      active_room_id: room.id,
    });
    expect((await store.getRoomById(room.id))?.budget).toBeNull();
  });

  it("answers with a friendly not-found message for unknown or malformed codes", async () => {
    const { bot, messenger, store } = createBot();

    for (const payload of ["room_ZZZZZZ", "room_", "room_ABC"]) {
      messenger.clear();
      await bot.handleUpdate(privateText(KAREN, `/start ${payload}`));
      const reply = messenger.lastMessageTo(KAREN.id);
      expect(reply?.text).toContain("Ցավոք, այս հղումով խաղ չի գտնվել։");
      expect(keyboardActions(reply?.keyboard)).toEqual(["create_room", "my_games"]);
    }
    expect(store.allParticipants()).toHaveLength(0);
  });

  it("refuses to join a room that has already been matched", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    await store.updateRoom(room.id, { status: "matched" });
    messenger.clear();

    await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));

    const reply = messenger.lastMessageTo(KAREN.id);
    expect(reply?.text).toContain("Այս խաղն արդեն մեկնարկել է");
    expect(reply?.text).toContain("Այլևս հնարավոր չէ միանալ դրան։");
    expect(await store.getParticipant(room.id, KAREN.id)).toBeNull();
    expect(await store.getUserState(KAREN.id)).toBeNull();
  });
});

describe("editing wishlist, participants list and /cancel", () => {
  it("edits the wishlist and confirms with the updated card", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    messenger.clear();

    const editUpdate = callbackPress(ANI, `edit_wishlist_${room.id}`, { messageId: 321 });
    await bot.handleUpdate(editUpdate);
    expect(messenger.answers[0]).toEqual({ callbackQueryId: callbackIdOf(editUpdate) });
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_WISHLIST",
      active_room_id: room.id,
    });
    const prompt = messenger.lastMessageTo(ANI.id);
    expect(prompt?.text).toContain("✏️ Ցանկության փոփոխում");
    expect(prompt?.text).toContain(ANI_WISHLIST);
    expect(prompt?.text).toContain("կփոխարինի նախորդին");

    const newWishlist = "Հեծանիվ և ջերմ բաճկոն";
    await bot.handleUpdate(privateText(ANI, newWishlist));

    expect((await store.getParticipant(room.id, ANI.id))?.wishlist).toBe(newWishlist);
    expect(await store.getUserState(ANI.id)).toBeNull();
    const card = messenger.lastMessageTo(ANI.id);
    expect(card?.text).toContain("✅ Ձեր նոր ցանկությունը պահպանված է։");
    expect(card?.text).toContain(newWishlist);
    expect(keyboardActions(card?.keyboard)).toContain(`draw_${room.id}`);
  });

  it("rejects edit requests from non-participants and allows matched participants to update their wishlist", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    messenger.clear();

    const nonParticipantUpdate = callbackPress(KAREN, `edit_wishlist_${room.id}`);
    await bot.handleUpdate(nonParticipantUpdate);
    expect(messenger.lastAnswer()).toMatchObject({
      text: ALERTS.NOT_PARTICIPANT,
      showAlert: true,
    });

    await store.updateRoom(room.id, { status: "matched" });
    await bot.handleUpdate(callbackPress(ANI, `edit_wishlist_${room.id}`));
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_WISHLIST",
      active_room_id: room.id,
    });
    const updatedWishlist = "Ջերմ վերմակ";
    await bot.handleUpdate(privateText(ANI, updatedWishlist));
    expect((await store.getParticipant(room.id, ANI.id))?.wishlist).toBe(updatedWishlist);
  });

  it("shows the participants list with statuses and returns to the card with the back button", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    await joinAndSubmitWishlist(bot, KAREN, room.code, KAREN_WISHLIST);
    await bot.handleUpdate(privateText(MARIAM, `/start room_${room.code}`)); // joined, no wishlist yet
    messenger.clear();

    const listUpdate = callbackPress(ANI, `participants_${room.id}`, { messageId: 555 });
    await bot.handleUpdate(listUpdate);
    expect(messenger.answers[0]).toEqual({ callbackQueryId: callbackIdOf(listUpdate) });

    const list = messenger.lastEdited();
    expect(list).toMatchObject({ chatId: ANI.id, messageId: 555 });
    expect(list?.text).toContain("👥 Խաղի մասնակիցները (3)");
    expect(list?.text).toContain("1. Անի Պետրոսյան (Դուք) ✅");
    expect(list?.text).toContain("2. Կարեն Հակոբյան (@karen_h) ✅");
    expect(list?.text).toContain("3. Մարիամ Սարգսյան ⏳");
    expect(list?.text).toContain("✅ — ցանկությունը նշված է");
    expect(keyboardActions(list?.keyboard)).toEqual([`back_${room.id}`]);

    await bot.handleUpdate(callbackPress(ANI, `back_${room.id}`, { messageId: 555 }));
    const card = messenger.lastEdited();
    expect(card).toMatchObject({ chatId: ANI.id, messageId: 555 });
    expect(card?.text).toContain("🎄 Ձեր խաղի քարտը");
    expect(card?.text).toContain(`https://t.me/${BOT_USERNAME}?start=room_${room.code}`);
    expect(keyboardActions(card?.keyboard)).toEqual([
      expect.stringContaining("https://t.me/share/url?url="),
      `qr_invite_${room.id}`,
      `edit_wishlist_${room.id}`,
      `participants_${room.id}`,
      `edit_anti_wishlist_${room.id}`,
      `view_room_${room.id}`,
      `exclusions_${room.id}`,
      `draw_${room.id}`,
      `manage_users_${room.id}`,
      `confirm_delete_room_${room.id}`,
    ]);

    // A non-creator sees the same list, but their card has no draw or creator controls.
    await bot.handleUpdate(callbackPress(KAREN, `participants_${room.id}`, { messageId: 777 }));
    expect(messenger.lastEdited()?.text).toContain("1. Անի Պետրոսյան (@ani_p) ✅");
    expect(messenger.lastEdited()?.text).toContain("2. Կարեն Հակոբյան (Դուք) ✅");
    await bot.handleUpdate(callbackPress(KAREN, `back_${room.id}`, { messageId: 777 }));
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toEqual([
      expect.stringContaining("https://t.me/share/url?url="),
      `qr_invite_${room.id}`,
      `edit_wishlist_${room.id}`,
      `participants_${room.id}`,
      `edit_anti_wishlist_${room.id}`,
      `leave_room_${room.id}`,
      `view_room_${room.id}`,
    ]);
  });

  it("answers unknown rooms and non-participants on list/back callbacks with alerts", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    const unknownRoomId = "11111111-2222-4333-8444-555555555555";

    await bot.handleUpdate(callbackPress(ANI, `participants_${unknownRoomId}`));
    expect(messenger.lastAnswer()).toMatchObject({ text: ALERTS.ROOM_NOT_FOUND, showAlert: true });

    await bot.handleUpdate(callbackPress(ANI, `back_${unknownRoomId}`));
    expect(messenger.lastAnswer()).toMatchObject({ text: ALERTS.ROOM_NOT_FOUND, showAlert: true });

    await bot.handleUpdate(callbackPress(KAREN, `participants_${room.id}`));
    expect(messenger.lastAnswer()).toMatchObject({ text: ALERTS.NOT_PARTICIPANT, showAlert: true });

    await bot.handleUpdate(callbackPress(KAREN, `back_${room.id}`));
    expect(messenger.lastAnswer()).toMatchObject({ text: ALERTS.NOT_PARTICIPANT, showAlert: true });
  });

  it("/cancel removes a draft room while waiting for the budget and clears the state", async () => {
    const { bot, store, messenger } = createBot();
    await createRoomAs(bot, store);
    expect(store.allRooms()).toHaveLength(1);

    await bot.handleUpdate(privateText(ANI, "/cancel"));
    expect(store.allRooms()).toHaveLength(0);
    expect(await store.getUserState(ANI.id)).toBeNull();
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(CANCEL_BUDGET_TEXT);

    await bot.handleUpdate(privateText(ANI, "/cancel"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(CANCEL_NOTHING_TEXT);
  });

  it("/cancel during wishlist entry keeps the old wishlist and clears the state", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    await bot.handleUpdate(callbackPress(ANI, `edit_wishlist_${room.id}`));
    messenger.clear();

    await bot.handleUpdate(privateText(ANI, "/cancel"));

    expect(await store.getUserState(ANI.id)).toBeNull();
    expect((await store.getParticipant(room.id, ANI.id))?.wishlist).toBe(ANI_WISHLIST);
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(CANCEL_WISHLIST_TEXT);
  });
});

describe("drawing pairs", () => {
  it("requires at least 3 participants and answers with the exact Armenian alert", async () => {
    const { bot, store, messenger } = createBot();
    const room = await createRoomAs(bot, store);
    await finishCreatorSetup(bot);
    await joinAndSubmitWishlist(bot, KAREN, room.code, KAREN_WISHLIST);
    messenger.clear();

    const drawUpdate = callbackPress(ANI, `draw_${room.id}`);
    await bot.handleUpdate(drawUpdate);

    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(drawUpdate),
      text: "Անհրաժեշտ է առնվազն 3 մասնակից",
      showAlert: true,
    });
    expect((await store.getRoomById(room.id))?.status).toBe("waiting");
    expect(store.allParticipants().every((participant) => participant.target_telegram_id === null)).toBe(true);
    expect(messenger.sent).toHaveLength(0);
  });

  it("draws a valid derangement, DMs everyone and notifies the creator", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    messenger.clear();

    const drawUpdate = callbackPress(ANI, `draw_${room.id}`, { messageId: 444 });
    await bot.handleUpdate(drawUpdate);

    // The callback is acknowledged once, without an alert.
    expect(messenger.answers).toEqual([{ callbackQueryId: callbackIdOf(drawUpdate) }]);

    // Room state.
    expect((await store.getRoomById(room.id))?.status).toBe("matched");
    expect(store.allStates()).toHaveLength(0);

    // Assignment validity: permutation, no self-assignment, one single cycle.
    const participants = await store.listParticipants(room.id);
    expect(participants).toHaveLength(3);
    const targets = new Map(participants.map((p) => [p.telegram_id, p.target_telegram_id]));
    for (const participant of participants) {
      expect(participant.target_telegram_id).not.toBeNull();
      expect(participant.target_telegram_id).not.toBe(participant.telegram_id);
      expect(targets.has(participant.target_telegram_id as number)).toBe(true);
    }
    expect(new Set(targets.values()).size).toBe(3);

    let cursor: number = ANI.id;
    const visited: number[] = [];
    for (let step = 0; step < 3; step += 1) {
      cursor = targets.get(cursor) as number;
      visited.push(cursor);
    }
    expect(cursor).toBe(ANI.id);
    expect(new Set(visited).size).toBe(3);

    // Private assignment messages.
    const dms = assignmentMessages(messenger);
    expect(dms).toHaveLength(3);
    expect(new Set(dms.map((dm) => dm.chatId))).toEqual(new Set([ANI.id, KAREN.id, MARIAM.id]));

    for (const giver of participants) {
      const recipient = participants.find((p) => p.telegram_id === giver.target_telegram_id);
      const dm = dms.find((message) => message.chatId === giver.telegram_id);
      expect(recipient).toBeDefined();
      expect(dm?.text).toContain("🎅 Զույգերը բաշխված են։");
      expect(dm?.text).toContain(`<b>${recipient?.full_name}-ին</b>`);
      expect(dm?.text).toContain(`💰 Բյուջե՝ ${BUDGET}`);
      expect(dm?.text).toContain(recipient?.wishlist ?? "");
      if (recipient?.username) {
        expect(dm?.text).toContain(`📱 Թեգը՝ @${recipient.username}`);
      } else {
        expect(dm?.text).not.toContain("📱");
      }
    }

    // Creator's card is refreshed in place and the summary is the last message.
    const editedCard = messenger.lastEdited();
    expect(editedCard).toMatchObject({ chatId: ANI.id, messageId: 444 });
    expect(editedCard?.text).toContain("🎲 Այս խաղի զույգերը բաշխված են։");
    expect(keyboardActions(editedCard?.keyboard)).toEqual([
      `anon_to_recipient_${room.id}`,
      `edit_wishlist_${room.id}`,
      `edit_anti_wishlist_${room.id}`,
      `gift_ready_${room.id}`,
      `gift_ideas_${room.id}`,
      `make_card_${room.id}`,
      `view_room_${room.id}`,
      `nudge_unready_${room.id}`,
      `confirm_reveal_${room.id}`,
      `confirm_delete_room_${room.id}`,
    ]);
    expect(editedCard?.text).toContain("📊 Պատրաստ նվերներ՝ 0/3");

    const summary = messenger.lastMessageTo(ANI.id);
    expect(summary?.text).toContain("🎉 Զույգերը հաջողությամբ բաշխված են։");
    expect(summary?.text).toContain("Բոլոր 3 մասնակիցները ստացել են իրենց զույգի տվյալները։");
  });

  it("only lets the creator draw", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    messenger.clear();

    const drawUpdate = callbackPress(KAREN, `draw_${room.id}`);
    await bot.handleUpdate(drawUpdate);

    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(drawUpdate),
      text: ALERTS.ONLY_CREATOR_CAN_DRAW,
      showAlert: true,
    });
    expect((await store.getRoomById(room.id))?.status).toBe("waiting");
    expect(assignmentMessages(messenger)).toHaveLength(0);
  });

  it("ignores repeated draw requests after the pairs are out", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));
    expect((await store.getRoomById(room.id))?.status).toBe("matched");
    const dmsAfterFirstDraw = assignmentMessages(messenger).length;
    expect(dmsAfterFirstDraw).toBe(3);

    const secondDraw = callbackPress(ANI, `draw_${room.id}`);
    await bot.handleUpdate(secondDraw);

    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(secondDraw),
      text: ALERTS.ALREADY_MATCHED,
      showAlert: true,
    });
    expect(assignmentMessages(messenger)).toHaveLength(3);
  });

  it("reports participants who could not be messaged while still delivering the rest", async () => {
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    messenger.failingChatIds.add(MARIAM.id);
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));

    expect((await store.getRoomById(room.id))?.status).toBe("matched");
    const dms = assignmentMessages(messenger);
    expect(dms).toHaveLength(2);
    expect(dms.some((dm) => dm.chatId === MARIAM.id)).toBe(false);

    const summary = messenger.lastMessageTo(ANI.id);
    expect(summary?.text).toContain("🎉 Զույգերը բաշխված են։");
    expect(summary?.text).toContain("✅ Իրենց զույգի տվյալները ստացել են 2 մասնակից։");
    expect(summary?.text).toContain("⚠️ Չհաջողվեց հաղորդագրություն ուղարկել 1 մասնակցի");
    expect(consoleWarn).toHaveBeenCalled();
  });

  it("rolls the room back to waiting when saving assignments fails, and allows a retry", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    store.failSaveAssignmentsWith = new Error("simulated database failure");
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));

    expect((await store.getRoomById(room.id))?.status).toBe("waiting");
    expect(store.allParticipants().every((p) => p.target_telegram_id === null)).toBe(true);
    expect(assignmentMessages(messenger)).toHaveLength(0);
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(DRAW_FAILED_ROLLBACK_TEXT);
    expect(messenger.answers.some((answer) => answer.showAlert)).toBe(false);
    expect(consoleError).toHaveBeenCalled();

    // Retry succeeds once the database recovers.
    store.failSaveAssignmentsWith = null;
    messenger.clear();
    await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));

    expect((await store.getRoomById(room.id))?.status).toBe("matched");
    expect(assignmentMessages(messenger)).toHaveLength(3);
  });

  it("answers draw callbacks for unknown rooms with an alert", async () => {
    const { bot, messenger } = createBot();
    const update = callbackPress(ANI, "draw_11111111-2222-4333-8444-555555555555");

    await bot.handleUpdate(update);

    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(update),
      text: ALERTS.ROOM_NOT_FOUND,
      showAlert: true,
    });
  });
});

describe("persistent menu, guide and cancel state", () => {
  it("handles the three bottom-menu shortcuts", async () => {
    const { bot, store, messenger } = createBot();

    await bot.handleUpdate(privateText(ANI, "ℹ️ Ինչպես խաղալ"));
    const guide = messenger.lastMessageTo(ANI.id);
    expect(guide?.text).toContain("Ինչպես խաղալ");
    expect(guide?.text).toContain("Ստեղծիր խաղ");
    expect(guide?.text).toContain("Հրավիրիր ընկերներիդ");
    expect(guide?.text).toContain("Բաժանիր զույգերին");
    expect(guide?.text).toContain("Անանուն շփում և Բացիկներ");
    expect(inlineRows(guide?.keyboard)).toEqual([
      [{ text: "🎅 Ստեղծել նոր խաղ", callback_data: "create_room" }],
    ]);

    messenger.clear();
    await bot.handleUpdate(privateText(ANI, "🎮 Իմ խաղերը"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Իմ խաղերը");
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Դուք դեռ ոչ մի խաղի");

    messenger.clear();
    await bot.handleUpdate(privateText(ANI, "🎅 Ստեղծել նոր խաղ"));
    expect(store.allRooms()).toHaveLength(1);
    expect(await store.getUserState(ANI.id)).toMatchObject({ state: "AWAITING_BUDGET" });
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Նշեք նվերի բյուջեն");
    expect(keyboardActions(messenger.lastMessageTo(ANI.id)?.keyboard)).toEqual(["cancel_state"]);
  });

  it("attaches cancel_state to budget and wishlist input prompts and returns to the menu", async () => {
    const { bot, store, messenger } = createBot();

    await bot.handleUpdate(privateText(ANI, "🎅 Ստեղծել նոր խաղ"));
    const draft = lastRoom(store);
    expect(keyboardActions(messenger.lastMessageTo(ANI.id)?.keyboard)).toEqual(["cancel_state"]);

    await bot.handleUpdate(callbackPress(ANI, "cancel_state"));
    expect(await store.getUserState(ANI.id)).toBeNull();
    expect(await store.getRoomById(draft.id)).toBeNull();
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(CANCEL_BUDGET_TEXT);
    expect(messenger.lastMessageTo(ANI.id)?.keyboard).toMatchObject({
      resize_keyboard: true,
      is_persistent: true,
    });

    messenger.clear();
    const room = await createRoomAs(bot, store);
    await bot.handleUpdate(privateText(ANI, BUDGET));
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Միջոցառման օրը");
    expect(keyboardActions(messenger.lastMessageTo(ANI.id)?.keyboard)).toEqual(["skip_event_date"]);
    await bot.handleUpdate(callbackPress(ANI, "skip_event_date"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Նվերի ցանկություն");
    expect(keyboardActions(messenger.lastMessageTo(ANI.id)?.keyboard)).toEqual(["cancel_state"]);

    await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));
    expect(keyboardActions(messenger.lastMessageTo(KAREN.id)?.keyboard)).toEqual(["cancel_state"]);
    await bot.handleUpdate(callbackPress(KAREN, "cancel_state"));
    expect(await store.getUserState(KAREN.id)).toBeNull();
    expect(messenger.lastMessageTo(KAREN.id)?.text).toBe(CANCEL_WISHLIST_TEXT);
    expect(messenger.lastMessageTo(KAREN.id)?.keyboard).toMatchObject({
      resize_keyboard: true,
      is_persistent: true,
    });
  });

  it("cancels anonymous message input with cancel_state", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));
    messenger.clear();

    await bot.handleUpdate(callbackPress(KAREN, `anon_to_recipient_${room.id}`));
    expect(messenger.lastMessageTo(KAREN.id)?.text).toContain("Անանուն հաղորդագրություն ստացողին");
    expect(keyboardActions(messenger.lastMessageTo(KAREN.id)?.keyboard)).toEqual([
      `quick_q_${room.id}_color`,
      `quick_q_${room.id}_sweets`,
      `quick_q_${room.id}_size`,
      `quick_q_${room.id}_hobby`,
      "cancel_state",
    ]);

    await bot.handleUpdate(callbackPress(KAREN, "cancel_state"));
    expect(await store.getUserState(KAREN.id)).toBeNull();
    expect(messenger.lastMessageTo(KAREN.id)?.text).toBe(CANCEL_ANON_TEXT);
    expect(messenger.lastMessageTo(KAREN.id)?.keyboard).toMatchObject({
      resize_keyboard: true,
      is_persistent: true,
    });
  });
});

describe("room management", () => {
  it("lets the creator remove a waiting participant, notifies them and refreshes the list", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    await store.setUserState(KAREN.id, "AWAITING_WISHLIST", room.id);
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `manage_users_${room.id}`, { messageId: 300 }));
    expect(messenger.lastEdited()).toMatchObject({ chatId: ANI.id, messageId: 300 });
    expect(inlineRows(messenger.lastEdited()?.keyboard)).toEqual([
      [{ text: "❌ Հեռացնել՝ Կարեն Հակոբյան", callback_data: `kick_${room.id}_${KAREN.id}` }],
      [{ text: "❌ Հեռացնել՝ Մարիամ Սարգսյան", callback_data: `kick_${room.id}_${MARIAM.id}` }],
    ]);

    // A non-creator cannot remove participants.
    await bot.handleUpdate(callbackPress(KAREN, `kick_${room.id}_${MARIAM.id}`, { messageId: 301 }));
    expect(messenger.lastAnswer()).toMatchObject({
      text: ALERTS.ONLY_CREATOR_CAN_MANAGE,
      showAlert: true,
    });
    expect(await store.getParticipant(room.id, MARIAM.id)).not.toBeNull();

    messenger.clear();
    const kickUpdate = callbackPress(ANI, `kick_${room.id}_${KAREN.id}`, { messageId: 300 });
    await bot.handleUpdate(kickUpdate);

    expect(await store.getParticipant(room.id, KAREN.id)).toBeNull();
    expect(await store.getUserState(KAREN.id)).toBeNull();
    expect(messenger.lastMessageTo(KAREN.id)?.text).toBe(
      `ℹ️ Դուք հեռացվել եք <b>#${room.code}</b> Գաղտնի Սանտա խաղից կազմակերպչի կողմից։`,
    );
    const refreshed = messenger.lastEdited();
    expect(refreshed).toMatchObject({ chatId: ANI.id, messageId: 300 });
    expect(inlineRows(refreshed?.keyboard)).toEqual([
      [{ text: "❌ Հեռացնել՝ Մարիամ Սարգսյան", callback_data: `kick_${room.id}_${MARIAM.id}` }],
    ]);
    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(kickUpdate),
      text: ALERTS.PARTICIPANT_REMOVED,
    });
    expect(messenger.messagesTo(ANI.id)).toHaveLength(0);
  });

  it("confirms and deletes a room, notifying every other participant", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    await store.setUserState(KAREN.id, "AWAITING_ANON_MSG_TO_RECIPIENT", room.id, MARIAM.id);
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `confirm_delete_room_${room.id}`, { messageId: 400 }));
    const confirm = messenger.lastEdited();
    expect(confirm).toMatchObject({ chatId: ANI.id, messageId: 400 });
    expect(confirm?.text).toBe(
      `⚠️ Վստա՞հ եք, որ ցանկանում եք ընդմիշտ ջնջել <b>#${room.code}</b> խաղը։ Բոլոր տվյալները կջնջվեն։`,
    );
    expect(inlineRows(confirm?.keyboard)).toEqual([
      [
        { text: "✅ Այո, ջնջել", callback_data: `delete_room_${room.id}` },
        { text: "🔙 Չեղարկել", callback_data: `view_room_${room.id}` },
      ],
    ]);

    // Non-creators cannot confirm or perform deletion.
    await bot.handleUpdate(callbackPress(KAREN, `confirm_delete_room_${room.id}`));
    expect(messenger.lastAnswer()).toMatchObject({
      text: ALERTS.ONLY_CREATOR_CAN_DELETE,
      showAlert: true,
    });
    await bot.handleUpdate(callbackPress(KAREN, `delete_room_${room.id}`));
    expect(messenger.lastAnswer()).toMatchObject({
      text: ALERTS.ONLY_CREATOR_CAN_DELETE,
      showAlert: true,
    });
    expect(await store.getRoomById(room.id)).not.toBeNull();

    messenger.clear();
    const deleteUpdate = callbackPress(ANI, `delete_room_${room.id}`, { messageId: 400 });
    await bot.handleUpdate(deleteUpdate);

    expect(await store.getRoomById(room.id)).toBeNull();
    expect(store.allParticipants()).toHaveLength(0);
    expect(store.allStates()).toHaveLength(0);
    for (const member of [KAREN, MARIAM]) {
      expect(messenger.lastMessageTo(member.id)?.text).toBe(
        `ℹ️ <b>#${room.code}</b> Գաղտնի Սանտա խաղը ջնջվել է կազմակերպչի կողմից։`,
      );
    }
    expect(messenger.messagesTo(ANI.id)).toHaveLength(0);
    const result = messenger.lastEdited();
    expect(result).toMatchObject({
      chatId: ANI.id,
      messageId: 400,
      text: "✅ Խաղը հաջողությամբ ջնջվեց։",
    });
    expect(inlineRows(result?.keyboard)).toEqual([
      [{ text: "🎮 Իմ խաղերը", callback_data: "my_games" }],
    ]);
    expect(messenger.lastAnswer()).toEqual({ callbackQueryId: callbackIdOf(deleteUpdate) });
  });

  it("lets a non-creator leave a waiting room but blocks the creator and matched rooms", async () => {
    const { bot, store, messenger, room } = await setupThreeParticipantRoom();
    await store.setUserState(KAREN.id, "AWAITING_WISHLIST", room.id);
    messenger.clear();

    const creatorLeave = callbackPress(ANI, `leave_room_${room.id}`);
    await bot.handleUpdate(creatorLeave);
    expect(messenger.lastAnswer()).toMatchObject({
      text: ALERTS.CANNOT_LEAVE_AS_CREATOR,
      showAlert: true,
    });
    expect(await store.getParticipant(room.id, ANI.id)).not.toBeNull();

    const leaveUpdate = callbackPress(KAREN, `leave_room_${room.id}`, { messageId: 500 });
    await bot.handleUpdate(leaveUpdate);
    expect(await store.getParticipant(room.id, KAREN.id)).toBeNull();
    expect(await store.getUserState(KAREN.id)).toBeNull();
    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(leaveUpdate),
      text: ALERTS.LEFT_ROOM,
    });
    const card = messenger.lastEdited();
    expect(card).toMatchObject({ chatId: KAREN.id, messageId: 500 });
    expect(card?.text).toContain(room.code);
    expect(inlineRows(card?.keyboard)).toEqual([
      [{ text: "🎮 Իմ խաղերը", callback_data: "my_games" }],
    ]);

    await store.updateRoom(room.id, { status: "matched" });
    const matchedLeave = callbackPress(MARIAM, `leave_room_${room.id}`);
    await bot.handleUpdate(matchedLeave);
    expect(messenger.lastAnswer()).toMatchObject({
      text: ALERTS.LEAVE_ONLY_WHILE_WAITING,
      showAlert: true,
    });
    expect(await store.getParticipant(room.id, MARIAM.id)).not.toBeNull();
  });
});

describe("group chats and unsupported input", () => {
  it("points group members to the private chat instead of running the game in the group", async () => {
    const GROUP_ID = -100555;
    const { bot, store, messenger } = createBot();

    await bot.handleUpdate(groupText(ANI, GROUP_ID, "/start"));
    expect(messenger.lastMessageTo(GROUP_ID)?.text).toContain("աշխատում է անձնական զրույցում");
    expect(keyboardActions(messenger.lastMessageTo(GROUP_ID)?.keyboard)).toEqual([
      `https://t.me/${BOT_USERNAME}`,
    ]);

    messenger.clear();
    await bot.handleUpdate(groupText(KAREN, GROUP_ID, "/start room_K7M2QX"));
    expect(messenger.lastMessageTo(GROUP_ID)?.text).toContain("միանալու համար սեղմեք ներքևի կոճակը");
    expect(keyboardActions(messenger.lastMessageTo(GROUP_ID)?.keyboard)).toEqual([
      `https://t.me/${BOT_USERNAME}?start=room_K7M2QX`,
    ]);

    // Other group chatter and commands for other bots are ignored.
    messenger.clear();
    await bot.handleUpdate(groupText(KAREN, GROUP_ID, "բարև բոլորին"));
    await bot.handleUpdate(groupText(KAREN, GROUP_ID, "/start@AnotherBot room_K7M2QX"));
    await bot.handleUpdate(groupText(KAREN, GROUP_ID, "/help"));
    expect(messenger.sent).toHaveLength(0);

    // Callback buttons pressed in a group are refused.
    const groupCallback = callbackPress(ANI, "create_room", { chatId: GROUP_ID, chatType: "group" });
    await bot.handleUpdate(groupCallback);
    expect(messenger.lastAnswer()).toEqual({
      callbackQueryId: callbackIdOf(groupCallback),
      text: ALERTS.PRIVATE_CHAT_ONLY,
      showAlert: true,
    });
    expect(store.allRooms()).toHaveLength(0);
  });

  it("asks for text when a private message has no text", async () => {
    const { bot, messenger } = createBot();

    await bot.handleUpdate(privateNonText(ANI));

    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(NON_TEXT_MESSAGE_TEXT);
  });

  it("handles /help, unknown commands, unknown callbacks and plain text without state", async () => {
    const { bot, messenger } = createBot();

    await bot.handleUpdate(privateText(ANI, "/help"));
    const helpMessage = messenger.lastMessageTo(ANI.id);
    expect(helpMessage?.text).toBe(buildHowToPlayText());
    expect(helpMessage?.keyboard).toEqual({
      inline_keyboard: [[{ text: "🎅 Ստեղծել նոր խաղ", callback_data: "create_room" }]],
    });

    await bot.handleUpdate(privateText(ANI, "/feedback"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(FEEDBACK_PROMPT_TEXT);
    await bot.handleUpdate(privateText(ANI, "/cancel"));

    await bot.handleUpdate(privateText(ANI, "/doesnotexist"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toBe(UNKNOWN_COMMAND_TEXT);

    await bot.handleUpdate(privateText(ANI, "պարզապես տեքստ"));
    const fallback = messenger.lastMessageTo(ANI.id);
    expect(fallback?.text).toContain("չհասկացա Ձեր հաղորդագրությունը");
    expect(fallback?.keyboard).toMatchObject({
      resize_keyboard: true,
      is_persistent: true,
    });

    await bot.handleUpdate(privateText(ANI, "/start@AnotherBot"));
    await bot.handleUpdate(callbackPress(ANI, "totally_unknown"));
    expect(messenger.lastMessageTo(ANI.id)?.text).toContain("չհասկացա");

    const unknownCallback = messenger.lastAnswer();
    expect(unknownCallback?.text).toBe(ALERTS.UNKNOWN_ACTION);
    expect(unknownCallback?.showAlert).toBe(true);

    await bot.handleUpdate(callbackPress(ANI, "draw_not-a-uuid"));
    expect(messenger.lastAnswer()?.text).toBe(ALERTS.UNKNOWN_ACTION);
  });

  it("sends the QR invite photo and deletes it when the close button is pressed", async () => {
    const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    try {
      const { bot, store, messenger } = createBot();
      const room = await createRoomAs(bot, store);
      await finishCreatorSetup(bot);
      messenger.clear();

      const qrPress = callbackPress(ANI, `qr_invite_${room.id}`);
      await bot.handleUpdate(qrPress);

      expect(messenger.lastAnswer()).toEqual({
        callbackQueryId: callbackIdOf(qrPress),
        text: ALERTS.PREPARING_QR,
      });

      const photo = messenger.photos[0];
      expect(photo?.chatId).toBe(ANI.id);
      expect(photo?.photo).toMatch(
        new RegExp(`^https://example\\.com/api/qr/${room.code}\\?t=\\d+$`),
      );
      expect(photo?.caption).toContain(`🎄 <b>Գաղտնի Սանտա — Խաղ #${room.code}</b>`);
      expect(photo?.caption).toContain(
        `🔗 Հղում՝ <code>https://t.me/${BOT_USERNAME}?start=room_${room.code}</code>`,
      );
      expect(photo?.keyboard).toEqual({
        inline_keyboard: [[{ text: "🗑 Փակել", callback_data: "delete_msg" }]],
      });

      const deletePress = callbackPress(ANI, "delete_msg", { messageId: 777 });
      await bot.handleUpdate(deletePress);

      expect(messenger.deleted).toEqual([{ chatId: ANI.id, messageId: 777 }]);
      expect(messenger.lastAnswer()).toEqual({
        callbackQueryId: callbackIdOf(deletePress),
      });
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
      }
    }
  });
});
