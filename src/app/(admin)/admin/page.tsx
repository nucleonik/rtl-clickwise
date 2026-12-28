import Link from "next/link";
import {
  Users,
  MailPlus,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  PlusCircle,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { formatDate, isOverdue } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [activeEmployees, pendingInvitesCount, trainings, assignments] =
    await Promise.all([
      prisma.user.count({
        where: { role: "EMPLOYEE", isActive: true },
      }),
      prisma.invitation.count({
        where: { status: "PENDING", expiresAt: { gt: new Date() } },
      }),
      prisma.training.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          category: true,
          status: true,
          _count: { select: { questions: true } },
        },
      }),
      prisma.trainingAssignment.findMany({
        select: {
          id: true,
          trainingId: true,
          status: true,
          dueDate: true,
          bestScorePercent: true,
          completedAt: true,
          user: { select: { name: true, email: true, department: true } },
          training: { select: { title: true } },
        },
      }),
    ]);

  const totalAssignments = assignments.length;
  const completedAssignments = assignments.filter(
    (a) => a.status === "COMPLETED"
  ).length;
  const overdueAssignments = assignments.filter((a) =>
    isOverdue(a.status, a.dueDate)
  ).length;
  const overallCompletionRate =
    totalAssignments > 0
      ? Math.round((completedAssignments / totalAssignments) * 100)
      : 0;

  const scored = assignments.filter(
    (a) => typeof a.bestScorePercent === "number"
  );
  const avgQuizScore =
    scored.length > 0
      ? Math.round(
          scored.reduce((sum, a) => sum + (a.bestScorePercent || 0), 0) /
            scored.length
        )
      : null;

  // Group assignment counts per training in memory (avoids duplicate table scan)
  const trainingStatsMap = new Map<
    string,
    { total: number; completed: number }
  >();
  for (const a of assignments) {
    const entry = trainingStatsMap.get(a.trainingId) || {
      total: 0,
      completed: 0,
    };
    entry.total++;
    if (a.status === "COMPLETED") entry.completed++;
    trainingStatsMap.set(a.trainingId, entry);
  }

  const recentCompletions = assignments
    .filter((a) => a.status === "COMPLETED" && a.completedAt)
    .sort(
      (a, b) =>
        (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0)
    )
    .slice(0, 6);

  // Department compliance aggregation
  const deptMap = new Map<string, { total: number; completed: number }>();
  for (const a of assignments) {
    const dept = a.user.department || "Unassigned";
    const entry = deptMap.get(dept) || { total: 0, completed: 0 };
    entry.total++;
    if (a.status === "COMPLETED") entry.completed++;
    deptMap.set(dept, entry);
  }
  const departmentStats = Array.from(deptMap.entries())
    .map(([name, val]) => ({
      name,
      total: val.total,
      completed: val.completed,
      rate: val.total > 0 ? Math.round((val.completed / val.total) * 100) : 0,
    }))
    .sort((a, b) => b.rate - a.rate);

  return (
    <div className="space-y-8">
      {/* Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Security Awareness Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor organization-wide employee completion, quiz performance, and
            active security campaigns.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/employees"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <MailPlus className="h-4 w-4 text-blue-600" />
            Invite Employees
          </Link>
          <Link
            href="/admin/trainings/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <PlusCircle className="h-4 w-4" />
            New Training Module
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Active Employees
            </span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {activeEmployees}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {pendingInvitesCount} pending invite(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Completion Rate
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {overallCompletionRate}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {completedAssignments} / {totalAssignments} assignments
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Overdue
            </span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <div
            className={`mt-2 text-3xl font-bold ${
              overdueAssignments > 0 ? "text-red-600" : "text-slate-900"
            }`}
          >
            {overdueAssignments}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Past due date incomplete
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Avg Quiz Score
            </span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {avgQuizScore !== null ? `${avgQuizScore}%` : "—"}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across {scored.length} graded modules
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Training Modules
            </span>
            <BookOpen className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {trainings.filter((t) => t.status === "PUBLISHED").length}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {trainings.filter((t) => t.status === "DRAFT").length} draft(s)
          </p>
        </div>
      </div>

      {/* Main Grid: Campaign Progress + Department Compliance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Training Modules Completion */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Training Module Progress
            </h2>
            <Link
              href="/admin/trainings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Manage Trainings
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {trainings.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No trainings created yet.
            </p>
          ) : (
            <div className="space-y-4">
              {trainings.slice(0, 6).map((t) => {
                const tStats = trainingStatsMap.get(t.id) || {
                  total: 0,
                  completed: 0,
                };
                const total = tStats.total;
                const done = tStats.completed;
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/admin/trainings/${t.id}/edit`}
                          className="font-semibold text-sm text-slate-900 hover:text-blue-600"
                        >
                          {t.title}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {t.category} · {t._count.questions} MCQs ·{" "}
                          <span className="font-medium">{t.status}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-slate-900">
                          {pct}%
                        </div>
                        <div className="text-xs text-slate-500">
                          {done}/{total} completed
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Department Compliance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Department Compliance
            </h2>
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Full Report
            </Link>
          </div>

          {departmentStats.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Assign a training to view department completion metrics.
            </p>
          ) : (
            <div className="space-y-4">
              {departmentStats.map((d) => (
                <div key={d.name}>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-slate-800">{d.name}</span>
                    <span className="text-slate-600">
                      {d.completed}/{d.total} ({d.rate}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        d.rate >= 80
                          ? "bg-emerald-500"
                          : d.rate >= 50
                          ? "bg-amber-500"
                          : "bg-red-500"
                      }`}
                      style={{ width: `${d.rate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Completions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Recent Training Completions
          </h2>
          <Link
            href="/admin/reports"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View All Progress →
          </Link>
        </div>

        {recentCompletions.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            No employees have completed a training yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="pb-3 font-semibold">Employee</th>
                  <th className="pb-3 font-semibold">Department</th>
                  <th className="pb-3 font-semibold">Training</th>
                  <th className="pb-3 font-semibold">Score</th>
                  <th className="pb-3 font-semibold text-right">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentCompletions.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 font-medium text-slate-900">
                      {c.user.name}
                      <div className="text-xs font-normal text-slate-500">
                        {c.user.email}
                      </div>
                    </td>
                    <td className="py-3 text-slate-600">
                      {c.user.department || "Unassigned"}
                    </td>
                    <td className="py-3 text-slate-800">{c.training.title}</td>
                    <td className="py-3">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {c.bestScorePercent}%
                      </span>
                    </td>
                    <td className="py-3 text-right text-xs text-slate-500">
                      {formatDate(c.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
