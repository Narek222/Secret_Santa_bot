import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";

import {
  CARD_CODE_MAX_LENGTH,
  CARD_MESSAGE_MAX_LENGTH,
  CARD_RECIPIENT_MAX_LENGTH,
} from "@/lib/constants";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CARD_WIDTH = 800;
const CARD_HEIGHT = 600;

// Noto Sans Armenian (Regular 400 and Bold 700) served by Google Fonts.
const FONT_REGULAR_URL =
  "https://fonts.gstatic.com/s/notosansarmenian/v47/ZgN0jOZKPa7CHqq0h37c7ReDUubm2SEdFXp7ig73qtTY5idb74R9UdM3y2nZLorxb60i.ttf";
const FONT_BOLD_URL =
  "https://fonts.gstatic.com/s/notosansarmenian/v47/ZgN0jOZKPa7CHqq0h37c7ReDUubm2SEdFXp7ig73qtTY5idb74R9UdM3y2nZLooWaK0i.ttf";

interface LoadedFonts {
  regular: ArrayBuffer;
  bold: ArrayBuffer;
}

let fontsPromise: Promise<LoadedFonts> | null = null;

async function fetchFont(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load font (HTTP ${response.status}): ${url}`);
  }
  return response.arrayBuffer();
}

/** Loads the Armenian font files once and reuses them for later requests. */
function loadFonts(): Promise<LoadedFonts> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([fetchFont(FONT_REGULAR_URL), fetchFont(FONT_BOLD_URL)])
      .then(([regular, bold]) => ({ regular, bold }))
      .catch((error: unknown) => {
        fontsPromise = null;
        throw error;
      });
  }
  return fontsPromise;
}

// Control characters are never useful on the rendered card.
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

/**
 * Decodes and safely truncates a query parameter for rendering.
 * `URLSearchParams` already performs percent-decoding; this additionally
 * removes stray control characters and bounds the text length.
 */
function safeCardParam(
  raw: string | null,
  maxLength: number,
  fallback: string,
): string {
  if (!raw) {
    return fallback;
  }
  const cleaned = raw.replace(CONTROL_CHARS_RE, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return fallback;
  }
  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

interface GiftCardParams {
  recipient: string;
  message: string;
  code: string;
  fonts: LoadedFonts;
}

function renderGiftCard({ recipient, message, code, fonts }: GiftCardParams): Response {
  const messageFontSize = message.length > 140 ? 21 : message.length > 100 ? 24 : 27;

  return new ImageResponse(
    (
      <div
        style={{
          width: `${CARD_WIDTH}px`,
          height: `${CARD_HEIGHT}px`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
          overflow: "hidden",
          padding: "42px 48px 34px",
          color: "#ffffff",
          fontFamily: '"Noto Sans Armenian", sans-serif',
          background:
            "linear-gradient(135deg, #6b0f1a 0%, #991b1b 42%, #b45309 76%, #d97706 100%)",
        }}
      >
        {/* Warm golden glow and festive ornaments */}
        <div
          style={{
            position: "absolute",
            top: "-140px",
            left: "-110px",
            width: "360px",
            height: "360px",
            display: "flex",
            borderRadius: "999px",
            background: "rgba(253, 230, 138, 0.12)",
            border: "2px solid rgba(253, 230, 138, 0.2)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-150px",
            right: "-120px",
            width: "400px",
            height: "400px",
            display: "flex",
            borderRadius: "999px",
            background: "rgba(255, 255, 255, 0.07)",
            border: "2px solid rgba(253, 230, 138, 0.18)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "58px",
            left: "66px",
            display: "flex",
            fontSize: "34px",
            color: "rgba(253, 230, 138, 0.35)",
          }}
        >
          ❄
        </div>
        <div
          style={{
            position: "absolute",
            top: "104px",
            right: "62px",
            display: "flex",
            fontSize: "28px",
            color: "rgba(253, 230, 138, 0.3)",
          }}
        >
          ❄
        </div>
        <div
          style={{
            position: "absolute",
            bottom: "92px",
            left: "74px",
            display: "flex",
            fontSize: "26px",
            color: "rgba(253, 230, 138, 0.28)",
          }}
        >
          ✨
        </div>
        <div
          style={{
            position: "absolute",
            top: "24px",
            left: "24px",
            right: "24px",
            bottom: "24px",
            display: "flex",
            borderRadius: "36px",
            border: "2px solid rgba(253, 230, 138, 0.45)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "34px",
            left: "34px",
            right: "34px",
            bottom: "34px",
            display: "flex",
            borderRadius: "28px",
            border: "1px solid rgba(255, 255, 255, 0.18)",
          }}
        />

        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            maxWidth: "660px",
            padding: "10px 26px",
            borderRadius: "999px",
            background: "rgba(0, 0, 0, 0.22)",
            border: "2px solid rgba(253, 230, 138, 0.55)",
            fontSize: "21px",
            fontWeight: 700,
            letterSpacing: "0.5px",
            lineHeight: 1.25,
            textAlign: "center",
            color: "#fef3c7",
          }}
        >
          🎄 ՇՆՈՐՀԱՎՈՐ ԱՄԱՆՈՐ ԵՎ ՍՈՒՐԲ ԾՆՈՒՆԴ
        </div>

        {/* Recipient */}
        <div
          style={{
            display: "flex",
            marginTop: "20px",
            maxWidth: "640px",
            fontSize: "29px",
            fontWeight: 700,
            lineHeight: 1.25,
            textAlign: "center",
            color: "#fef3c7",
          }}
        >
          Սիրելի՛ {recipient},
        </div>

        {/* Personalized wish box */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "650px",
            minHeight: "210px",
            marginTop: "18px",
            padding: "22px 30px",
            borderRadius: "26px",
            background: "rgba(255, 255, 255, 0.13)",
            border: "2px solid rgba(253, 230, 138, 0.65)",
            boxShadow: "0 16px 36px rgba(0, 0, 0, 0.22)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              fontSize: `${messageFontSize}px`,
              lineHeight: 1.42,
              textAlign: "center",
              color: "#ffffff",
            }}
          >
            «{message}»
          </div>
        </div>

        {/* Signature */}
        <div
          style={{
            display: "flex",
            marginTop: "auto",
            alignItems: "center",
            justifyContent: "center",
            maxWidth: "640px",
            fontSize: "21px",
            fontWeight: 700,
            lineHeight: 1.25,
            textAlign: "center",
            color: "rgba(255, 255, 255, 0.94)",
          }}
        >
          Քո Գաղտնի Սանտայից 🎅 • Խաղ #{code}
        </div>
      </div>
    ),
    {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      fonts: [
        { name: "Noto Sans Armenian", data: fonts.regular, weight: 400, style: "normal" },
        { name: "Noto Sans Armenian", data: fonts.bold, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const recipient = safeCardParam(searchParams.get("to"), CARD_RECIPIENT_MAX_LENGTH, "ընկեր");
  const message = safeCardParam(
    searchParams.get("msg"),
    CARD_MESSAGE_MAX_LENGTH,
    "Շնորհավոր Ամանոր և Սուրբ Ծնունդ",
  );
  const code = safeCardParam(searchParams.get("code"), CARD_CODE_MAX_LENGTH, "—");

  let fonts: LoadedFonts;
  try {
    fonts = await loadFonts();
  } catch (error) {
    logger.error("Failed to load the Armenian font for the gift card", error);
    return NextResponse.json({ error: "Failed to generate gift card" }, { status: 500 });
  }

  try {
    return renderGiftCard({ recipient, message, code, fonts });
  } catch (error) {
    logger.error("Failed to render the personalized holiday gift card", error);
    return NextResponse.json({ error: "Failed to generate gift card" }, { status: 500 });
  }
}
