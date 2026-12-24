import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { GET as setupGet } from "@/app/api/telegram/setup/route";
import { POST as webhookPost } from "@/app/api/telegram/webhook/route";

const ENV_KEYS = [
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_BOT_USERNAME",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "WEBHOOK_SECRET_TOKEN",
] as const;

const TELEGRAM_TOKEN = "123456:TEST_TOKEN";
const WEBHOOK_URL = "https://bot.example.com/api/telegram/webhook";

let savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function telegramOk(result: unknown = true): Response {
  return jsonResponse({ ok: true, result });
}

function telegramError(description: string, errorCode = 400): Response {
  return jsonResponse({ ok: false, error_code: errorCode, description }, errorCode);
}

/** Stubs global fetch so every Telegram Bot API call succeeds. */
function stubTelegramFetch(): Mock<typeof fetch> {
  const fetchMock = vi.fn<typeof fetch>(async () => telegramOk(true));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function postWebhook(body: string, headers: Record<string, string> = {}): Promise<Response> {
  return webhookPost(
    new Request(WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body,
    }),
  );
}

describe("POST /api/telegram/webhook", () => {
  it("always returns 200 for invalid bodies and processing failures", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    // Invalid JSON.
    let response = await postWebhook("{not json");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });

    // Valid JSON that is not an update object.
    response = await postWebhook("null");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });

    // A real-looking update while server configuration is missing: the bot
    // cannot be constructed, yet Telegram must still receive HTTP 200.
    const update = {
      update_id: 42,
      message: {
        message_id: 1,
        from: { id: 7, is_bot: false, first_name: "Անի" },
        chat: { id: 7, type: "private" },
        date: 1,
        text: "/start",
      },
    };
    response = await postWebhook(JSON.stringify(update));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(consoleError).toHaveBeenCalled();
  });

  it("checks the X-Telegram-Bot-Api-Secret-Token header when WEBHOOK_SECRET_TOKEN is set", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.WEBHOOK_SECRET_TOKEN = "my_webhook-secret_1";

    const body = JSON.stringify({ update_id: 1 });

    const missing = await postWebhook(body);
    expect(missing.status).toBe(401);

    const wrong = await postWebhook(body, { "x-telegram-bot-api-secret-token": "nope" });
    expect(wrong.status).toBe(401);

    // Correct secret: the update is accepted (no-op update, so no other config is needed).
    const valid = await postWebhook(body, { "x-telegram-bot-api-secret-token": "my_webhook-secret_1" });
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({ ok: true });
  });
});

describe("GET /api/telegram/setup", () => {
  it("registers the webhook on the request origin and sets the Armenian command menu", async () => {
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    process.env.TELEGRAM_BOT_USERNAME = "SecretSantaBot";

    const fetchMock = stubTelegramFetch();

    const response = await setupGet(new Request("https://secret-santa.vercel.app/api/telegram/setup"));
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body).toMatchObject({
      ok: true,
      webhookUrl: "https://secret-santa.vercel.app/api/telegram/webhook",
      secretTokenEnabled: false,
      dropPendingUpdates: false,
      setWebhook: true,
      setMyCommands: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [setWebhookUrl, setWebhookInit] = fetchMock.mock.calls[0] ?? [];
    expect(setWebhookUrl).toBe(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/setWebhook`);
    expect(JSON.parse(String(setWebhookInit?.body))).toEqual({
      url: "https://secret-santa.vercel.app/api/telegram/webhook",
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: false,
    });

    const [commandsUrl, commandsInit] = fetchMock.mock.calls[1] ?? [];
    expect(commandsUrl).toBe(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/setMyCommands`);
    const commandsBody = JSON.parse(String(commandsInit?.body)) as {
      commands: Array<{ command: string; description: string }>;
    };
    expect(commandsBody.commands).toEqual([
      { command: "start", description: "🎅 Գլխավոր մենյու" },
      { command: "mygames", description: "🎮 Իմ խաղերը" },
      { command: "help", description: "ℹ️ Ինչպես խաղալ և հրամաններ" },
      { command: "feedback", description: "💬 Հարցեր և առաջարկներ" },
      { command: "about", description: "✨ Բոտի և հեղինակի մասին" },
    ]);
  });

  it("derives the public URL from Vercel forwarding headers", async () => {
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    stubTelegramFetch();

    const response = await setupGet(
      new Request("http://localhost:3000/api/telegram/setup", {
        headers: { "x-forwarded-host": "my-bot.vercel.app", "x-forwarded-proto": "https" },
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.webhookUrl).toBe("https://my-bot.vercel.app/api/telegram/webhook");
  });

  it("supports a ?url= override and rejects insecure or invalid URLs", async () => {
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    const fetchMock = stubTelegramFetch();

    // Origin override -> the webhook path is appended.
    let response = await setupGet(
      new Request("https://bot.example.com/api/telegram/setup?url=https%3A%2F%2Fcustom.example.org"),
    );
    expect(response.status).toBe(200);
    expect((await response.json()).webhookUrl).toBe("https://custom.example.org/api/telegram/webhook");

    // Full webhook URL override -> kept as is.
    response = await setupGet(
      new Request(
        "https://bot.example.com/api/telegram/setup?url=https%3A%2F%2Fcustom.example.org%2Fapi%2Ftelegram%2Fwebhook",
      ),
    );
    expect(response.status).toBe(200);
    expect((await response.json()).webhookUrl).toBe("https://custom.example.org/api/telegram/webhook");

    const callsBeforeInvalidRequests = fetchMock.mock.calls.length;
    response = await setupGet(
      new Request("https://bot.example.com/api/telegram/setup?url=http%3A%2F%2Finsecure.example.org"),
    );
    expect(response.status).toBe(400);

    response = await setupGet(new Request("https://bot.example.com/api/telegram/setup?url=not-a-url"));
    expect(response.status).toBe(400);
    expect(fetchMock.mock.calls.length).toBe(callsBeforeInvalidRequests);
  });

  it("protects the setup endpoint with WEBHOOK_SECRET_TOKEN and forwards it to Telegram", async () => {
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    process.env.WEBHOOK_SECRET_TOKEN = "my_setup-secret_1";
    const fetchMock = stubTelegramFetch();

    const base = "https://bot.example.com/api/telegram/setup";

    const missing = await setupGet(new Request(base));
    expect(missing.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();

    const wrong = await setupGet(new Request(`${base}?secret=wrong-secret`));
    expect(wrong.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();

    const viaQuery = await setupGet(new Request(`${base}?secret=my_setup-secret_1`));
    expect(viaQuery.status).toBe(200);
    const body = await viaQuery.json();
    expect(body).toMatchObject({ ok: true, secretTokenEnabled: true });

    const setWebhookBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
    expect(setWebhookBody.secret_token).toBe("my_setup-secret_1");

    fetchMock.mockClear();
    const viaHeader = await setupGet(new Request(base, { headers: { "x-setup-secret": "my_setup-secret_1" } }));
    expect(viaHeader.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockClear();
    const viaBearer = await setupGet(
      new Request(base, { headers: { authorization: "Bearer my_setup-secret_1" } }),
    );
    expect(viaBearer.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects secrets that Telegram would not accept as secret_token", async () => {
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    process.env.WEBHOOK_SECRET_TOKEN = "invalid secret!";
    const fetchMock = stubTelegramFetch();

    const response = await setupGet(
      new Request("https://bot.example.com/api/telegram/setup?secret=invalid%20secret%21"),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("WEBHOOK_SECRET_TOKEN");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 502 with the Telegram error when setWebhook is rejected", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    const fetchMock = stubTelegramFetch();
    fetchMock.mockResolvedValue(telegramError("Unauthorized", 401));

    const response = await setupGet(new Request("https://bot.example.com/api/telegram/setup"));

    expect(response.status).toBe(502);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.error).toContain("Unauthorized");
  });

  it("still succeeds when only the optional command menu fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.TELEGRAM_BOT_TOKEN = TELEGRAM_TOKEN;
    const fetchMock = stubTelegramFetch();
    fetchMock
      .mockResolvedValueOnce(telegramOk(true))
      .mockResolvedValueOnce(telegramError("Bad Request: commands too many", 400));

    const response = await setupGet(new Request("https://bot.example.com/api/telegram/setup"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, setWebhook: true, setMyCommands: false });
  });

  it("returns a clear 500 error when required environment variables are missing", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = stubTelegramFetch();

    const response = await setupGet(new Request("https://bot.example.com/api/telegram/setup"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.error).toContain("TELEGRAM_BOT_TOKEN");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalled();
  });
});
