import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getPasswordResetByTokenHash,
  getUserById,
  updatePasswordReset,
  updateUser,
} from "@/lib/store";
import { hashPassword, hashToken, setSessionCookie } from "@/lib/auth";

const resetSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const reset = await getPasswordResetByTokenHash(hashToken(token));

    if (!reset) {
      return NextResponse.json(
        { error: "This password reset link is invalid." },
        { status: 404 }
      );
    }
    if (reset.status === "USED") {
      return NextResponse.json(
        {
          error:
            "This password reset link has already been used. Please sign in with your new password.",
        },
        { status: 410 }
      );
    }
    if (reset.status === "REVOKED") {
      return NextResponse.json(
        {
          error:
            "This password reset link was superseded by a newer link. Check your latest email.",
        },
        { status: 410 }
      );
    }
    if (new Date(reset.expiresAt) < new Date()) {
      await updatePasswordReset(reset.id, { status: "EXPIRED" });
      return NextResponse.json(
        {
          error:
            "This password reset link has expired. Ask your Security Administrator for a new link.",
        },
        { status: 410 }
      );
    }

    const user = await getUserById(reset.userId);
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "This account is no longer active." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      reset: {
        email: user.email,
        name: user.name,
        expiresAt: reset.expiresAt,
      },
    });
  } catch (err) {
    console.error("Validate reset token error:", err);
    return NextResponse.json(
      { error: "Unable to validate password reset link." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await request.json();
    const parsed = resetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password." },
        { status: 400 }
      );
    }

    const reset = await getPasswordResetByTokenHash(hashToken(token));
    if (
      !reset ||
      reset.status !== "PENDING" ||
      new Date(reset.expiresAt) < new Date()
    ) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const user = await getUserById(reset.userId);
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "This account is no longer active." },
        { status: 403 }
      );
    }

    const newHash = await hashPassword(parsed.data.password);
    await updateUser(user.id, { passwordHash: newHash });
    await updatePasswordReset(reset.id, {
      status: "USED",
      usedAt: new Date().toISOString(),
    });

    const role = user.role === "ADMIN" ? "ADMIN" : "EMPLOYEE";
    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role,
      name: user.name,
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
      },
    });
  } catch (err) {
    console.error("Complete password reset error:", err);
    return NextResponse.json(
      { error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
