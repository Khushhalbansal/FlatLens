import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-headline",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "FlatLens — Indian Real Estate Truth Layer",
  description:
    "X-ray vision for Indian rentals & homebuyers: real peak-hour commute, fake broker clickbait detection, live AQI & flood-bowl elevation, society mold/deposit history, and bulk flat comparison.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/leaflet/leaflet.css" />
      </head>
      <body className="min-h-full bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-[#D1FAE5] selection:text-[#065F46]">
        <ClerkProvider>{children}</ClerkProvider>
      </body>
    </html>
  );
}
