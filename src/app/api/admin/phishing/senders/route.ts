import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";
import {
  createPhishingSender,
  listPhishingSenders,
} from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";

const createSenderSchema = z.object({
  label: z.string().trim().min(2, "Label is required.").max(100),
  fromName: z.string().trim().min(2, "Display From Name is required.").max(100),
  email: z.string().trim().email("Valid sender email is required."),
  appPassword: z.string().trim().min(6, "App password is required.").max(200),
  smtpHost: z.string().trim().min(3).max(150).default("smtp.gmail.com"),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(465),
  smtpSecure: z.boolean().default(true),
  verifyConnection: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();
    const senders = await listPhishingSenders();
    return NextResponse.json({
      senders: senders.map((s) => ({
        id: s.id,
        label: s.label,
        fromName: s.fromName,
        email: s.email,
        smtpHost: s.smtpHost,
        smtpPort: s.smtpPort,
        smtpSecure: s.smtpSecure,
        createdAt: s.createdAt,
      })),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/admin/phishing/senders error:", err);
    return NextResponse.json(
      { error: "Failed to load sender accounts." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = createSenderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sender details." },
        { status: 400 }
      );
    }

    // Gmail App Passwords are often copied with spaces (e.g. "abcd efgh ijkl mnop")
    const cleanedPassword =
      parsed.data.smtpHost.toLowerCase().includes("gmail")
        ? parsed.data.appPassword.replace(/\s+/g, "")
        : parsed.data.appPassword;

    if (parsed.data.verifyConnection) {
      try {
        const transporter = nodemailer.createTransport({
          host: parsed.data.smtpHost,
          port: parsed.data.smtpPort,
          secure: parsed.data.smtpSecure,
          auth: {
            user: parsed.data.email.toLowerCase(),
            pass: cleanedPassword,
          },
          connectionTimeout: 10000,
        });
        await transporter.verify();
      } catch (smtpErr) {
        const detail =
          smtpErr instanceof Error ? smtpErr.message : "SMTP login failed.";
        return NextResponse.json(
          {
            error: `SMTP verification failed: ${detail}. Check the email, App Password, and host/port.`,
          },
          { status: 400 }
        );
      }
    }

    const encryptedPass = encryptSecret(cleanedPassword);
    const created = await createPhishingSender({
      label: parsed.data.label,
      fromName: parsed.data.fromName,
      email: parsed.data.email.toLowerCase(),
      smtpHost: parsed.data.smtpHost,
      smtpPort: parsed.data.smtpPort,
      smtpSecure: parsed.data.smtpSecure,
      encryptedPass,
      createdById: admin.id,
    });

    return NextResponse.json(
      {
        sender: {
          id: created.id,
          label: created.label,
          fromName: created.fromName,
          email: created.email,
          smtpHost: created.smtpHost,
          smtpPort: created.smtpPort,
          smtpSecure: created.smtpSecure,
          createdAt: created.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/admin/phishing/senders error:", err);
    return NextResponse.json(
      { error: "Failed to save demo sender account." },
      { status: 500 }
    );
  }
}
