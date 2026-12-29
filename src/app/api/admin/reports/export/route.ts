import { NextRequest, NextResponse } from "next/server";
import { listAssignments, listTrainings, listUsers } from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { escapeCsvCell, isOverdue } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const trainingId = searchParams.get("trainingId") || undefined;
    const status = searchParams.get("status") || undefined;
    const department = searchParams.get("department") || undefined;

    const [assignments, users, trainings] = await Promise.all([
      listAssignments(),
      listUsers(),
      listTrainings(),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const trainingMap = new Map(trainings.map((t) => [t.id, t]));

    const filtered = assignments
      .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
      .filter((a) => {
        const user = userMap.get(a.userId);
        const training = trainingMap.get(a.trainingId);
        if (!user || !training) return false;
        if (trainingId && a.trainingId !== trainingId) return false;
        if (department && (user.department || "Unassigned") !== department) {
          return false;
        }
        if (status === "OVERDUE") {
          return isOverdue(a.status, a.dueDate);
        }
        if (status && a.status !== status) return false;
        return true;
      });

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
      const user = userMap.get(a.userId)!;
      const training = trainingMap.get(a.trainingId)!;
      const dur = a.detectedDurationSec || training.durationSeconds || 1;
      const pct = a.videoCompletedAt
        ? 100
        : Math.min(100, Math.round((a.maxWatchedSecond / dur) * 100));
      return [
        user.name,
        user.email,
        user.department || "Unassigned",
        training.title,
        training.category,
        a.status,
        isOverdue(a.status, a.dueDate) ? "YES" : "NO",
        pct,
        a.bestScorePercent ?? "",
        a.attempts.length,
        a.dueDate ? a.dueDate.split("T")[0] : "",
        a.completedAt || "",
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
