import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { isOverdue } from "@/lib/utils";

export async function GET() {
  try {
    await requireAdmin();

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
        assignments: {
          include: {
            training: { select: { id: true, title: true } },
          },
        },
      },
    });

    const formatted = users.map((u) => {
      const assigned = u.assignments.length;
      const completed = u.assignments.filter(
        (a) => a.status === "COMPLETED"
      ).length;
      const overdue = u.assignments.filter((a) =>
        isOverdue(a.status, a.dueDate)
      ).length;
      const scored = u.assignments.filter(
        (a) => typeof a.bestScorePercent === "number"
      );
      const avgScore =
        scored.length > 0
          ? Math.round(
              scored.reduce((s, a) => s + (a.bestScorePercent || 0), 0) /
                scored.length
            )
          : null;

      return {
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        department: u.department || "Unassigned",
        isActive: u.isActive,
        createdAt: u.createdAt,
        stats: {
          assigned,
          completed,
          pending: assigned - completed,
          overdue,
          avgScore,
        },
      };
    });

    const departments = Array.from(
      new Set(
        users
          .map((u) => u.department)
          .filter((d): d is string => Boolean(d && d.trim()))
      )
    ).sort();

    return NextResponse.json({ users: formatted, departments });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to load employees." },
      { status: 500 }
    );
  }
}

const patchUserSchema = z.object({
  userId: z.string(),
  isActive: z.boolean().optional(),
  department: z.string().trim().max(120).optional(),
  role: z.enum(["ADMIN", "EMPLOYEE"]).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    if (parsed.data.userId === admin.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own admin account." },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: parsed.data.userId },
      data: {
        ...(parsed.data.isActive !== undefined && {
          isActive: parsed.data.isActive,
        }),
        ...(parsed.data.department !== undefined && {
          department: parsed.data.department || null,
        }),
        ...(parsed.data.role !== undefined && { role: parsed.data.role }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        isActive: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to update employee." },
      { status: 500 }
    );
  }
}
