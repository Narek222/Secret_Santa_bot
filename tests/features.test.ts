import { describe, expect, it } from "vitest";

import { SecretSantaBot } from "@/lib/bot";
import { buildGiftReadyNotification } from "@/lib/messages";
import type { Room } from "@/lib/types";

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
  await bot.handleUpdate(privateText(ANI, "Գիրք"));
  await bot.handleUpdate(privateText(KAREN, `/start room_${room.code}`));
  await bot.handleUpdate(privateText(KAREN, "Շարֆ"));
  await bot.handleUpdate(privateText(MARIAM, `/start room_${room.code}`));
  await bot.handleUpdate(privateText(MARIAM, "Բաժակ"));
  await bot.handleUpdate(callbackPress(ANI, `draw_${room.id}`));
  messenger.clear();
  return { bot, store, messenger, room };
}

describe("anti-wishlist flow", () => {
  it("saves the anti-wishlist and shows both lists on the room card", async () => {
    const { bot, store, messenger } = createBot();
    await bot.handleUpdate(callbackPress(ANI, "create_room"));
    const room = lastRoom(store);
    await bot.handleUpdate(privateText(ANI, BUDGET));
    await bot.handleUpdate(callbackPress(ANI, "skip_event_date"));
    await bot.handleUpdate(privateText(ANI, "Գիրք"));
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `edit_anti_wishlist_${room.id}`));
    expect(await store.getUserState(ANI.id)).toMatchObject({
      state: "AWAITING_ANTI_WISHLIST",
      active_room_id: room.id,
    });
    const prompt = messenger.lastMessageTo(ANI.id);
    expect(prompt?.text).toContain(
      "Նշեք, թե ինչ նվերներ հաստատ չեք ցանկանում ստանալ (օրինակ՝ ալերգիաներ, անցանկալի իրեր)․",
    );
    expect(keyboardActions(prompt?.keyboard)).toEqual(["cancel_state"]);

    await bot.handleUpdate(privateText(ANI, "  Սունկ, օծանելիք  "));
    expect((await store.getParticipant(room.id, ANI.id))?.anti_wishlist).toBe("Սունկ, օծանելիք");
    expect(await store.getUserState(ANI.id)).toBeNull();
    const card = messenger.lastMessageTo(ANI.id);
    expect(card?.text).toContain("🎁 Ցանկություններ՝");
    expect(card?.text).toContain("Գիրք");
    expect(card?.text).toContain("🚫 Չնվիրել՝");
    expect(card?.text).toContain("Սունկ, օծանելիք");
  });

  it("quietly notifies the assigned Santa when a matched recipient updates their list", async () => {
    const { bot, store, messenger, room } = await setupMatchedRoom();
    const participants = await store.listParticipants(room.id);
    const santa = participants.find((participant) => participant.target_telegram_id === ANI.id);
    expect(santa).toBeDefined();

    await bot.handleUpdate(callbackPress(ANI, `edit_anti_wishlist_${room.id}`));
    await bot.handleUpdate(privateText(ANI, "Ոչ մի կոսմետիկա"));

    const notification = messenger.messagesTo(santa!.telegram_id).find((message) =>
      message.text.includes("Թարմացում"),
    );
    expect(notification?.text).toContain("Ոչ մի կոսմետիկա");
    expect(notification?.text).toContain(ANI.first_name);
  });
});

describe("questions and suggestions feedback flow", () => {
  const ADMIN: TestUser = { id: 9001, first_name: "Ադմին" };

  it("starts the feedback prompt from the persistent menu and saves valid feedback", async () => {
    const previousAdminId = process.env.ADMIN_TELEGRAM_ID;
    process.env.ADMIN_TELEGRAM_ID = String(ADMIN.id);
    try {
      const { bot, store, messenger } = createBot();

      await bot.handleUpdate(privateText(ANI, "💬 Հարցեր և առաջարկներ"));
      expect(await store.getUserState(ANI.id)).toMatchObject({ state: "AWAITING_FEEDBACK" });
      const prompt = messenger.lastMessageTo(ANI.id);
      expect(prompt?.text).toBe(
        "💬 <b>Հարցեր և առաջարկներ</b>\n\nՈւնե՞ք հարց բոտի վերաբերյալ, առաջարկ նոր ֆունկցիայի համար, կամ ցանկանո՞ւմ եք պատվիրել նմանատիպ Telegram բոտ կամ վեբ կայք Ձեր բիզնեսի համար։\n\nԳրեք Ձեր հաղորդագրությունը ստորև․",
      );
      expect(keyboardActions(prompt?.keyboard)).toEqual(["cancel_state"]);

      // Too short feedback is rejected and the state is kept.
      messenger.clear();
      await bot.handleUpdate(privateText(ANI, "կարճ"));
      expect(await store.getUserState(ANI.id)).toMatchObject({ state: "AWAITING_FEEDBACK" });
      expect(store.allFeedback()).toHaveLength(0);

      // Valid feedback is stored, confirmed to the user and forwarded to the admin.
      messenger.clear();
      await bot.handleUpdate(privateText(ANI, "  Ցանկանում եմ նմանատիպ բոտ իմ բիզնեսի համար  "));
      expect(await store.getUserState(ANI.id)).toBeNull();
      const feedback = store.allFeedback()[0];
      expect(feedback).toMatchObject({
        sender_telegram_id: ANI.id,
        sender_name: "Անի Պետրոսյան",
        sender_username: "ani_p",
        message: "Ցանկանում եմ նմանատիպ բոտ իմ բիզնեսի համար",
        status: "open",
      });
      expect(messenger.lastMessageTo(ANI.id)?.text).toBe(
        "✅ <b>Շնորհակալություն։</b> Ձեր հաղորդագրությունը հաջողությամբ ուղարկվել է ադմինիստրատորին։ Մենք շուտով կպատասխանենք Ձեզ այստեղ։",
      );
      const adminMessage = messenger.lastMessageTo(ADMIN.id);
      expect(adminMessage?.text).toBe(
        `📩 <b>Նոր հարց / առաջարկ բոտից</b>\n\n👤 <b>Օգտատեր՝</b> Անի Պետրոսյան (@ani_p)\n🆔 <code>${ANI.id}</code>\n\n<blockquote>Ցանկանում եմ նմանատիպ բոտ իմ բիզնեսի համար</blockquote>`,
      );
      expect(keyboardActions(adminMessage?.keyboard)).toEqual([
        `reply_feedback_${feedback?.id}`,
      ]);
    } finally {
      if (previousAdminId === undefined) {
        delete process.env.ADMIN_TELEGRAM_ID;
      } else {
        process.env.ADMIN_TELEGRAM_ID = previousAdminId;
      }
    }
  });

  it("lets only the admin reply and delivers the reply to the user", async () => {
    const previousAdminId = process.env.ADMIN_TELEGRAM_ID;
    process.env.ADMIN_TELEGRAM_ID = String(ADMIN.id);
    try {
      const { bot, store, messenger } = createBot();
      const feedback = await store.createFeedback({
        senderTelegramId: ANI.id,
        senderName: "Անի Պետրոսյան",
        senderUsername: "ani_p",
        message: "Ունեմ հարց բոտի մասին",
      });

      await bot.handleUpdate(callbackPress(KAREN, `reply_feedback_${feedback.id}`));
      expect(messenger.lastAnswer()).toMatchObject({ showAlert: true });
      expect(await store.getUserState(KAREN.id)).toBeNull();

      messenger.clear();
      await bot.handleUpdate(callbackPress(ADMIN, `reply_feedback_${feedback.id}`));
      expect(await store.getUserState(ADMIN.id)).toMatchObject({
        state: "AWAITING_ADMIN_REPLY",
        target_user_id: ANI.id,
        active_feedback_id: feedback.id,
      });
      const prompt = messenger.lastMessageTo(ADMIN.id);
      expect(prompt?.text).toBe("✍️ Գրեք Ձեր պատասխանը <b>Անի Պետրոսյան</b>-ին․");
      expect(keyboardActions(prompt?.keyboard)).toEqual(["cancel_state"]);

      messenger.clear();
      await bot.handleUpdate(privateText(ADMIN, "Բարև Անի, շուտով կպատասխանեմ։"));
      const reply = messenger.lastMessageTo(ANI.id);
      expect(reply?.text).toBe(
        "👨‍💻 <b>Պատասխան ադմինիստրատորից․</b>\n\n<blockquote>Բարև Անի, շուտով կպատասխանեմ։</blockquote>",
      );
      expect(keyboardActions(reply?.keyboard)).toEqual(["start_feedback"]);
      expect(messenger.lastMessageTo(ADMIN.id)?.text).toBe(
        "✅ Պատասխանը հաջողությամբ ուղարկվեց։",
      );
      expect(await store.getUserState(ADMIN.id)).toBeNull();
      expect(await store.getFeedbackById(feedback.id)).toMatchObject({
        admin_reply: "Բարև Անի, շուտով կպատասխանեմ։",
        status: "replied",
      });

      // The "write again" button reopens the feedback prompt for the user.
      messenger.clear();
      await bot.handleUpdate(callbackPress(ANI, "start_feedback"));
      expect(await store.getUserState(ANI.id)).toMatchObject({ state: "AWAITING_FEEDBACK" });
      expect(messenger.lastMessageTo(ANI.id)?.text).toContain("Հարցեր և առաջարկներ");
    } finally {
      if (previousAdminId === undefined) {
        delete process.env.ADMIN_TELEGRAM_ID;
      } else {
        process.env.ADMIN_TELEGRAM_ID = previousAdminId;
      }
    }
  });
});

describe("gift ready status", () => {
  it("notifies the recipient, refreshes the card and can be reset", async () => {
    const { bot, store, messenger, room } = await setupMatchedRoom();
    const participant = await store.getParticipant(room.id, KAREN.id);
    expect(participant?.gift_status).toBe("preparing");

    const readyUpdate = callbackPress(KAREN, `gift_ready_${room.id}`, { messageId: 700 });
    await bot.handleUpdate(readyUpdate);

    expect((await store.getParticipant(room.id, KAREN.id))?.gift_status).toBe("ready");
    const recipientId = participant?.target_telegram_id as number;
    const notification = messenger.lastMessageTo(recipientId);
    expect(notification?.text).toBe(buildGiftReadyNotification(room));
    expect(notification?.text).toBe(
      `🎅 <b>Հիանալի նորություն (Խաղ #${room.code})․</b>\nՔո Գաղտնի Սանտան արդեն պատրաստել է քո նվերը։ Պատրաստվիր անակնկալի 🎁✨`,
    );

    const editedCard = messenger.lastEdited();
    expect(editedCard).toMatchObject({ chatId: KAREN.id, messageId: 700 });
    expect(editedCard?.text).toContain("✅ Նվերի կարգավիճակ՝ Պատրաստ է");
    expect(keyboardActions(editedCard?.keyboard)).toContain(`gift_reset_${room.id}`);

    await bot.handleUpdate(callbackPress(KAREN, `gift_reset_${room.id}`, { messageId: 700 }));
    expect((await store.getParticipant(room.id, KAREN.id))?.gift_status).toBe("preparing");
    expect(messenger.lastEdited()?.text).toContain("⏳ Նվերի կարգավիճակ՝ Պատրաստվում է");
    expect(keyboardActions(messenger.lastEdited()?.keyboard)).toContain(`gift_ready_${room.id}`);
  });

  it("shows the creator live readiness progress", async () => {
    const { bot, messenger, room } = await setupMatchedRoom();
    await bot.handleUpdate(callbackPress(KAREN, `gift_ready_${room.id}`));
    messenger.clear();

    await bot.handleUpdate(callbackPress(ANI, `view_room_${room.id}`, { messageId: 800 }));
    const card = messenger.lastEdited();
    expect(card?.text).toContain("📊 Պատրաստ նվերներ՝ 1/3");
  });
});

describe("quick questions and reveal", () => {
  it("sends a quick question anonymously with a reply button", async () => {
    const { bot, store, messenger, room } = await setupMatchedRoom();
    const santa = await store.getParticipant(room.id, KAREN.id);
    const recipientId = santa?.target_telegram_id as number;

    await bot.handleUpdate(callbackPress(KAREN, `anon_to_recipient_${room.id}`));
    const prompt = messenger.lastMessageTo(KAREN.id);
    expect(keyboardActions(prompt?.keyboard)).toEqual([
      `quick_q_${room.id}_color`,
      `quick_q_${room.id}_sweets`,
      `quick_q_${room.id}_size`,
      `quick_q_${room.id}_hobby`,
      "cancel_state",
    ]);

    await bot.handleUpdate(callbackPress(KAREN, `quick_q_${room.id}_color`));
    const question = messenger.lastMessageTo(recipientId);
    expect(question?.text).toContain("գույնը");
    expect(keyboardActions(question?.keyboard)).toEqual([
      `anon_to_santa_${room.id}_${KAREN.id}`,
    ]);
    expect(messenger.lastMessageTo(KAREN.id)?.text).toContain("ուղարկված է");
  });

  it("confirms and reveals all Santas to every participant", async () => {
    const { bot, store, messenger, room } = await setupMatchedRoom();
    const participants = await store.listParticipants(room.id);

    await bot.handleUpdate(callbackPress(ANI, `confirm_reveal_${room.id}`, { messageId: 900 }));
    const confirmation = messenger.lastEdited();
    expect(confirmation?.text).toBe(
      "⚠️ Վստա՞հ եք, որ խաղն ավարտվել է և ցանկանում եք բոլորին ուղարկել, թե ով ում Գաղտնի Սանտան էր։",
    );
    expect(keyboardActions(confirmation?.keyboard)).toEqual([
      `reveal_santas_${room.id}`,
      `view_room_${room.id}`,
    ]);

    await bot.handleUpdate(callbackPress(ANI, `reveal_santas_${room.id}`, { messageId: 900 }));
    expect((await store.getRoomById(room.id))?.status).toBe("revealed");

    for (const participant of participants) {
      const summary = messenger.messagesTo(participant.telegram_id).find((message) =>
        message.text.includes("Գաղտնի Սանտաները բացահայտված են"),
      );
      expect(summary).toBeDefined();
      for (const santa of participants) {
        const recipient = participants.find(
          (candidate) => candidate.telegram_id === santa.target_telegram_id,
        );
        expect(summary?.text).toContain(
          `🎅 <b>${santa.full_name}</b> ➔ 🎁 <b>${recipient?.full_name}</b>`,
        );
      }
    }
  });
});
