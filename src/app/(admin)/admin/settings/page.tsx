import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSystemEmailSettings } from "@/lib/store";
import { getOrgName } from "@/lib/email";
import { EmailSettingsClient } from "@/components/admin/EmailSettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") redirect("/login");

  const saved = await getSystemEmailSettings();

  const rawFrom = process.env.EMAIL_FROM || "";
  const fromNameMatch = rawFrom.match(/^([^<]+)</);
  const envFromName = (fromNameMatch?.[1]?.trim() || getOrgName()).replace(
    /RTL\s*ClickWise/gi,
    "RTL Shield"
  );

  const envFallback = {
    provider: (process.env.EMAIL_PROVIDER || "console").toLowerCase(),
    fromName: envFromName,
    email: process.env.SMTP_USER || "",
    smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
    smtpPort: Number(process.env.SMTP_PORT || 465),
    smtpSecure: process.env.SMTP_SECURE === "true",
    hasPassword: Boolean(process.env.SMTP_PASS),
  };

  return (
    <EmailSettingsClient
      initialSaved={
        saved
          ? {
              fromName: saved.fromName,
              email: saved.email,
              smtpHost: saved.smtpHost,
              smtpPort: saved.smtpPort,
              smtpSecure: saved.smtpSecure,
              hasPassword: Boolean(saved.encryptedPass),
              updatedAt: saved.updatedAt,
              updatedByEmail: saved.updatedByEmail,
            }
          : null
      }
      envFallback={envFallback}
      adminEmail={user.email}
    />
  );
}
