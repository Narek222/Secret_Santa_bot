import { NextResponse } from "next/server";

import { SecretSantaBot } from "@/lib/bot";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { safeCompare } from "@/lib/security";
import { getSupabaseAdmin } from "@/lib/supabase";
import { SupabaseBotStore } from "@/lib/supabase-store";
import {
  createTelegramMessenger,
  TelegramApi,
  type TelegramUpdate,
} from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 60;

const WEBHOOK_SECRET_HEADER = "x-telegram-bot-api-secret-token";

/** Telegram only needs to know that the update was accepted. */
function accepted(): NextResponse {
  return NextResponse.json({ ok: true });
}

function resolveBaseUrl(request: Request): string {
  const requestUrl = new URL(request.url);
  const firstValue = (value: string | null): string | null => {
    const first = value?.split(",")[0]?.trim();
    return first ? first : null;
  };
  const host =
    firstValue(request.headers.get("x-forwarded-host")) ??
    request.headers.get("host") ??
    requestUrl.host;
  const protocol =
    firstValue(request.headers.get("x-forwarded-proto")) ?? requestUrl.protocol.replace(/:$/, "");
  return `${protocol}://${host}`;
}

function createBot(publicBaseUrl?: string): SecretSantaBot {
  // Built per request so missing environment variables fail inside the
  // try/catch below (and never at module import / build time).
  const store = new SupabaseBotStore(getSupabaseAdmin());
  const api = new TelegramApi(env.getTelegramBotToken());
  const messenger = createTelegramMessenger(api);
  return new SecretSantaBot({
    store,
    messenger,
    botUsername: env.getTelegramBotUsername(),
    ...(publicBaseUrl ? { publicBaseUrl } : {}),
  });
}

/**
 * Telegram webhook endpoint.
 *
 * POST https://<deployment>/api/telegram/webhook
 *
 * - Returns 401 only when WEBHOOK_SECRET_TOKEN is configured and the request
 *   does not carry the matching X-Telegram-Bot-Api-Secret-Token header.
 * - Always returns 200 for requests that come from Telegram, even when
 *   processing fails, so Telegram does not retry the same update in a loop.
 */
export async function POST(request: Request): Promise<Response> {
  // 1. Optional shared-secret check (recommended in production).
  let expectedSecret: string | null = null;
  try {
    expectedSecret = env.getWebhookSecretToken();
  } catch (error) {
    logger.error("Failed to read the webhook secret configuration", error);
  }

  if (expectedSecret) {
    const providedSecret = request.headers.get(WEBHOOK_SECRET_HEADER);
    if (!providedSecret || !safeCompare(providedSecret, expectedSecret)) {
      logger.warn("Rejected a webhook request with a missing or invalid secret token");
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  // 2. Parse the update.
  let update: TelegramUpdate;
  try {
    const payload: unknown = await request.json();
    if (!payload || typeof payload !== "object") {
      logger.warn("Ignoring a webhook request whose body is not a JSON object");
      return accepted();
    }
    update = payload as TelegramUpdate;
  } catch (error) {
    logger.warn("Ignoring a webhook request with an invalid JSON body", {
      reason: error instanceof Error ? error.message : String(error),
    });
    return accepted();
  }

  // 3. Process the update. The bot itself never throws, but guard anyway so
  //    Telegram always receives HTTP 200.
  try {
    const bot = createBot(resolveBaseUrl(request));
    await bot.handleUpdate(update);
  } catch (error) {
    logger.error("Unhandled error while processing a Telegram update", error, {
      updateId: update.update_id,
    });
  }

  return accepted();
}
