import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "SecretSantaArmenia — Գաղտնի Ձմեռ պապիկ",
  description:
    "Գաղտնի նվերների փոխանակման խաղ Telegram-ում․ ստեղծեք խաղ, հրավիրեք ընկերներին և վստահեք զույգերի բաշխումը բոտին։",
};

export const viewport: Viewport = {
  themeColor: "#0b3d2e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="hy">
      <body>{children}</body>
    </html>
  );
}
