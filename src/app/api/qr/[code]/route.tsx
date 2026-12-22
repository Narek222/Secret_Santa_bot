import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import QRCode from "qrcode";

import { buildInviteLink, normalizeRoomCode } from "@/lib/codes";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CARD_WIDTH = 800;
const CARD_HEIGHT = 1000;

// Noto Sans Armenian (Regular 400 and Bold 700) served by Google Fonts.
const FONT_REGULAR_URL =
  "https://fonts.gstatic.com/s/notosansarmenian/v47/ZgN0jOZKPa7CHqq0h37c7ReDUubm2SEdFXp7ig73qtTY5idb74R9UdM3y2nZLorxb60i.ttf";
const FONT_BOLD_URL =
  "https://fonts.gstatic.com/s/notosansarmenian/v47/ZgN0jOZKPa7CHqq0h37c7ReDUubm2SEdFXp7ig73qtTY5idb74R9UdM3y2nZLooWaK0i.ttf";

interface QrRoomRow {
  code: string;
  budget: string | null;
}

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

async function loadRoom(rawCode: string): Promise<QrRoomRow | null> {
  const code = normalizeRoomCode(rawCode);
  const { data, error } = await getSupabaseAdmin()
    .from("rooms")
    .select("code, budget")
    .eq("code", code)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load room ${code}: ${error.message}`);
  }
  return (data as QrRoomRow | null) ?? null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
): Promise<Response> {
  const { code: rawCode } = await params;

  let room: QrRoomRow | null;
  try {
    room = await loadRoom(rawCode);
  } catch (error) {
    logger.error("Failed to load the room for the QR invite card", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  try {
    const botUsername = env.getTelegramBotUsername();
    const inviteUrl = buildInviteLink(botUsername, room.code);

    const [fonts, qrSvg] = await Promise.all([
      loadFonts(),
      QRCode.toString(inviteUrl, {
        type: "svg",
        margin: 1,
        color: { dark: "#14532d", light: "#ffffff" },
      }),
    ]);
    const qrSrc = `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`;
    const budget = room.budget?.trim();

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
            padding: "56px 52px 40px",
            color: "#ffffff",
            fontFamily: '"Noto Sans Armenian", sans-serif',
            background: "linear-gradient(135deg, #7f1d1d 0%, #991b1b 45%, #14532d 100%)",
          }}
        >
          {/* Decorative ornaments */}
          <div
            style={{
              position: "absolute",
              top: "-90px",
              left: "-90px",
              width: "280px",
              height: "280px",
              display: "flex",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.06)",
              border: "2px solid rgba(255, 255, 255, 0.12)",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "-110px",
              right: "-80px",
              width: "320px",
              height: "320px",
              display: "flex",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.05)",
              border: "2px solid rgba(255, 255, 255, 0.1)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "86px",
              right: "58px",
              display: "flex",
              fontSize: "44px",
              color: "rgba(255, 255, 255, 0.22)",
            }}
          >
            ❄
          </div>
          <div
            style={{
              position: "absolute",
              top: "220px",
              left: "48px",
              display: "flex",
              width: "18px",
              height: "18px",
              borderRadius: "999px",
              background: "rgba(253, 230, 138, 0.35)",
              border: "2px solid rgba(253, 230, 138, 0.45)",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "150px",
              left: "58px",
              display: "flex",
              fontSize: "40px",
              color: "rgba(255, 255, 255, 0.16)",
            }}
          >
            ❄
          </div>
          <div
            style={{
              position: "absolute",
              top: "440px",
              right: "42px",
              display: "flex",
              width: "16px",
              height: "16px",
              borderRadius: "999px",
              background: "rgba(253, 230, 138, 0.3)",
              border: "2px solid rgba(253, 230, 138, 0.4)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "26px",
              left: "26px",
              right: "26px",
              bottom: "26px",
              display: "flex",
              borderRadius: "44px",
              border: "2px solid rgba(255, 255, 255, 0.2)",
            }}
          />

          {/* Header badge and subtitle */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "12px 34px",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.14)",
              border: "1px solid rgba(255, 255, 255, 0.35)",
              fontSize: "40px",
              fontWeight: 700,
              letterSpacing: "1px",
              textAlign: "center",
            }}
          >
            🎅 ԳԱՂՏՆԻ ՍԱՆՏԱ
          </div>
          <div
            style={{
              display: "flex",
              marginTop: "18px",
              width: "640px",
              justifyContent: "center",
              textAlign: "center",
              fontSize: "25px",
              fontWeight: 400,
              color: "rgba(255, 255, 255, 0.92)",
            }}
          >
            Սկանավորիր QR կոդը՝ խաղին միանալու համար
          </div>

          {/* Center white card with the QR code */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "32px",
              padding: "26px 42px 34px",
              backgroundColor: "#ffffff",
              borderRadius: "32px",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.38)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "58px",
                height: "58px",
                marginBottom: "10px",
                borderRadius: "999px",
                backgroundColor: "#fef3c7",
                border: "3px solid #f59e0b",
                fontSize: "30px",
              }}
            >
              🎁
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrSrc}
              width={420}
              height={420}
              alt=""
              style={{ width: "420px", height: "420px" }}
            />
          </div>

          {/* Info pills */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              marginTop: "28px",
              maxWidth: "680px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "6px 8px",
                padding: "12px 26px",
                borderRadius: "999px",
                backgroundColor: "rgba(0, 0, 0, 0.28)",
                border: "1px solid rgba(255, 255, 255, 0.25)",
                fontSize: "25px",
                fontWeight: 700,
              }}
            >
              Խաղի կոդը՝ #{room.code}
            </div>
            {budget ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "6px 8px",
                  padding: "12px 26px",
                  borderRadius: "999px",
                  backgroundColor: "rgba(0, 0, 0, 0.28)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  fontSize: "25px",
                  fontWeight: 400,
                  textAlign: "center",
                }}
              >
                Բյուջե՝ {budget}
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              marginTop: "auto",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 400,
              color: "rgba(255, 255, 255, 0.85)",
            }}
          >
            @{botUsername}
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
  } catch (error) {
    logger.error("Failed to render the QR invite card", error, { code: room.code });
    return NextResponse.json({ error: "Failed to generate QR card" }, { status: 500 });
  }
}
