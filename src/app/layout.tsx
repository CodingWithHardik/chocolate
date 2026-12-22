import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Micro_5 } from "next/font/google";
import "./globals.css";

const pixel = Micro_5({ variable: "--font-pixel", weight: "400", subsets: ["latin"] });
const text = Libre_Franklin({ variable: "--font-text", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Wild Chocolate",
  description: "Chocolate cards are loose around you. Find them with your camera, grab them, keep them or eat them.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${pixel.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
