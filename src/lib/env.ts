/**
 * Environment variable access.
 *
 * Every getter is lazy on purpose: the app must be importable (and buildable)
 * without secrets present, and a missing variable should surface as a clear
 * error only when the related feature is actually used.
 */

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  getTelegramBotToken(): string {
    return requireEnv("TELEGRAM_BOT_TOKEN");
  },

  /** Bot username without a leading "@". */
  getTelegramBotUsername(): string {
    return requireEnv("TELEGRAM_BOT_USERNAME").replace(/^@+/, "");
  },

  getSupabaseUrl(): string {
    return requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  },

  getSupabaseServiceRoleKey(): string {
    return requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  },

  /** Optional webhook secret token. Returns null when the check is disabled. */
  getWebhookSecretToken(): string | null {
    const value = process.env.WEBHOOK_SECRET_TOKEN?.trim();
    return value ? value : null;
  },
};
