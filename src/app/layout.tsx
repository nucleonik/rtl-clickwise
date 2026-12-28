import type { Metadata } from "next";
import "./globals.css";

const orgName =
  process.env.NEXT_PUBLIC_ORG_NAME || "RTL ClickWise";

export const metadata: Metadata = {
  title: `${orgName} — Security Awareness Training`,
  description:
    "Organization security awareness training portal with video verification, MCQ assessments, and compliance reporting.",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
