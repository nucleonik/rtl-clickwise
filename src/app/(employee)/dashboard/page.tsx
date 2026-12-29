import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
  Award,
  BookOpenCheck,
  TrendingUp,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { listAssignmentsByUser, listTrainings } from "@/lib/store";
import { formatDate, isOverdue } from "@/lib/utils";
import { formatDuration } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export default async function EmployeeDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [rawAssignments, trainings] = await Promise.all([
    listAssignmentsByUser(user.id),
    listTrainings(),
  ]);

  const trainingMap = new Map(trainings.map((t) => [t.id, t]));

  const assignments = rawAssignments
    .map((a) => {
      const training = trainingMap.get(a.trainingId);
      if (!training) return null;
      return { ...a, training };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return b.assignedAt.localeCompare(a.assignedAt);
    });

  const pending = assignments.filter((a) => a.status !== "COMPLETED");
  const completed = assignments.filter((a) => a.status === "COMPLETED");
  const overdueCount = pending.filter((a) =>
    isOverdue(a.status, a.dueDate)
  ).length;
  const scored = completed.filter(
    (a) => typeof a.bestScorePercent === "number"
  );
  const avgScore =
    scored.length > 0
      ? Math.round(
          scored.reduce((s, a) => s + (a.bestScorePercent || 0), 0) /
            scored.length
        )
      : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your pending security awareness modules and view your past
            training reports.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pending Trainings
            </span>
            <Clock className="h-5 w-5 text-blue-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {pending.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {overdueCount > 0 ? (
              <span className="font-medium text-red-600">
                {overdueCount} overdue
              </span>
            ) : (
              "All on schedule"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Completed
            </span>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {completed.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Of {assignments.length} total assigned
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Average Quiz Score
            </span>
            <TrendingUp className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {avgScore !== null ? `${avgScore}%` : "—"}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across completed assessments
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Compliance Status
            </span>
            <BookOpenCheck className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900">
            {overdueCount > 0 ? (
              <span className="text-red-600">Action Required</span>
            ) : pending.length > 0 ? (
              <span className="text-amber-600">Training Due</span>
            ) : (
              <span className="text-emerald-600">Up to Date</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Department: {user.department || "General"}
          </p>
        </div>
      </div>

      {/* Pending Trainings Section */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Pending &amp; Due Trainings
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {pending.length} pending
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h3 className="mt-3 text-base font-semibold text-emerald-950">
              You are all caught up!
            </h3>
            <p className="mt-1 text-sm text-emerald-800">
              You have no pending security awareness trainings due right now.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pending.map((a) => {
              const overdue = isOverdue(a.status, a.dueDate);
              const dur =
                a.detectedDurationSec || a.training.durationSeconds || 1;
              const watchPct = a.videoCompletedAt
                ? 100
                : Math.min(100, Math.round((a.maxWatchedSecond / dur) * 100));

              return (
                <div
                  key={a.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm transition hover:shadow-md ${
                    overdue ? "border-red-300" : "border-slate-200"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                        {a.training.category}
                      </span>
                      {overdue ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Overdue ({formatDate(a.dueDate)})
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">
                          Due: {formatDate(a.dueDate)}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900">
                      {a.training.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                      {a.training.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
                      <span>Video: {formatDuration(dur)}</span>
                      <span>·</span>
                      <span>{a.training.questions.length} MCQ Questions</span>
                      <span>·</span>
                      <span>Pass: {a.training.passingScorePercent}%</span>
                    </div>

                    {/* Watch Progress Bar */}
                    <div className="mt-4">
                      <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                        <span>
                          {a.videoCompletedAt
                            ? "Video Completed — Quiz Ready"
                            : watchPct > 0
                            ? "Video In Progress"
                            : "Not Started"}
                        </span>
                        <span>{watchPct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            a.videoCompletedAt
                              ? "bg-emerald-500"
                              : "bg-blue-600"
                          }`}
                          style={{ width: `${watchPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {a.attempts.length > 0
                        ? `Previous attempts: ${a.attempts.length}`
                        : "Mandatory training"}
                    </span>
                    <Link
                      href={`/trainings/${a.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
                    >
                      <PlayCircle className="h-4 w-4" />
                      {a.videoCompletedAt
                        ? "Take Quiz"
                        : watchPct > 0
                        ? "Resume Training"
                        : "Start Training"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Trainings & Compliance Report */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Past Trainings &amp; Completion Report
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {completed.length} completed
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {completed.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Your completed trainings, scores, and certificates will appear
              here once you pass a module.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Training Module</th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Completed On</th>
                    <th className="px-6 py-3.5">Quiz Score</th>
                    <th className="px-6 py-3.5">Attempts</th>
                    <th className="px-6 py-3.5 text-right">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completed.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        <Link
                          href={`/trainings/${a.id}`}
                          className="hover:text-blue-600"
                        >
                          {a.training.title}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {a.training.category}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {formatDate(a.completedAt)}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {a.bestScorePercent}% Passed
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {a.attempts.length}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/trainings/${a.id}/certificate`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Award className="h-3.5 w-3.5 text-blue-600" />
                          Certificate
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
