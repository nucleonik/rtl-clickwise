import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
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

    const invite = await prisma.invitation.findUnique({
      where: { tokenHash },
    });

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

    if (invite.expiresAt < new Date()) {
      await prisma.invitation.update({
        where: { id: invite.id },
        data: { status: "EXPIRED" },
      });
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

    const invite = await prisma.invitation.findUnique({
      where: { tokenHash },
    });

    if (!invite || invite.status !== "PENDING" || invite.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This invitation link is invalid or has expired." },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: invite.email },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "An account for this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: invite.email,
          name: parsed.data.name,
          department: parsed.data.department || invite.department || null,
          role: invite.role,
          passwordHash,
          isActive: true,
        },
      });

      await tx.invitation.update({
        where: { id: invite.id },
        data: {
          status: "ACCEPTED",
          acceptedAt: new Date(),
          inviteUrl: null,
        },
      });

      // Auto-assign any active published trainings to newly onboarded employees
      if (created.role === "EMPLOYEE") {
        const activeTrainings = await tx.training.findMany({
          where: { status: "PUBLISHED" },
          select: { id: true, defaultDueDate: true },
        });
        for (const t of activeTrainings) {
          await tx.trainingAssignment.create({
            data: {
              userId: created.id,
              trainingId: t.id,
              status: "NOT_STARTED",
              dueDate: t.defaultDueDate,
            },
          });
        }
      }

      return created;
    });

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
