import { describe, expect, it } from "vitest";

import { buildInviteLink } from "@/lib/codes";
import { WISHLIST_MAX_LENGTH } from "@/lib/constants";
import { escapeHtml, normalizeWhitespace, normalizeUsername } from "@/lib/format";
import {
  ALERTS,
  ADMIN_FORBIDDEN_TEXT,
  CANCEL_CARD_TEXT,
  buildAdminDashboardKeyboard,
  buildAdminDashboardText,
  buildAdminOpenFeedbackKeyboard,
  buildAdminOpenFeedbackText,
  buildAssignmentMessage,
  buildCancelStateKeyboard,
  buildConfirmDeleteRoomKeyboard,
  buildConfirmDeleteRoomText,
  buildCreateRoomPrompt,
  buildHowToPlayKeyboard,
  buildHowToPlayText,
  buildKickedNotificationText,
  buildMainMenuKeyboard,
  buildMakeCardPrompt,
  buildManageUsersPrompt,
  buildParticipantsList,
  buildRoomCard,
  buildRoomCardKeyboard,
  buildRoomDeletedNotificationText,
  buildUnreadyReminderText,
  buildAboutText,
  buildWelcomeCaption,
  buildWelcomeText,
  BUTTONS,
} from "@/lib/messages";
import type { InlineKeyboardMarkup } from "@/lib/telegram";
import type { FeedbackMessage, Participant, Room } from "@/lib/types";

const ROOM_ID = "3f1c2a4b-5d6e-4f70-8a9b-0c1d2e3f4a5b";

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: ROOM_ID,
    code: "K7M2QX",
    creator_id: 1,
    budget: "5,000 - 10,000 դրամ",
    event_date: null,
    status: "waiting",
    created_at: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function makeParticipant(overrides: Partial<Participant> = {}): Participant {
  return {
    id: "participant-1",
    room_id: ROOM_ID,
    telegram_id: 1,
    full_name: "Անի Պետրոսյան",
    username: "ani_p",
    wishlist: "Գիրք և տաք շարֆ",
    anti_wishlist: null,
    gift_status: "preparing",
    gift_received: false,
    target_telegram_id: null,
    joined_at: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function callbackData(keyboard: InlineKeyboardMarkup | undefined): string[] {
  return (keyboard?.inline_keyboard ?? [])
    .flat()
    .map((button) => button.callback_data ?? button.url ?? "");
}

describe("format helpers", () => {
  it("escapes HTML special characters", () => {
    expect(escapeHtml(`<b>Tom & "Jerry"</b>`)).toBe("&lt;b&gt;Tom &amp; \"Jerry\"&lt;/b&gt;");
  });

  it("normalizes usernames and whitespace", () => {
    expect(normalizeUsername("  @Ani_P ")).toBe("Ani_P");
    expect(normalizeUsername("@@")).toBeNull();
    expect(normalizeUsername(undefined)).toBeNull();
    expect(normalizeWhitespace("  5,000\n -\t10,000   դրամ ")).toBe("5,000 - 10,000 դրամ");
  });
});

describe("Armenian UI texts", () => {
  it("uses the required button labels and exact alert", () => {
    expect(BUTTONS.CREATE_ROOM).toBe("🎅 Ստեղծել նոր խաղ");
    expect(BUTTONS.MY_GAMES).toBe("🎮 Իմ խաղերը");
    expect(BUTTONS.HOW_TO_PLAY).toBe("ℹ️ Ինչպես խաղալ");
    expect(BUTTONS.EDIT_WISHLIST).toBe("✏️ Փոխել ցանկությունը");
    expect(BUTTONS.EDIT_MY_WISHLIST).toBe("✏️ Փոխել իմ ցանկությունը");
    expect(BUTTONS.PARTICIPANTS).toBe("👥 Մասնակիցներ");
    expect(BUTTONS.DRAW).toBe("🎲 Բաժանել զույգերին");
    expect(BUTTONS.SHARE_LINK).toBe("📤 Կիսվել հղումով");
    expect(BUTTONS.LEAVE_ROOM).toBe("🚪 Դուրս գալ խաղից");
    expect(BUTTONS.REFRESH).toBe("🔄 Թարմացնել");
    expect(BUTTONS.MANAGE_USERS).toBe("👥 Կառավարել մասնակցիներին");
    expect(BUTTONS.DELETE_ROOM).toBe("🗑 Ջնջել խաղը");
    expect(BUTTONS.ANON_TO_RECIPIENT).toBe("✉️ Անանուն գրել ստացողին");
    expect(BUTTONS.CANCEL).toBe("❌ Չեղարկել");
    expect(BUTTONS.CONFIRM_DELETE).toBe("✅ Այո, ջնջել");
    expect(BUTTONS.CANCEL_DELETE).toBe("🔙 Չեղարկել");
    expect(BUTTONS.START_NOW).toBe("🎅 Սկսել հիմա");
    expect(ALERTS.NOT_ENOUGH_PARTICIPANTS).toBe("Անհրաժեշտ է առնվազն 3 մասնակից");
  });

  it("welcomes the user by name and escapes HTML in it", () => {
    const text = buildWelcomeText("Ա<նի");
    expect(text).toContain("Բարև, Ա&lt;նի։");
    expect(text).toContain("SecretSantaArmenia");
  });

  it("builds the structured welcome caption with a divider under the header", () => {
    const caption = buildWelcomeCaption();
    expect(caption).toContain("🎅 <b>Բարի գալուստ «Գաղտնի Սանտա»</b>\n━━━━━━━━━━━━━━\n");
    expect(caption).toContain("👇 Ընտրիր գործողությունը ստորև․");
  });

  it("adds card dividers under room card, pair reveal and about headers", () => {
    const card = buildRoomCard({
      room: makeRoom(),
      participant: makeParticipant(),
      botUsername: "SecretSantaBot",
      participantCount: 1,
      mode: "view",
    });
    expect(card.text).toContain("<b>🎄 Ձեր խաղի քարտը</b>\n━━━━━━━━━━━━━━\n");

    const assignment = buildAssignmentMessage({
      recipient: makeParticipant(),
      budget: "5,000 - 10,000 դրամ",
    });
    expect(assignment).toContain("<b>🎅 Զույգերը բաշխված են։</b>\n━━━━━━━━━━━━━━\n");

    const about = buildAboutText();
    expect(about).toContain(
      "🎅 <b>SecretSantaArmenia — Գաղտնի Սանտա բոտ</b>\n━━━━━━━━━━━━━━\n",
    );
  });

  it("asks for the budget with the expected Armenian wording", () => {
    expect(buildCreateRoomPrompt()).toContain(
      "Նշեք նվերի բյուջեն (օրինակ՝ 5,000 - 10,000 դրամ)։",
    );
  });

  it("builds invite links without a double @", () => {
    expect(buildInviteLink("@SecretSantaBot", "K7M2QX")).toBe(
      "https://t.me/SecretSantaBot?start=room_K7M2QX",
    );
  });

  it("builds the persistent main menu, guide and cancel keyboards", () => {
    expect(buildMainMenuKeyboard()).toEqual({
      keyboard: [
        [{ text: "🎅 Ստեղծել նոր խաղ" }, { text: "🎮 Իմ խաղերը" }],
        [{ text: "ℹ️ Ինչպես խաղալ" }, { text: "💬 Հարցեր և առաջարկներ" }],
      ],
      resize_keyboard: true,
      is_persistent: true,
    });

    const guide = buildHowToPlayText();
    expect(guide).toContain("📖 <b>Ինչպես խաղալ «Գաղտնի Սանտա»</b>");
    expect(guide).toContain("1️⃣ <b>Ստեղծիր խաղ․</b>");
    expect(guide).toContain("2️⃣ <b>Հրավիրիր ընկերներիդ․</b>");
    expect(guide).toContain("3️⃣ <b>Նշիր ցանկություններ և սահմանափակումներ․</b>");
    expect(guide).toContain("4️⃣ <b>Բաժանիր զույգերին․</b>");
    expect(guide).toContain("5️⃣ <b>Անանուն շփում և Բացիկներ․</b>");
    expect(guide).toContain("🤖 <b>Հասանելի հրամաններ․</b>");
    expect(guide).toContain("• /feedback — Հարցեր և առաջարկներ ադմինին");
    expect(buildHowToPlayKeyboard()).toEqual({
      inline_keyboard: [[{ text: "🎅 Ստեղծել նոր խաղ", callback_data: "create_room" }]],
    });

    expect(buildCancelStateKeyboard()).toEqual({
      inline_keyboard: [[{ text: "❌ Չեղարկել", callback_data: "cancel_state" }]],
    });
  });

  it("builds the manage-users, delete-confirmation and notification texts", () => {
    const room = makeRoom();
    const creator = makeParticipant({ telegram_id: 1, full_name: "Անի <Պետրոսյան>" });
    const member = makeParticipant({ telegram_id: 2, full_name: "Կարեն & Ընկեր" });

    const menu = buildManageUsersPrompt({ room, participants: [creator, member], creatorId: 1 });
    expect(menu.text).toContain("<code>K7M2QX</code>");
    expect(menu.keyboard).toEqual({
      inline_keyboard: [
        [
          {
            text: "❌ Հեռացնել՝ Կարեն & Ընկեր",
            callback_data: `kick_${ROOM_ID}_2`,
          },
        ],
      ],
    });

    expect(buildConfirmDeleteRoomText(room)).toBe(
      `⚠️ Վստա՞հ եք, որ ցանկանում եք ընդմիշտ ջնջել <b>#K7M2QX</b> խաղը։ Բոլոր տվյալները կջնջվեն։`,
    );
    expect(buildConfirmDeleteRoomKeyboard(room)).toEqual({
      inline_keyboard: [
        [
          { text: "✅ Այո, ջնջել", callback_data: `delete_room_${ROOM_ID}` },
          { text: "🔙 Չեղարկել", callback_data: `view_room_${ROOM_ID}` },
        ],
      ],
    });
    expect(buildKickedNotificationText("K7M2QX")).toBe(
      "ℹ️ Դուք հեռացվել եք <b>#K7M2QX</b> Գաղտնի Սանտա խաղից կազմակերպչի կողմից։",
    );
    expect(buildRoomDeletedNotificationText("K7M2QX")).toBe(
      "ℹ️ <b>#K7M2QX</b> Գաղտնի Սանտա խաղը ջնջվել է կազմակերպչի կողմից։",
    );
  });
});

describe("buildAssignmentMessage", () => {
  it("reveals the recipient, username, budget and wishlist", () => {
    const text = buildAssignmentMessage({
      recipient: makeParticipant({ full_name: "Կարեն Հակոբյան", username: "karen_h", wishlist: "Սուրճի բաժակ" }),
      budget: "5,000 - 10,000 դրամ",
    });

    expect(text).toContain("<b>Կարեն Հակոբյան-ին</b>");
    expect(text).toContain("📱 Թեգը՝ @karen_h");
    expect(text).toContain("💰 Բյուջե՝ 5,000 - 10,000 դրամ");
    expect(text).toContain("📝 Նվերի ցանկություն՝\n<blockquote>Սուրճի բաժակ</blockquote>");
    expect(text).toContain("գաղտնիք");
  });

  it("omits the tag line when the recipient has no username and handles an empty wishlist", () => {
    const text = buildAssignmentMessage({
      recipient: makeParticipant({ username: null, wishlist: null }),
      budget: null,
    });

    expect(text).not.toContain("📱");
    expect(text).toContain("Ցանկություն չի նշել");
    expect(text).toContain("💰 Բյուջե՝ նշված չէ");
  });

  it("escapes names, usernames, budgets and wishlists", () => {
    const text = buildAssignmentMessage({
      recipient: makeParticipant({
        full_name: "A<B & C",
        username: "user_<x>",
        wishlist: "<b>not bold</b> & <script>alert(1)</script>",
      }),
      budget: "<i>5,000</i>",
    });

    expect(text).toContain("<b>A&lt;B &amp; C-ին</b>");
    expect(text).toContain("@user_&lt;x&gt;");
    expect(text).toContain(
      "<blockquote>&lt;b&gt;not bold&lt;/b&gt; &amp; &lt;script&gt;alert(1)&lt;/script&gt;</blockquote>",
    );
    expect(text).toContain("&lt;i&gt;5,000&lt;/i&gt;");
    expect(text).not.toContain("<script>");
  });

  it("stays below Telegram's message limit with the longest allowed wishlist", () => {
    const text = buildAssignmentMessage({
      recipient: makeParticipant({ wishlist: "ա".repeat(WISHLIST_MAX_LENGTH) }),
      budget: "բ".repeat(120),
    });
    expect(text.length).toBeLessThan(4096);
  });
});

describe("buildRoomCard", () => {
  it("shows the invite link, wishlist and creator buttons for the creator", () => {
    const room = makeRoom();
    const card = buildRoomCard({
      room,
      participant: makeParticipant(),
      botUsername: "SecretSantaBot",
      participantCount: 2,
      mode: "saved",
    });

    expect(card.text).toContain("✅ Ձեր ցանկությունը պահպանված է։");
    expect(card.text).toContain("<code>K7M2QX</code>");
    expect(card.text).toContain("💰 Բյուջե՝ 5,000 - 10,000 դրամ");
    expect(card.text).toContain("👥 Միացած մասնակիցներ՝ 2");
    expect(card.text).toContain("Գիրք և տաք շարֆ");
    expect(card.text).toContain("https://t.me/SecretSantaBot?start=room_K7M2QX");

    const rows = card.keyboard.inline_keyboard;
    expect(rows).toHaveLength(7);
    expect(rows[0]?.[0]?.text).toBe(BUTTONS.SHARE_LINK);
    expect(rows[0]?.[0]?.url).toContain("https://t.me/share/url?url=");
    expect(rows[0]?.[0]?.url).toContain(encodeURIComponent(`https://t.me/SecretSantaBot?start=room_K7M2QX`));
    expect(rows[0]?.[0]?.url).toContain(encodeURIComponent("Միացիր մեր Գաղտնի Սանտա խաղին 🎅🎁"));
    expect(rows[1]?.map((button) => button.text)).toEqual([
      BUTTONS.EDIT_WISHLIST,
      `${BUTTONS.PARTICIPANTS} (2)`,
    ]);
    expect(rows[1]?.[0]?.callback_data).toBe(`edit_wishlist_${ROOM_ID}`);
    expect(rows[1]?.[1]?.callback_data).toBe(`participants_${ROOM_ID}`);
    expect(rows[2]).toEqual([
      { text: BUTTONS.EDIT_ANTI_WISHLIST, callback_data: `edit_anti_wishlist_${ROOM_ID}` },
    ]);
    expect(rows[3]).toEqual([{ text: BUTTONS.REFRESH, callback_data: `view_room_${ROOM_ID}` }]);
    expect(rows[4]).toEqual([
      { text: `${BUTTONS.EXCLUSIONS} (0)`, callback_data: `exclusions_${ROOM_ID}` },
    ]);
    expect(rows[5]).toEqual([{ text: BUTTONS.DRAW, callback_data: `draw_${ROOM_ID}` }]);
    expect(rows[6]).toEqual([
      { text: BUTTONS.MANAGE_USERS, callback_data: `manage_users_${ROOM_ID}` },
      { text: BUTTONS.DELETE_ROOM, callback_data: `confirm_delete_room_${ROOM_ID}` },
    ]);
  });

  it("hides creator controls and shows leave/refresh buttons for non-creators", () => {
    const keyboard = buildRoomCardKeyboard(makeRoom(), 999, {
      participantCount: 2,
      botUsername: "SecretSantaBot",
    });
    expect(callbackData(keyboard)).toEqual([
      expect.stringContaining("https://t.me/share/url?url="),
      `qr_invite_${ROOM_ID}`,
      `edit_wishlist_${ROOM_ID}`,
      `participants_${ROOM_ID}`,
      `edit_anti_wishlist_${ROOM_ID}`,
      `leave_room_${ROOM_ID}`,
      `view_room_${ROOM_ID}`,
    ]);
    expect(callbackData(keyboard)).not.toContain(`draw_${ROOM_ID}`);
    expect(callbackData(keyboard)).not.toContain(`manage_users_${ROOM_ID}`);
  });

  it("uses the right header per mode and escapes the wishlist", () => {
    const base = {
      room: makeRoom(),
      participant: makeParticipant({ wishlist: "<b>խաղալիք</b>" }),
      botUsername: "SecretSantaBot",
      participantCount: 1,
    };

    const updated = buildRoomCard({ ...base, mode: "updated" });
    expect(updated.text).toContain("✅ Ձեր նոր ցանկությունը պահպանված է։");
    expect(updated.text).toContain("&lt;b&gt;խաղալիք&lt;/b&gt;");
    expect(updated.text).not.toContain("<b>խաղալիք</b>");

    const view = buildRoomCard({ ...base, mode: "view" });
    expect(view.text).toContain("🎄 Ձեր խաղի քարտը");
    expect(view.text).not.toContain("պահպանված է");
  });

  it("switches to a matched layout with anonymous message, wishlist edit and creator delete", () => {
    const card = buildRoomCard({
      room: makeRoom({ status: "matched" }),
      participant: makeParticipant({ telegram_id: 1 }),
      botUsername: "SecretSantaBot",
      participantCount: 3,
      mode: "view",
    });

    expect(card.text).toContain("🎲 Այս խաղի զույգերը բաշխված են։");
    expect(card.text).toContain("👥 Մասնակիցներ՝ 3");
    expect(card.text).not.toContain("https://t.me/");
    expect(card.text).toContain("📊 Պատրաստ նվերներ՝ 0/3");
    expect(callbackData(card.keyboard)).toEqual([
      `anon_to_recipient_${ROOM_ID}`,
      `edit_wishlist_${ROOM_ID}`,
      `edit_anti_wishlist_${ROOM_ID}`,
      `gift_ready_${ROOM_ID}`,
      `gift_ideas_${ROOM_ID}`,
      `make_card_${ROOM_ID}`,
      `view_room_${ROOM_ID}`,
      `nudge_unready_${ROOM_ID}`,
      `confirm_reveal_${ROOM_ID}`,
      `confirm_delete_room_${ROOM_ID}`,
    ]);

    const memberCard = buildRoomCard({
      room: makeRoom({ status: "matched" }),
      participant: makeParticipant({ telegram_id: 2 }),
      botUsername: "SecretSantaBot",
      participantCount: 3,
      mode: "view",
    });
    expect(callbackData(memberCard.keyboard)).toEqual([
      `anon_to_recipient_${ROOM_ID}`,
      `edit_wishlist_${ROOM_ID}`,
      `edit_anti_wishlist_${ROOM_ID}`,
      `gift_ready_${ROOM_ID}`,
      `gift_ideas_${ROOM_ID}`,
      `make_card_${ROOM_ID}`,
      `view_room_${ROOM_ID}`,
    ]);
  });
});

describe("buildParticipantsList", () => {
  it("lists names, marks the requester, shows usernames and statuses", () => {
    const room = makeRoom();
    const participants = [
      makeParticipant({ telegram_id: 1, full_name: "Անի Պետրոսյան", username: "ani_p", wishlist: "Գիրք" }),
      makeParticipant({ telegram_id: 2, full_name: "Կարեն Հակոբյան", username: "karen_h", wishlist: "Շարֆ" }),
      makeParticipant({ telegram_id: 3, full_name: "Մարիամ Սարգսյան", username: null, wishlist: null }),
    ];

    const { text, keyboard } = buildParticipantsList({ room, participants, requesterId: 2 });

    expect(text).toContain("👥 Խաղի մասնակիցները (3)");
    expect(text).toContain("1. Անի Պետրոսյան (@ani_p) ✅");
    expect(text).toContain("2. Կարեն Հակոբյան (Դուք) ✅");
    expect(text).toContain("3. Մարիամ Սարգսյան ⏳");
    expect(text).toContain("✅ — ցանկությունը նշված է");
    expect(text).toContain("⏳ — ցանկությունը դեռ նշված չէ");
    expect(keyboard.inline_keyboard).toEqual([
      [{ text: BUTTONS.BACK, callback_data: `back_${ROOM_ID}` }],
    ]);
  });

  it("hides the status legend once the room is matched", () => {
    const { text } = buildParticipantsList({
      room: makeRoom({ status: "matched" }),
      participants: [makeParticipant()],
      requesterId: 1,
    });
    expect(text).not.toContain("✅ —");
  });

  it("truncates very long lists", () => {
    const participants = Array.from({ length: 45 }, (_, index) =>
      makeParticipant({
        id: `p-${index}`,
        telegram_id: 1000 + index,
        full_name: `Մասնակից ${index + 1}`,
        username: null,
        wishlist: "նվեր",
      }),
    );

    const { text } = buildParticipantsList({
      room: makeRoom(),
      participants,
      requesterId: 1000,
    });

    expect(text).toContain("👥 Խաղի մասնակիցները (45)");
    expect(text).toContain("40. Մասնակից 40");
    expect(text).not.toContain("41. Մասնակից 41");
    expect(text).toContain("… և ևս 5 մասնակից։");
    expect(text.length).toBeLessThan(4096);
  });

  it("stays below Telegram's 4096-character limit even with very long names", () => {
    const participants = Array.from({ length: 40 }, (_, index) =>
      makeParticipant({
        id: `p-${index}`,
        telegram_id: 2000 + index,
        full_name: `${"Ա".repeat(60)} <${index}> & ${"Բ".repeat(60)}`,
        username: `user_${"x".repeat(28)}_${index}`,
        wishlist: "նվեր",
      }),
    );

    const { text } = buildParticipantsList({
      room: makeRoom(),
      participants,
      requesterId: 2000,
    });

    expect(text.length).toBeLessThan(4096);
    expect(text).toContain("👥 Խաղի մասնակիցները (40)");
    expect(text).toContain("… և ևս");
    expect(text).not.toContain("<0>");
  });
});

describe("admin analytics dashboard", () => {
  it("renders all Armenian stats with refresh and open-feedback buttons", () => {
    const text = buildAdminDashboardText({
      totalRooms: 7,
      waitingRooms: 2,
      matchedRooms: 3,
      revealedRooms: 2,
      totalParticipants: 15,
      uniqueTelegramUsers: 12,
      readyGifts: 4,
      openFeedback: 3,
    });

    expect(text).toContain("📊 <b>Գաղտնի Սանտա — Ադմին վահանակ</b>");
    expect(text).toContain("🏠 Ընդհանուր խաղեր՝ 7");
    expect(text).toContain("⏳ Սպասում՝ 2");
    expect(text).toContain("🎲 Զույգերը բաշխված՝ 3");
    expect(text).toContain("🎭 Բացահայտված՝ 2");
    expect(text).toContain("👥 Ընդհանուր մասնակիցներ՝ 15 (եզակի օգտատերեր՝ 12)");
    expect(text).toContain("🎁 Պատրաստ նվերներ՝ 4");
    expect(text).toContain("💬 Նոր հարցեր/առաջարկներ՝ 3");

    expect(buildAdminDashboardKeyboard()).toEqual({
      inline_keyboard: [
        [{ text: "🔄 Թարմացնել վիճակագրությունը", callback_data: "admin_stats" }],
        [{ text: "📩 Չպատասխանված նամակներ", callback_data: "admin_open_feedback" }],
      ],
    });
  });

  it("lists open feedback with reply buttons and handles the empty state", () => {
    const feedback: FeedbackMessage[] = [
      {
        id: "feedback-1",
        sender_telegram_id: 1001,
        sender_name: "Անի <Պետրոսյան>",
        sender_username: "ani_p",
        message: "Ունեմ հարց <b>բոտի</b> մասին",
        admin_reply: null,
        status: "open",
        created_at: "2026-12-20T10:00:00.000Z",
      },
    ];

    const text = buildAdminOpenFeedbackText(feedback);
    expect(text).toContain("📩 <b>Չպատասխանված նամակներ</b>");
    expect(text).toContain("Անի &lt;Պետրոսյան&gt;</b> (@ani_p)");
    expect(text).toContain("<blockquote>Ունեմ հարց &lt;b&gt;բոտի&lt;/b&gt; մասին</blockquote>");
    expect(buildAdminOpenFeedbackKeyboard(feedback)).toEqual({
      inline_keyboard: [
        [{ text: "↩️ Պատասխանել", callback_data: "reply_feedback_feedback-1" }],
      ],
    });

    expect(buildAdminOpenFeedbackText([])).toContain("✅ Նոր չպատասխանված նամակներ չկան։");
    expect(buildAdminOpenFeedbackKeyboard([])).toEqual(buildAdminDashboardKeyboard());
  });
});

describe("smart nudge and holiday gift card texts", () => {
  it("builds the Armenian reminder and card prompt", () => {
    expect(buildUnreadyReminderText(makeRoom())).toBe(
      "⏳ <b>Հիշեցում Գաղտնի Սանտային (Խաղ #K7M2QX)</b>\n\nԽաղի կազմակերպիչը հիշեցնում է, որ նվերների հանձնման օրը մոտենում է։ Երբ նվերդ պատրաստ լինի, սեղմիր «🎁 Նվերը պատրաստ է» կոճակը։",
    );
    expect(buildMakeCardPrompt("Անի <Պետրոսյան>")).toBe(
      "✍️ Գրեք կարճ ամանորյա մաղթանք <b>Անի &lt;Պետրոսյան&gt;</b>-ի բացիկի համար (մինչև 180 նիշ)․",
    );
    expect(ADMIN_FORBIDDEN_TEXT).toBe("⛔ Մուտքն արգելված է։");
    expect(CANCEL_CARD_TEXT).toBe("❌ Բացիկի ստեղծումը չեղարկված է։");
  });

  it("shows the nudge button to the creator only while some gifts are not ready", () => {
    const room = makeRoom({ status: "matched" });
    const creator = makeParticipant({ telegram_id: 1 });
    const member = makeParticipant({ telegram_id: 2 });

    const needsNudge = buildRoomCard({
      room,
      participant: creator,
      botUsername: "SecretSantaBot",
      participantCount: 3,
      readyCount: 1,
      mode: "view",
    });
    const nudgeButton = needsNudge.keyboard.inline_keyboard
      .flat()
      .find((button) => button.callback_data === `nudge_unready_${ROOM_ID}`);
    expect(nudgeButton?.text).toBe("🔔 Հիշեցնել չպատրաստվածներին (2)");

    const allReady = buildRoomCard({
      room,
      participant: creator,
      botUsername: "SecretSantaBot",
      participantCount: 3,
      readyCount: 3,
      mode: "view",
    });
    expect(callbackData(allReady.keyboard)).not.toContain(`nudge_unready_${ROOM_ID}`);

    const memberCard = buildRoomCard({
      room,
      participant: member,
      botUsername: "SecretSantaBot",
      participantCount: 3,
      readyCount: 1,
      mode: "view",
    });
    expect(callbackData(memberCard.keyboard)).not.toContain(`nudge_unready_${ROOM_ID}`);
    expect(callbackData(memberCard.keyboard)).toContain(`make_card_${ROOM_ID}`);
  });
});
