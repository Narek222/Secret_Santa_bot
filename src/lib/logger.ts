/**
 * Minimal structured logger. Vercel captures stdout/stderr, so plain JSON-ish
 * lines are enough and keep the bundle dependency-free.
 */

type LogContext = Record<string, unknown>;

function format(level: "info" | "warn" | "error", message: string, context?: LogContext): string {
  const base = `[secret-santa] ${level.toUpperCase()} ${message}`;
  if (!context) {
    return base;
  }
  const parts = Object.entries(context).map(([key, value]) => {
    if (value instanceof Error) {
      return `${key}=${JSON.stringify(value.message)}`;
    }
    return `${key}=${typeof value === "string" ? JSON.stringify(value) : String(value)}`;
  });
  return `${base} ${parts.join(" ")}`;
}

export const logger = {
  info(message: string, context?: LogContext): void {
    console.info(format("info", message, context));
  },
  warn(message: string, context?: LogContext): void {
    console.warn(format("warn", message, context));
  },
  error(message: string, error?: unknown, context?: LogContext): void {
    const merged: LogContext = { ...context };
    if (error !== undefined) {
      merged.error = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
    console.error(format("error", message, merged));
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
  },
};
