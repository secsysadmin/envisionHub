import type { Metadata } from "next";
import { Source_Serif_4, Work_Sans } from "next/font/google";
import { connection } from "next/server";
import { DemoBanner } from "@/components/demo-banner";
import { isDemoMode } from "@/lib/config";
import "./globals.css";

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin", "latin-ext"],
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: { default: "EnVision Hub", template: "%s | EnVision Hub" },
  description:
    "Event information and registration for the EnVision Conference, presented by the Texas A&M Student Engineers’ Council.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  return (
    <html lang="en" className={`${sourceSerif.variable} ${workSans.variable}`}>
      <body>
        <a className="skip-link" href="#main">Skip to main content</a>
        {isDemoMode() ? <DemoBanner /> : null}
        {children}
      </body>
    </html>
  );
}
