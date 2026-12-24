import { NextResponse } from "next/server";

import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { isTelegramSecretTokenValid, safeCompare } from "@/lib/security";
import { TelegramApi, TelegramApiError, type BotCommand } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const WEBHOOK_PATH = "/api/telegram/webhook";

/** Command menu shown in Telegram clients (user-facing, Armenian). */
const BOT_COMMANDS: BotCommand[] = [
  { command: "start", description: "🎅 Գլխավոր մենյու" },
  { command: "mygames", description: "🎮 Իմ խաղերը" },
  { command: "help", description: "ℹ️ Ինչպես խաղալ և հրամաններ" },
  { command: "feedback", description: "💬 Հարցեր և առաջարկներ" },
  { command: "about", description: "✨ Բոտի և հեղինակի մասին" },
];

function firstHeaderValue(value: string | null): string | null {
  const first = value?.split(",")[0]?.trim();
  return first ? first : null;
}

/**
 * Derives the public base URL of this deployment from the incoming request.
 * On Vercel, x-forwarded-proto / x-forwarded-host describe the public domain.
 */
function resolveBaseUrl(request: Request): string {
  const requestUrl = new URL(request.url);
  const host = firstHeaderValue(request.headers.get("x-forwarded-host")) ?? request.headers.get("host") ?? requestUrl.host;
  const protocol = firstHeaderValue(request.headers.get("x-forwarded-proto")) ?? requestUrl.protocol.replace(/:$/, "");
  return `${protocol}://${host}`;
}

function buildWebhookUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith(WEBHOOK_PATH) ? trimmed : `${trimmed}${WEBHOOK_PATH}`;
}

/** Accepts the setup secret as ?secret=..., the x-setup-secret header or a Bearer token. */
function getProvidedSetupSecret(request: Request, requestUrl: URL): string | null {
  const fromQuery = requestUrl.searchParams.get("secret");
  if (fromQuery) {
    return fromQuery;
  }
  const fromHeader = request.headers.get("x-setup-secret");
  if (fromHeader) {
    return fromHeader;
  }
  const authorization = request.headers.get("authorization");
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    const token = authorization.slice("bearer ".length).trim();
    return token || null;
  }
  return null;
}

/**
 * Registers (or updates) the Telegram webhook with a single GET request:
 *
 *   GET /api/telegram/setup
 *   GET /api/telegram/setup?secret=<WEBHOOK_SECRET_TOKEN>
 *   GET /api/telegram/setup?secret=<token>&url=https://custom-domain.example
 *
 * Optional query parameters:
 *   - secret: required when WEBHOOK_SECRET_TOKEN is set
 *   - url: public base URL of the app (or the full webhook URL); defaults to
 *          the origin of the current request
 *   - drop_pending_updates=true: drop updates queued before the webhook was set
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const requestUrl = new URL(request.url);
    const secret = env.getWebhookSecretToken();

    if (secret) {
      const provided = getProvidedSetupSecret(request, requestUrl);
      if (!provided || !safeCompare(provided, secret)) {
        return NextResponse.json(
          { ok: false, error: "Unauthorized. Pass the WEBHOOK_SECRET_TOKEN as ?secret=... to run the setup." },
          { status: 401 },
        );
      }
      if (!isTelegramSecretTokenValid(secret)) {
        return NextResponse.json(
          {
            ok: false,
            error: "WEBHOOK_SECRET_TOKEN may only contain A-Z, a-z, 0-9, '_' and '-' (1-256 characters).",
          },
          { status: 400 },
        );
      }
    }

    const overrideUrl = requestUrl.searchParams.get("url")?.trim();
    let baseUrl: string;
    if (overrideUrl) {
      let parsed: URL;
      try {
        parsed = new URL(overrideUrl);
      } catch {
        return NextResponse.json(
          { ok: false, error: "The `url` query parameter must be a valid https:// URL." },
          { status: 400 },
        );
      }
      if (parsed.protocol !== "https:") {
        return NextResponse.json(
          { ok: false, error: "The `url` query parameter must use https://." },
          { status: 400 },
        );
      }
      baseUrl = overrideUrl;
    } else {
      baseUrl = resolveBaseUrl(request);
    }

    const webhookUrl = buildWebhookUrl(baseUrl);
    if (!webhookUrl.startsWith("https://")) {
      return NextResponse.json(
        { ok: false, error: "Telegram requires an https:// webhook URL. Deploy to Vercel or pass ?url=https://..." },
        { status: 400 },
      );
    }

    const dropPendingUpdates = requestUrl.searchParams.get("drop_pending_updates") === "true";
    const api = new TelegramApi(env.getTelegramBotToken());

    const webhookSet = await api.setWebhook({
      url: webhookUrl,
      secretToken: secret ?? undefined,
      allowedUpdates: ["message", "callback_query"],
      dropPendingUpdates,
    });

    // The command menu is a nice-to-have: a failure here must not fail the setup.
    let commandsSet = false;
    try {
      commandsSet = await api.setMyCommands(BOT_COMMANDS);
    } catch (error) {
      logger.warn("Webhook was set, but registering the command menu failed", {
        reason: error instanceof Error ? error.message : String(error),
      });
    }

    logger.info("Telegram webhook configured", {
      webhookUrl,
      secretTokenEnabled: Boolean(secret),
      dropPendingUpdates,
    });

    return NextResponse.json({
      ok: true,
      webhookUrl,
      secretTokenEnabled: Boolean(secret),
      dropPendingUpdates,
      setWebhook: webhookSet,
      setMyCommands: commandsSet,
    });
  } catch (error) {
    if (error instanceof TelegramApiError) {
      logger.error("Telegram API error while configuring the webhook", error);
      return NextResponse.json({ ok: false, error: error.message }, { status: 502 });
    }
    logger.error("Failed to configure the Telegram webhook", error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Unexpected error" },
      { status: 500 },
    );
  }
}
