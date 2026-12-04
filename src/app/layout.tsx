import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { CustomCursor } from "@/components/ui/CustomCursor";

const geistSans = localFont({
  src: "./fonts/geist-sans.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

const anton = localFont({
  src: "./fonts/anton.woff2",
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KHEVCRAFT — King Khevin L. Curso | Developer Portfolio & Resume",
  description:
    "Interactive 3D web developer portfolio and resume of King Khevin L. Curso, BSIT in Business Analytics student at Laguna University.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${anton.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-bg text-fg font-sans antialiased">
        <CustomCursor />
        {children}
      </body>
    </html>
  );
}
