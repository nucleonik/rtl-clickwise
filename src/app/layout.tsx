import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { NavigationFeedback } from "@/components/NavigationFeedback";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

const rawOrgName = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const orgName = rawOrgName.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

export const metadata: Metadata = {
  title: `${orgName} — Security Awareness Training`,
  description:
    "Organization security awareness training portal with video verification, MCQ assessments, phishing readiness, and compliance reporting.",
  icons: {
    icon: "/logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f5f7fa",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#f5f7fa] font-sans text-[#111827] antialiased selection:bg-[#0369a1]/15 selection:text-[#0c4a6e]">
        <Suspense fallback={null}>
          <NavigationFeedback />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
