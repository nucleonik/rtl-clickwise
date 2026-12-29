import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createAssignment,
  createUser,
  getInvitationByTokenHash,
  getUserByEmail,
  listTrainings,
  updateInvitation,
} from "@/lib/store";
import { hashPassword, hashToken, setSessionCookie } from "@/lib/auth";

const acceptSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(120),
  department: z.string().trim().max(120).optional(),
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
    const tokenHash = hashToken(token);

    const invite = await getInvitationByTokenHash(tokenHash);

    if (!invite) {
      return NextResponse.json(
        { error: "This invitation link is invalid." },
        { status: 404 }
      );
    }

    if (invite.status === "ACCEPTED") {
      return NextResponse.json(
        { error: "This invitation has already been used. Please sign in." },
        { status: 410 }
      );
    }

    if (invite.status === "REVOKED") {
      return NextResponse.json(
        { error: "This invitation has been revoked by your administrator." },
        { status: 410 }
      );
    }

    if (new Date(invite.expiresAt) < new Date()) {
      await updateInvitation(invite.id, { status: "EXPIRED" });
      return NextResponse.json(
        {
          error:
            "This invitation link has expired. Ask your administrator for a new invite.",
        },
        { status: 410 }
      );
    }

    return NextResponse.json({
      invite: {
        email: invite.email,
        name: invite.name || "",
        department: invite.department || "",
        role: invite.role,
        expiresAt: invite.expiresAt,
      },
    });
  } catch (err) {
    console.error("Validate invite error:", err);
    return NextResponse.json(
      { error: "Unable to validate invitation." },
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
    const tokenHash = hashToken(token);
    const body = await request.json();

    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid form details." },
        { status: 400 }
      );
    }

    const invite = await getInvitationByTokenHash(tokenHash);

    if (
      !invite ||
      invite.status !== "PENDING" ||
      new Date(invite.expiresAt) < new Date()
    ) {
      return NextResponse.json(
        { error: "This invitation link is invalid or has expired." },
        { status: 400 }
      );
    }

    const existingUser = await getUserByEmail(invite.email);
    if (existingUser) {
      return NextResponse.json(
        { error: "An account for this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const user = await createUser({
      email: invite.email,
      name: parsed.data.name,
      department: parsed.data.department || invite.department || null,
      role: invite.role,
      passwordHash,
      isActive: true,
    });

    await updateInvitation(invite.id, {
      status: "ACCEPTED",
      acceptedAt: new Date().toISOString(),
      inviteUrl: null,
    });

    // Auto-assign any active published trainings to newly onboarded employees
    if (user.role === "EMPLOYEE") {
      const trainings = await listTrainings();
      const published = trainings.filter((t) => t.status === "PUBLISHED");
      await Promise.all(
        published.map((t) =>
          createAssignment({
            userId: user.id,
            trainingId: t.id,
            dueDate: t.defaultDueDate,
          })
        )
      );
    }

    const role = user.role === "ADMIN" ? "ADMIN" : "EMPLOYEE";
    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role,
      name: user.name,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Accept invite error:", err);
    return NextResponse.json(
      { error: "Failed to complete registration." },
      { status: 500 }
    );
  }
}
