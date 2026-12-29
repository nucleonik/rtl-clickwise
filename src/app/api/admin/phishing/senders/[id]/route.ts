import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { deletePhishingSender, getPhishingSenderById } from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const sender = await getPhishingSenderById(id);
    if (!sender) {
      return NextResponse.json(
        { error: "Sender account not found." },
        { status: 404 }
      );
    }

    const pass = decryptSecret(sender.encryptedPass);
    const transporter = nodemailer.createTransport({
      host: sender.smtpHost,
      port: sender.smtpPort,
      secure: sender.smtpSecure,
      auth: { user: sender.email, pass },
      connectionTimeout: 10000,
    });

    await transporter.verify();
    return NextResponse.json({ ok: true, message: "SMTP connection verified!" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "SMTP verification failed.";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await deletePhishingSender(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to delete sender account." },
      { status: 500 }
    );
  }
}
