import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { imageResponseMock, MockImageResponse } = vi.hoisted(() => {
  const imageResponseMock = vi.fn();

  class MockImageResponse extends Response {
    constructor(element: unknown, options: unknown) {
      super(new Uint8Array([1]), {
        status: 200,
        headers: { "content-type": "image/png" },
      });
      imageResponseMock(element, options);
    }
  }

  return { imageResponseMock, MockImageResponse };
});

vi.mock("next/og", () => ({ ImageResponse: MockImageResponse }));

import { GET } from "@/app/api/card/route";
import { CARD_MESSAGE_MAX_LENGTH } from "@/lib/constants";

interface ReactElementLike {
  props?: { children?: unknown };
}

/** Collects all text nodes rendered in a React element tree. */
function collectText(node: unknown): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(collectText).join("");
  }
  if (node && typeof node === "object" && "props" in node) {
    return collectText((node as ReactElementLike).props?.children);
  }
  return "";
}

beforeEach(() => {
  imageResponseMock.mockClear();
  // The route caches loaded fonts after the first request; a tiny fake body is enough.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(new Uint8Array([0, 1, 2, 3]), { status: 200 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/card", () => {
  it("renders an 800x600 Armenian card with decoded and truncated params", async () => {
    const longMessage = "Ամանոր ".repeat(40);
    const response = await GET(
      new Request(
        `https://bot.example.com/api/card?to=${encodeURIComponent(
          "Անի <Պետրոսյան>",
        )}&msg=${encodeURIComponent(longMessage)}&code=${encodeURIComponent("K7M2QX")}`,
      ),
    );

    expect(response.status).toBe(200);
    expect(imageResponseMock).toHaveBeenCalledTimes(1);
    const [element, options] = imageResponseMock.mock.calls[0] ?? [];
    const text = collectText(element);

    expect(text).toContain("🎄 ՇՆՈՐՀԱՎՈՐ ԱՄԱՆՈՐ ԵՎ ՍՈՒՐԲ ԾՆՈՒՆԴ");
    expect(text).toContain("Սիրելի՛ Անի <Պետրոսյան>,");

    const normalizedMessage = longMessage.replace(/\s+/g, " ").trim();
    const truncatedMessage = `${normalizedMessage
      .slice(0, CARD_MESSAGE_MAX_LENGTH - 1)
      .trimEnd()}…`;
    expect(text).toContain(`«${truncatedMessage}»`);
    expect(text).toContain("Քո Գաղտնի Սանտայից 🎅 • Խաղ #K7M2QX");

    expect(options).toMatchObject({
      width: 800,
      height: 600,
      headers: { "Cache-Control": "no-store" },
    });
    const fonts =
      (options as { fonts?: Array<{ name: string; weight: number }> }).fonts ?? [];
    expect(fonts.map((font) => `${font.name}:${font.weight}`)).toEqual([
      "Noto Sans Armenian:400",
      "Noto Sans Armenian:700",
    ]);
  });

  it("uses Armenian fallbacks and strips control characters from missing params", async () => {
    const response = await GET(
      new Request(
        `https://bot.example.com/api/card?to=${encodeURIComponent(
          "\u0000  ",
        )}&msg=${encodeURIComponent("  Շնորհավոր & Ծնունդ  ")}&code=`,
      ),
    );

    expect(response.status).toBe(200);
    const [element] = imageResponseMock.mock.calls[0] ?? [];
    const text = collectText(element);

    expect(text).toContain("Սիրելի՛ ընկեր,");
    expect(text).toContain("«Շնորհավոր & Ծնունդ»");
    expect(text).toContain("Քո Գաղտնի Սանտայից 🎅 • Խաղ #—");
  });
});
