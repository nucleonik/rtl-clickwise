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
  ShieldAlert,
  Gauge,
} from "lucide-react";
import {
  listAssignments,
  listInvitations,
  listPhishingTargets,
  listTrainings,
  listUsers,
} from "@/lib/store";
import { calculateOrganizationRisk, type RiskLevel } from "@/lib/risk";
import { formatDate, isOverdue } from "@/lib/utils";

export const dynamic = "force-dynamic";

function riskBadgeClass(level: RiskLevel): string {
  if (level === "HIGH") return "bg-red-100 text-red-700";
  if (level === "MEDIUM") return "bg-amber-100 text-amber-800";
  return "bg-emerald-100 text-emerald-800";
}

function riskBarClass(level: RiskLevel): string {
  if (level === "HIGH") return "bg-red-500";
  if (level === "MEDIUM") return "bg-amber-500";
  return "bg-emerald-500";
}

function riskLabel(level: RiskLevel): string {
  if (level === "HIGH") return "High Risk";
  if (level === "MEDIUM") return "Medium Risk";
  return "Low Risk";
}

export default async function AdminOverviewPage() {
  const nowIso = new Date().toISOString();
  const [users, invitations, trainings, assignments, phishingTargets] =
    await Promise.all([
      listUsers(),
      listInvitations(500),
      listTrainings(),
      listAssignments(),
      listPhishingTargets(),
    ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const trainingMap = new Map(trainings.map((t) => [t.id, t]));

  const activeEmployees = users.filter(
    (u) => u.role === "EMPLOYEE" && u.isActive
  ).length;
  const pendingInvitesCount = invitations.filter(
    (i) => i.status === "PENDING" && i.expiresAt > nowIso
  ).length;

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

  const riskSummary = calculateOrganizationRisk({
    users,
    assignments,
    phishingTargets,
  });

  const trainingStatsMap = new Map<
    string,
    { total: number; completed: number }
  >();
  for (const a of assignments) {
    const tEntry = trainingStatsMap.get(a.trainingId) || {
      total: 0,
      completed: 0,
    };
    tEntry.total++;
    if (a.status === "COMPLETED") tEntry.completed++;
    trainingStatsMap.set(a.trainingId, tEntry);
  }

  const recentCompletions = assignments
    .filter((a) => a.status === "COMPLETED" && a.completedAt)
    .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""))
    .slice(0, 6)
    .map((a) => ({
      ...a,
      user: userMap.get(a.userId),
      training: trainingMap.get(a.trainingId),
    }))
    .filter((a) => a.user && a.training);

  return (
    <div className="space-y-8">
      {/* Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Security Awareness Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Executive risk scoring, training compliance, quiz performance, and
            simulated phishing readiness.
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {/* Executive Org Risk Score KPI */}
        <div
          className={`rounded-2xl border bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-2 ${
            riskSummary.orgRiskLevel === "HIGH"
              ? "border-red-200"
              : riskSummary.orgRiskLevel === "MEDIUM"
              ? "border-amber-200"
              : "border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Organization Risk Score
            </span>
            <Gauge className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold text-slate-900">
              {riskSummary.orgRiskScore}
              <span className="text-sm font-medium text-slate-400"> / 100</span>
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${riskBadgeClass(
                riskSummary.orgRiskLevel
              )}`}
            >
              {riskLabel(riskSummary.orgRiskLevel)}
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${riskBarClass(
                riskSummary.orgRiskLevel
              )}`}
              style={{ width: `${Math.max(4, riskSummary.orgRiskScore)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {riskSummary.highRiskCount > 0 ? (
              <span className="font-semibold text-red-600">
                {riskSummary.highRiskCount} high-risk employee(s) need attention
              </span>
            ) : (
              "Based on phishing clicks, overdue trainings & failed quizzes"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Active Staff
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
              Completion
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {overallCompletionRate}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {completedAssignments} / {totalAssignments} done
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
          <p className="mt-1 text-xs text-slate-500">Past due incomplete</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Avg Quiz
            </span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {avgQuizScore !== null ? `${avgQuizScore}%` : "—"}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {trainings.filter((t) => t.status === "PUBLISHED").length} published
            module(s)
          </p>
        </div>
      </div>

      {/* Main Grid: Employee Risk Watchlist + Department Risk & Compliance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Employee Risk Score Breakdown */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-blue-600" />
                Employee Risk Scores (0–100)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked highest to lowest from phishing clicks, overdue modules,
                and failed quizzes.
              </p>
            </div>
            <Link
              href="/admin/employees"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              All Employees
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {riskSummary.employeeRisks.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No active employees yet. Invite employees to track security risk
              scores.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="pb-2.5 font-semibold">Employee</th>
                    <th className="pb-2.5 font-semibold">Risk Score</th>
                    <th className="pb-2.5 font-semibold text-center">
                      Phish Clicks
                    </th>
                    <th className="pb-2.5 font-semibold text-center">
                      Overdue
                    </th>
                    <th className="pb-2.5 font-semibold text-center">
                      Failed Quizzes
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {riskSummary.employeeRisks.slice(0, 8).map((emp) => (
                    <tr key={emp.userId} className="hover:bg-slate-50/70">
                      <td className="py-3">
                        <div className="font-semibold text-slate-900">
                          {emp.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {emp.department} · {emp.email}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${riskBadgeClass(
                              emp.level
                            )}`}
                          >
                            {emp.score} · {riskLabel(emp.level)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${riskBarClass(
                              emp.level
                            )}`}
                            style={{ width: `${Math.max(4, emp.score)}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`text-xs font-semibold ${
                            emp.phishingClicks > 0
                              ? "text-red-600"
                              : "text-slate-400"
                          }`}
                        >
                          {emp.phishingClicks}
                        </span>
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`text-xs font-semibold ${
                            emp.overdueTrainings > 0
                              ? "text-amber-700"
                              : "text-slate-400"
                          }`}
                        >
                          {emp.overdueTrainings}
                        </span>
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`text-xs font-semibold ${
                            emp.failedQuizAttempts > 0
                              ? "text-amber-700"
                              : "text-slate-400"
                          }`}
                        >
                          {emp.failedQuizAttempts}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Department Risk & Compliance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Department Risk &amp; Compliance
            </h2>
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Full Report
            </Link>
          </div>

          {riskSummary.departmentRisks.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Onboard employees to view department risk and compliance metrics.
            </p>
          ) : (
            <div className="space-y-4">
              {riskSummary.departmentRisks.map((d) => (
                <div
                  key={d.department}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {d.department}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {d.employeeCount} staff · {d.phishingClicks} phish
                        click(s)
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${riskBadgeClass(
                        d.level
                      )}`}
                    >
                      Risk {d.avgRiskScore}/100
                    </span>
                  </div>
                  <div className="mt-2.5 flex justify-between text-[11px] font-medium text-slate-600 mb-1">
                    <span>Training Completion</span>
                    <span>
                      {d.completedAssignments}/{d.totalAssignments} (
                      {d.completionRate}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        d.completionRate >= 80
                          ? "bg-emerald-500"
                          : d.completionRate >= 50
                          ? "bg-amber-500"
                          : "bg-blue-600"
                      }`}
                      style={{ width: `${d.completionRate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Training Modules Progress + Recent Completions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-slate-600" />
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
            <div className="space-y-3.5">
              {trainings.slice(0, 5).map((t) => {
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
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/trainings/${t.id}/edit`}
                          className="font-semibold text-sm text-slate-900 hover:text-blue-600 truncate block"
                        >
                          {t.title}
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {t.category} · {t.questions.length} MCQs · {t.status}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold text-slate-900">
                          {pct}%
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {done}/{total}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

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
            <p className="text-sm text-slate-500 py-6 text-center">
              No employees have completed a training yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentCompletions.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {c.user!.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {c.training!.title}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {c.bestScorePercent}%
                    </span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatDate(c.completedAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
