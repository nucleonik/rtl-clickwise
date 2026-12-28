import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { escapeCsvCell, isOverdue } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const trainingId = searchParams.get("trainingId") || undefined;
    const status = searchParams.get("status") || undefined;
    const department = searchParams.get("department") || undefined;

    const assignments = await prisma.trainingAssignment.findMany({
      where: {
        ...(trainingId ? { trainingId } : {}),
        ...(status && status !== "OVERDUE" ? { status } : {}),
        ...(department ? { user: { department } } : {}),
      },
      orderBy: [{ assignedAt: "desc" }],
      include: {
        user: { select: { name: true, email: true, department: true } },
        training: {
          select: { title: true, category: true, durationSeconds: true },
        },
        _count: { select: { attempts: true } },
      },
    });

    const filtered =
      status === "OVERDUE"
        ? assignments.filter((a) => isOverdue(a.status, a.dueDate))
        : assignments;

    const header = [
      "Employee Name",
      "Email",
      "Department",
      "Training Title",
      "Category",
      "Status",
      "Overdue",
      "Video Progress %",
      "Best Quiz Score %",
      "Quiz Attempts",
      "Due Date",
      "Completed At",
      "Certificate Code",
    ];

    const rows = filtered.map((a) => {
      const dur = a.detectedDurationSec || a.training.durationSeconds || 1;
      const pct = a.videoCompletedAt
        ? 100
        : Math.min(100, Math.round((a.maxWatchedSecond / dur) * 100));
      return [
        a.user.name,
        a.user.email,
        a.user.department || "Unassigned",
        a.training.title,
        a.training.category,
        a.status,
        isOverdue(a.status, a.dueDate) ? "YES" : "NO",
        pct,
        a.bestScorePercent ?? "",
        a._count.attempts,
        a.dueDate ? a.dueDate.toISOString().split("T")[0] : "",
        a.completedAt ? a.completedAt.toISOString() : "",
        a.certificateCode || "",
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csv = [header.map(escapeCsvCell).join(","), ...rows].join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="security-training-compliance-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to export report." },
      { status: 500 }
    );
  }
}
