import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteUserCascade,
  listAssignments,
  listPhishingTargets,
  listUsers,
  updateUser,
} from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { calculateEmployeeRisk } from "@/lib/risk";
import { isOverdue } from "@/lib/utils";

export async function GET() {
  try {
    await requireAdmin();

    const [users, assignments, phishingTargets] = await Promise.all([
      listUsers(),
      listAssignments(),
      listPhishingTargets(),
    ]);

    const byUser = new Map<string, typeof assignments>();
    for (const a of assignments) {
      const arr = byUser.get(a.userId) || [];
      arr.push(a);
      byUser.set(a.userId, arr);
    }

    const phishByUser = new Map<string, typeof phishingTargets>();
    for (const t of phishingTargets) {
      const arr = phishByUser.get(t.userId) || [];
      arr.push(t);
      phishByUser.set(t.userId, arr);
    }

    const formatted = users.map((u) => {
      const userAssignments = byUser.get(u.id) || [];
      const assigned = userAssignments.length;
      const completed = userAssignments.filter(
        (a) => a.status === "COMPLETED"
      ).length;
      const overdue = userAssignments.filter((a) =>
        isOverdue(a.status, a.dueDate)
      ).length;
      const scored = userAssignments.filter(
        (a) => typeof a.bestScorePercent === "number"
      );
      const avgScore =
        scored.length > 0
          ? Math.round(
              scored.reduce((s, a) => s + (a.bestScorePercent || 0), 0) /
                scored.length
            )
          : null;

      const risk =
        u.role === "EMPLOYEE"
          ? calculateEmployeeRisk(
              u,
              userAssignments,
              phishByUser.get(u.id) || []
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
        riskScore: risk ? risk.score : null,
        riskLevel: risk ? risk.level : null,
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

    const updated = await updateUser(parsed.data.userId, {
      ...(parsed.data.isActive !== undefined && {
        isActive: parsed.data.isActive,
      }),
      ...(parsed.data.department !== undefined && {
        department: parsed.data.department || null,
      }),
      ...(parsed.data.role !== undefined && { role: parsed.data.role }),
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        department: updated.department,
        isActive: updated.isActive,
      },
    });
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

const deleteUserSchema = z.object({
  userId: z.string().min(1),
});

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = deleteUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing userId to delete." },
        { status: 400 }
      );
    }

    if (parsed.data.userId === admin.id) {
      return NextResponse.json(
        { error: "You cannot delete your own admin account." },
        { status: 400 }
      );
    }

    const result = await deleteUserCascade(parsed.data.userId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("DELETE /api/admin/employees error:", err);
    return NextResponse.json(
      { error: "Failed to delete employee." },
      { status: 500 }
    );
  }
}
