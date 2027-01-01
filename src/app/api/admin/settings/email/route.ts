import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";
import { requireAdmin } from "@/lib/auth";
import {
  deleteSystemEmailSettings,
  getSystemEmailSettings,
  saveSystemEmailSettings,
} from "@/lib/store";
import { encryptSecret } from "@/lib/crypto";
import { getOrgName, sendEmail } from "@/lib/email";

const saveEmailSettingsSchema = z.object({
  fromName: z
    .string()
    .trim()
    .min(2, "Sender display name is required.")
    .max(100),
  email: z.string().trim().email("Enter a valid sender email address."),
  appPassword: z.string().trim().max(256).optional().default(""),
  smtpHost: z
    .string()
    .trim()
    .min(3, "SMTP host is required.")
    .max(150)
    .default("smtp.gmail.com"),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(465),
  smtpSecure: z.boolean().default(true),
  verifyConnection: z.boolean().default(true),
});

const testEmailSchema = z.object({
  to: z.string().trim().email("Enter a valid recipient email address."),
});

function getEnvFallbackSummary() {
  const provider = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  const smtpUser = process.env.SMTP_USER || "";
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpSecure = process.env.SMTP_SECURE === "true";
  const rawFrom = process.env.EMAIL_FROM || "";
  const fromNameMatch = rawFrom.match(/^([^<]+)</);
  const fromName = (fromNameMatch?.[1]?.trim() || getOrgName()).replace(
    /RTL\s*ClickWise/gi,
    "RTL Shield"
  );

  return {
    provider,
    fromName,
    email: smtpUser,
    smtpHost,
    smtpPort,
    smtpSecure,
    hasPassword: Boolean(process.env.SMTP_PASS),
  };
}

export async function GET() {
  try {
    await requireAdmin();
    const saved = await getSystemEmailSettings();
    const envFallback = getEnvFallbackSummary();

    return NextResponse.json({
      source: saved ? "database" : envFallback.provider,
      settings: saved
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
        : null,
      envFallback,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/admin/settings/email error:", err);
    return NextResponse.json(
      { error: "Failed to load email settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = saveEmailSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email settings." },
        { status: 400 }
      );
    }

    const existing = await getSystemEmailSettings();
    const emailLower = parsed.data.email.toLowerCase();

    // Remove accidental whitespace when pasting Google App Passwords (e.g. "abcd efgh ijkl mnop")
    const cleanedInputPass = parsed.data.appPassword.replace(/\s+/g, "");

    if (!cleanedInputPass && !existing?.encryptedPass) {
      return NextResponse.json(
        {
          error:
            "App Password is required when configuring system email for the first time.",
        },
        { status: 400 }
      );
    }

    // If user is changing the email address, require entering the password for the new account
    if (
      existing &&
      existing.email.toLowerCase() !== emailLower &&
      !cleanedInputPass
    ) {
      return NextResponse.json(
        {
          error:
            "Enter the App Password for the new sender email address.",
        },
        { status: 400 }
      );
    }

    let encryptedPass = existing?.encryptedPass || "";
    let passToVerify = cleanedInputPass;

    if (cleanedInputPass) {
      encryptedPass = encryptSecret(cleanedInputPass);
    } else if (existing?.encryptedPass) {
      const { decryptSecret } = await import("@/lib/crypto");
      passToVerify = decryptSecret(existing.encryptedPass);
    }

    if (parsed.data.verifyConnection) {
      const transporter = nodemailer.createTransport({
        host: parsed.data.smtpHost,
        port: parsed.data.smtpPort,
        secure: parsed.data.smtpSecure,
        auth: {
          user: emailLower,
          pass: passToVerify,
        },
        connectionTimeout: 10000,
      });

      try {
        await transporter.verify();
      } catch (smtpErr) {
        const msg =
          smtpErr instanceof Error ? smtpErr.message : "SMTP connection failed";
        return NextResponse.json(
          {
            error: `SMTP verification failed: ${msg}. Double-check your email address, App Password, and SMTP host/port.`,
          },
          { status: 400 }
        );
      }
    }

    const saved = await saveSystemEmailSettings({
      fromName: parsed.data.fromName,
      email: emailLower,
      smtpHost: parsed.data.smtpHost,
      smtpPort: parsed.data.smtpPort,
      smtpSecure: parsed.data.smtpSecure,
      encryptedPass,
      updatedById: admin.id,
      updatedByEmail: admin.email,
    });

    return NextResponse.json({
      ok: true,
      settings: {
        fromName: saved.fromName,
        email: saved.email,
        smtpHost: saved.smtpHost,
        smtpPort: saved.smtpPort,
        smtpSecure: saved.smtpSecure,
        hasPassword: true,
        updatedAt: saved.updatedAt,
        updatedByEmail: saved.updatedByEmail,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("PUT /api/admin/settings/email error:", err);
    return NextResponse.json(
      { error: "Failed to save email settings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => ({}));
    const parsed = testEmailSchema.safeParse({
      to: body.to || admin.email,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid test recipient." },
        { status: 400 }
      );
    }

    const org = getOrgName();
    const result = await sendEmail({
      to: parsed.data.to,
      subject: `${org} — System Email Configuration Test`,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f7fa;padding:28px 16px;color:#111827;">
          <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
            <div style="font-size:12px;font-weight:600;color:#0369a1;">${org}</div>
            <h1 style="margin:6px 0 12px;font-size:18px;font-weight:600;color:#111827;">System email is working</h1>
            <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#4b5565;">
              This test message confirms that your portal&apos;s system SMTP account is connected and ready to deliver employee invitations, training notifications, reminders, and password reset links.
            </p>
            <p style="margin:0;font-size:12px;color:#6b7487;">
              Sent by ${admin.name} (${admin.email}) from Admin Settings.
            </p>
          </div>
        </div>
      `,
      text: `${org} — System email is working.\n\nThis test confirms your SMTP configuration is ready to deliver invitations, training notifications, reminders, and password reset links.`,
      type: "TEST",
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Failed to send test email." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: result.status,
      message:
        result.status === "LOGGED_DEV"
          ? `Test email logged in console mode (configure SMTP above to deliver real emails).`
          : `Test email sent to ${parsed.data.to}. Check your inbox to confirm delivery.`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/admin/settings/email error:", err);
    return NextResponse.json(
      { error: "Failed to send test email." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    await requireAdmin();
    await deleteSystemEmailSettings();
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("DELETE /api/admin/settings/email error:", err);
    return NextResponse.json(
      { error: "Failed to reset email settings." },
      { status: 500 }
    );
  }
}
