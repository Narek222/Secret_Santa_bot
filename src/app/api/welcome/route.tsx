import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";

import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BANNER_WIDTH = 800;
const BANNER_HEIGHT = 420;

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

const PILLS = ["📲 QR Հրավեր", "🕵️ Անանուն չատ", "💌 Բացիկներ"] as const;

function renderWelcomeBanner(fonts: LoadedFonts): Response {
  return new ImageResponse(
    (
      <div
        style={{
          width: `${BANNER_WIDTH}px`,
          height: `${BANNER_HEIGHT}px`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
          padding: "44px 56px 36px",
          color: "#ffffff",
          fontFamily: '"Noto Sans Armenian", sans-serif',
          background: "linear-gradient(135deg, #7f1d1d 0%, #991b1b 50%, #14532d 100%)",
        }}
      >
        {/* Soft festive glows */}
        <div
          style={{
            position: "absolute",
            top: "-130px",
            left: "-110px",
            width: "320px",
            height: "320px",
            display: "flex",
            borderRadius: "999px",
            background: "rgba(253, 230, 138, 0.12)",
            border: "2px solid rgba(250, 204, 21, 0.18)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-150px",
            right: "-110px",
            width: "360px",
            height: "360px",
            display: "flex",
            borderRadius: "999px",
            background: "rgba(255, 255, 255, 0.07)",
            border: "2px solid rgba(250, 204, 21, 0.16)",
          }}
        />

        {/* Subtle golden border framing the banner */}
        <div
          style={{
            position: "absolute",
            top: "18px",
            left: "18px",
            right: "18px",
            bottom: "18px",
            display: "flex",
            borderRadius: "32px",
            border: "2px solid rgba(250, 204, 21, 0.35)",
          }}
        />

        {/* Festive ornaments */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "14px",
            fontSize: "30px",
            lineHeight: 1,
            marginBottom: "12px",
          }}
        >
          <div style={{ display: "flex" }}>🎅</div>
          <div style={{ display: "flex" }}>🎄</div>
          <div style={{ display: "flex" }}>🎁</div>
          <div style={{ display: "flex" }}>✨</div>
        </div>

        {/* Main title */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "60px",
            fontWeight: 700,
            letterSpacing: "2px",
            lineHeight: 1.1,
            textAlign: "center",
            color: "#fef3c7",
            textShadow: "0 6px 18px rgba(0, 0, 0, 0.35)",
          }}
        >
          ԳԱՂՏՆԻ ՍԱՆՏԱ
        </div>

        {/* Subtitle */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginTop: "14px",
            maxWidth: "660px",
            fontSize: "25px",
            fontWeight: 400,
            lineHeight: 1.35,
            textAlign: "center",
            color: "rgba(255, 255, 255, 0.94)",
          }}
        >
          Կազմակերպիր տոնական խաղ ընկերներիդ հետ 1 րոպեում
        </div>

        {/* Feature pills */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "28px",
          }}
        >
          {PILLS.map((pill) => (
            <div
              key={pill}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "10px 22px",
                borderRadius: "999px",
                backgroundColor: "rgba(0, 0, 0, 0.28)",
                border: "1px solid rgba(250, 204, 21, 0.35)",
                fontSize: "20px",
                fontWeight: 700,
                color: "#fef3c7",
                whiteSpace: "nowrap",
              }}
            >
              {pill}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      fonts: [
        { name: "Noto Sans Armenian", data: fonts.regular, weight: 400, style: "normal" },
        { name: "Noto Sans Armenian", data: fonts.bold, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET(): Promise<Response> {
  let fonts: LoadedFonts;
  try {
    fonts = await loadFonts();
  } catch (error) {
    logger.error("Failed to load the Armenian font for the welcome banner", error);
    return NextResponse.json({ error: "Failed to generate welcome banner" }, { status: 500 });
  }

  try {
    return renderWelcomeBanner(fonts);
  } catch (error) {
    logger.error("Failed to render the welcome banner", error);
    return NextResponse.json({ error: "Failed to generate welcome banner" }, { status: 500 });
  }
}
