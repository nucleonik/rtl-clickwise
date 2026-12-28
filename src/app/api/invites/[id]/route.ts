import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateInviteToken, requireAdmin } from "@/lib/auth";
import { getAppUrl, sendInviteEmail } from "@/lib/email";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;

    const existing = await prisma.invitation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Invitation not found." },
        { status: 404 }
      );
    }
    if (existing.status === "ACCEPTED") {
      return NextResponse.json(
        { error: "Invitation has already been accepted." },
        { status: 400 }
      );
    }

    const { rawToken, tokenHash } = generateInviteToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    const inviteUrl = `${getAppUrl()}/invite/${rawToken}`;

    await prisma.invitation.update({
      where: { id },
      data: {
        tokenHash,
        status: "PENDING",
        expiresAt,
        inviteUrl:
          (process.env.EMAIL_PROVIDER || "console") === "console"
            ? inviteUrl
            : null,
      },
    });

    const emailRes = await sendInviteEmail({
      to: existing.email,
      name: existing.name,
      inviteUrl,
      expiresAt,
    });

    return NextResponse.json({
      ok: true,
      inviteUrl,
      emailStatus: emailRes.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("Resend invite error:", err);
    return NextResponse.json(
      { error: "Failed to resend invitation." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;

    await prisma.invitation.update({
      where: { id },
      data: { status: "REVOKED" },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to revoke invitation." },
      { status: 500 }
    );
  }
}
