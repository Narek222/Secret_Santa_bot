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

import { GET } from "@/app/api/welcome/route";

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
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(new Uint8Array([0, 1, 2, 3]), { status: 200 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/welcome", () => {
  it("renders an 800x420 Armenian welcome banner with festive pills and fonts", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(imageResponseMock).toHaveBeenCalledTimes(1);
    const [element, options] = imageResponseMock.mock.calls[0] ?? [];
    const text = collectText(element);

    expect(text).toContain("🎅");
    expect(text).toContain("🎄");
    expect(text).toContain("🎁");
    expect(text).toContain("✨");
    expect(text).toContain("ԳԱՂՏՆԻ ՍԱՆՏԱ");
    expect(text).toContain("Կազմակերպիր տոնական խաղ ընկերներիդ հետ 1 րոպեում");
    expect(text).toContain("📲 QR Հրավեր");
    expect(text).toContain("🕵️ Անանուն չատ");
    expect(text).toContain("💌 Բացիկներ");

    expect(options).toMatchObject({
      width: 800,
      height: 420,
      headers: { "Cache-Control": "no-store" },
    });
    const fonts =
      (options as { fonts?: Array<{ name: string; weight: number }> }).fonts ?? [];
    expect(fonts.map((font) => `${font.name}:${font.weight}`)).toEqual([
      "Noto Sans Armenian:400",
      "Noto Sans Armenian:700",
    ]);
  });
});
