import {
  getSystemEmailSettings,
  listAssignments,
  listEmailLogs,
  listTrainings,
  listUsers,
} from "@/lib/store";
import {
  ReportsClient,
  ReportAssignmentRow,
  EmailLogRow,
} from "@/components/admin/ReportsClient";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const [assignments, users, trainings, emailLogs, savedEmail] =
    await Promise.all([
      listAssignments(),
      listUsers(),
      listTrainings(),
      listEmailLogs(100),
      getSystemEmailSettings().catch(() => null),
    ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const trainingMap = new Map(trainings.map((t) => [t.id, t]));

  const rows: ReportAssignmentRow[] = assignments
    .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
    .map((a) => {
      const user = userMap.get(a.userId);
      const training = trainingMap.get(a.trainingId);
      if (!user || !training) return null;

      const dur = a.detectedDurationSec || training.durationSeconds || 1;
      const pct = a.videoCompletedAt
        ? 100
        : Math.min(100, Math.round((a.maxWatchedSecond / dur) * 100));

      return {
        id: a.id,
        employeeName: user.name,
        employeeEmail: user.email,
        department: user.department || "Unassigned",
        trainingId: training.id,
        trainingTitle: training.title,
        status: a.status,
        dueDate: a.dueDate,
        completedAt: a.completedAt,
        videoProgressPercent: pct,
        bestScorePercent: a.bestScorePercent,
        attemptsCount: a.attempts.length,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const departments = Array.from(new Set(rows.map((r) => r.department))).sort();

  const logs: EmailLogRow[] = emailLogs.map((l) => ({
    id: l.id,
    recipient: l.recipient,
    subject: l.subject,
    type: l.type,
    status: l.status,
    preview: l.preview,
    error: l.error,
    createdAt: l.createdAt,
  }));

  return (
    <ReportsClient
      assignments={rows}
      trainings={trainings.map((t) => ({ id: t.id, title: t.title }))}
      departments={departments}
      emailLogs={logs}
      emailProvider={
        savedEmail
          ? `smtp (${savedEmail.email})`
          : process.env.EMAIL_PROVIDER || "console"
      }
    />
  );
}
