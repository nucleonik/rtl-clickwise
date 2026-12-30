import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createPasswordReset,
  getUserById,
  revokePendingPasswordResetsForUser,
} from "@/lib/store";
import { generateInviteToken, requireAdmin } from "@/lib/auth";
import { getAppUrl, sendPasswordResetEmail } from "@/lib/email";

const schema = z.object({
  userId: z.string().min(1, "userId is required."),
});

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing userId." },
        { status: 400 }
      );
    }

    const targetUser = await getUserById(parsed.data.userId);
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (!targetUser.isActive) {
      return NextResponse.json(
        {
          error:
            "This employee account is deactivated. Reactivate the account before sending a password reset link.",
        },
        { status: 400 }
      );
    }

    await revokePendingPasswordResetsForUser(targetUser.id);

    const { rawToken, tokenHash } = generateInviteToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    const resetUrl = `${getAppUrl()}/reset-password/${rawToken}`;

    await createPasswordReset({
      userId: targetUser.id,
      email: targetUser.email,
      tokenHash,
      status: "PENDING",
      expiresAt: expiresAt.toISOString(),
      usedAt: null,
      requestedByAdminId: admin.id,
    });

    const emailRes = await sendPasswordResetEmail({
      to: targetUser.email,
      name: targetUser.name,
      resetUrl,
      expiresAt,
    });

    if (!emailRes.ok) {
      return NextResponse.json(
        {
          error: `Reset link created, but email failed: ${emailRes.error}`,
          resetUrl,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      email: targetUser.email,
      name: targetUser.name,
      resetUrl,
      emailStatus: emailRes.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/admin/employees/reset-password error:", err);
    return NextResponse.json(
      { error: "Failed to send password reset link." },
      { status: 500 }
    );
  }
}
