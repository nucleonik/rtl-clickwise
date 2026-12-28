import { prisma } from "@/lib/db";
import {
  ReportsClient,
  ReportAssignmentRow,
  EmailLogRow,
} from "@/components/admin/ReportsClient";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const [assignments, trainings, emailLogs] = await Promise.all([
    prisma.trainingAssignment.findMany({
      orderBy: [{ assignedAt: "desc" }],
      include: {
        user: { select: { name: true, email: true, department: true } },
        training: {
          select: { id: true, title: true, durationSeconds: true },
        },
        _count: { select: { attempts: true } },
      },
    }),
    prisma.training.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
    }),
    prisma.emailLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const rows: ReportAssignmentRow[] = assignments.map((a) => {
    const dur = a.detectedDurationSec || a.training.durationSeconds || 1;
    const pct = a.videoCompletedAt
      ? 100
      : Math.min(100, Math.round((a.maxWatchedSecond / dur) * 100));

    return {
      id: a.id,
      employeeName: a.user.name,
      employeeEmail: a.user.email,
      department: a.user.department || "Unassigned",
      trainingId: a.training.id,
      trainingTitle: a.training.title,
      status: a.status,
      dueDate: a.dueDate ? a.dueDate.toISOString() : null,
      completedAt: a.completedAt ? a.completedAt.toISOString() : null,
      videoProgressPercent: pct,
      bestScorePercent: a.bestScorePercent,
      attemptsCount: a._count.attempts,
    };
  });

  const departments = Array.from(new Set(rows.map((r) => r.department))).sort();

  const logs: EmailLogRow[] = emailLogs.map((l) => ({
    id: l.id,
    recipient: l.recipient,
    subject: l.subject,
    type: l.type,
    status: l.status,
    preview: l.preview,
    error: l.error,
    createdAt: l.createdAt.toISOString(),
  }));

  return (
    <ReportsClient
      assignments={rows}
      trainings={trainings}
      departments={departments}
      emailLogs={logs}
      emailProvider={process.env.EMAIL_PROVIDER || "console"}
    />
  );
}
