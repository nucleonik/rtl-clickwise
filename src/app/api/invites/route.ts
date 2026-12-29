import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createInvitation,
  getUserByEmail,
  listInvitations,
  listUsers,
  revokePendingInvitesForEmail,
} from "@/lib/store";
import { generateInviteToken, requireAdmin } from "@/lib/auth";
import { getAppUrl, sendInviteEmail } from "@/lib/email";

const singleInviteSchema = z.object({
  email: z.string().email("Invalid email address"),
  name: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  role: z.enum(["ADMIN", "EMPLOYEE"]).default("EMPLOYEE"),
});

const bulkInviteSchema = z.object({
  invites: z.array(singleInviteSchema).min(1).max(200),
});

export async function GET() {
  try {
    await requireAdmin();

    const nowIso = new Date().toISOString();
    const [invitations, users] = await Promise.all([
      listInvitations(200),
      listUsers(),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));

    const formatted = invitations.map((inv) => {
      const inviter = userMap.get(inv.invitedById);
      return {
        ...inv,
        status:
          inv.status === "PENDING" && inv.expiresAt < nowIso
            ? "EXPIRED"
            : inv.status,
        invitedBy: inviter
          ? { name: inviter.name, email: inviter.email }
          : null,
      };
    });

    return NextResponse.json({ invitations: formatted });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/invites error:", err);
    return NextResponse.json(
      { error: "Failed to load invitations." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();

    const items = Array.isArray(body?.invites)
      ? bulkInviteSchema.parse(body).invites
      : [singleInviteSchema.parse(body)];

    const appUrl = getAppUrl();
    const results: Array<{
      email: string;
      status: "INVITED" | "SKIPPED_EXISTS" | "ERROR";
      inviteUrl?: string;
      emailStatus?: string;
      message?: string;
    }> = [];

    for (const item of items) {
      const normalizedEmail = item.email.trim().toLowerCase();

      const existingUser = await getUserByEmail(normalizedEmail);
      if (existingUser) {
        results.push({
          email: normalizedEmail,
          status: "SKIPPED_EXISTS",
          message: "Employee account already exists.",
        });
        continue;
      }

      await revokePendingInvitesForEmail(normalizedEmail);

      const { rawToken, tokenHash } = generateInviteToken();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const inviteUrl = `${appUrl}/invite/${rawToken}`;

      await createInvitation({
        email: normalizedEmail,
        name: item.name || null,
        department: item.department || null,
        role: item.role,
        tokenHash,
        inviteUrl:
          (process.env.EMAIL_PROVIDER || "console") === "console"
            ? inviteUrl
            : null,
        status: "PENDING",
        expiresAt: expiresAt.toISOString(),
        acceptedAt: null,
        invitedById: admin.id,
      });

      const emailRes = await sendInviteEmail({
        to: normalizedEmail,
        name: item.name,
        inviteUrl,
        expiresAt,
      });

      results.push({
        email: normalizedEmail,
        status: "INVITED",
        inviteUrl,
        emailStatus: emailRes.status,
      });
    }

    return NextResponse.json({ results }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Invalid invitation data." },
        { status: 400 }
      );
    }
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/invites error:", err);
    return NextResponse.json(
      { error: "Failed to send invitations." },
      { status: 500 }
    );
  }
}
