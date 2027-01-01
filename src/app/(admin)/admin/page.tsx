import Link from "next/link";
import { MailPlus, PlusCircle, ArrowRight, FileText } from "lucide-react";
import {
  listAssignments,
  listInvitations,
  listPhishingTargets,
  listPolicies,
  listPolicyAcks,
  listTrainings,
  listUsers,
} from "@/lib/store";
import { calculateOrganizationRisk, type RiskLevel } from "@/lib/risk";
import { buildMonthlyTrends } from "@/lib/analytics";
import { RiskTrendCharts } from "@/components/admin/RiskTrendCharts";
import { formatDate, isOverdue } from "@/lib/utils";

export const dynamic = "force-dynamic";

function riskDotClass(level: RiskLevel): string {
  if (level === "HIGH") return "bg-red-600";
  if (level === "MEDIUM") return "bg-amber-600";
  return "bg-emerald-600";
}

function riskTextClass(level: RiskLevel): string {
  if (level === "HIGH") return "text-red-700";
  if (level === "MEDIUM") return "text-amber-700";
  return "text-emerald-700";
}

function riskBarClass(level: RiskLevel): string {
  if (level === "HIGH") return "bg-red-600";
  if (level === "MEDIUM") return "bg-amber-500";
  return "bg-emerald-600";
}

function riskLabel(level: RiskLevel): string {
  if (level === "HIGH") return "High risk";
  if (level === "MEDIUM") return "Medium risk";
  return "Low risk";
}

export default async function AdminOverviewPage() {
  const nowIso = new Date().toISOString();
  const [
    users,
    invitations,
    trainings,
    assignments,
    phishingTargets,
    policies,
    policyAcks,
  ] = await Promise.all([
    listUsers(),
    listInvitations(500),
    listTrainings(),
    listAssignments(),
    listPhishingTargets(),
    listPolicies(),
    listPolicyAcks(),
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

  const trendPoints = buildMonthlyTrends({
    users,
    assignments,
    phishingTargets,
    policies,
    policyAcks,
    months: 6,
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
    <div className="space-y-6 sm:space-y-8">
      {/* Page header + responsive action bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
            Security awareness overview
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Organization risk score, module completion, quiz performance, and phishing readiness
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
          <Link
            href="/admin/reports/executive"
            className="col-span-2 sm:col-span-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-900/12 bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <FileText className="h-4 w-4 text-[#0369a1]" strokeWidth={1.5} />
            <span>Executive PDF</span>
          </Link>
          <Link
            href="/admin/employees"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-900/12 bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <MailPlus className="h-4 w-4 text-[#4b5565]" strokeWidth={1.5} />
            <span>Invite staff</span>
          </Link>
          <Link
            href="/admin/trainings/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985]"
          >
            <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
            <span>New module</span>
          </Link>
        </div>
      </div>

      {/* KPI strip: asymmetric focus on Organization risk score + 4 compact numeric stats */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
        <div className="col-span-2 rounded-xl border border-slate-900/10 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6b7487]">
              Organization risk score
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${riskTextClass(
                riskSummary.orgRiskLevel
              )}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${riskDotClass(
                  riskSummary.orgRiskLevel
                )}`}
              />
              {riskLabel(riskSummary.orgRiskLevel)}
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-medium tabular-nums text-[#111827] leading-none">
              {riskSummary.orgRiskScore}
            </span>
            <span className="font-mono text-sm tabular-nums text-[#6b7487]">
              / 100
            </span>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
            <div
              className={`h-full rounded-full ${riskBarClass(
                riskSummary.orgRiskLevel
              )}`}
              style={{ width: `${Math.max(4, riskSummary.orgRiskScore)}%` }}
            />
          </div>

          <p className="mt-2.5 text-xs text-[#6b7487]">
            {riskSummary.highRiskCount > 0 ? (
              <span className="font-medium text-red-700">
                {riskSummary.highRiskCount} high-risk employee
                {riskSummary.highRiskCount === 1 ? "" : "s"} need follow-up
              </span>
            ) : (
              "Weighted from phishing clicks, overdue modules, and failed quizzes"
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">Active staff</div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {activeEmployees}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] tabular-nums">
            {pendingInvitesCount} pending invite
            {pendingInvitesCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">Completion</div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {overallCompletionRate}%
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] tabular-nums">
            {completedAssignments} of {totalAssignments} assigned
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">Overdue</div>
          <div
            className={`mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums leading-none ${
              overdueAssignments > 0 ? "text-red-700" : "text-[#111827]"
            }`}
          >
            {overdueAssignments}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487]">Past due incomplete</p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">Average quiz</div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {avgQuizScore !== null ? `${avgQuizScore}%` : "—"}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] tabular-nums">
            {trainings.filter((t) => t.status === "PUBLISHED").length} published
            module
            {trainings.filter((t) => t.status === "PUBLISHED").length === 1
              ? ""
              : "s"}
          </p>
        </div>
      </div>

      {/* 6-Month Progress Trend Chart */}
      <RiskTrendCharts points={trendPoints} />

      {/* Main Grid: Employee Risk Watchlist + Department Risk */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Employee Risk Scores */}
        <section className="lg:col-span-2 rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-medium text-[#111827]">
                Employee risk scores
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487]">
                Ranked highest to lowest across phishing clicks, overdue modules, and quiz attempts
              </p>
            </div>
            <Link
              href="/admin/employees"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#0369a1] hover:text-[#075985]"
            >
              All staff
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {riskSummary.employeeRisks.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6b7487]">
              No active employees yet. Invite staff to start tracking risk scores.
            </p>
          ) : (
            <>
              {/* Mobile card list (zero horizontal scroll) */}
              <div className="space-y-3 md:hidden">
                {riskSummary.employeeRisks.slice(0, 8).map((emp) => (
                  <div
                    key={emp.userId}
                    className="rounded-lg border border-slate-900/8 bg-[#f5f7fa]/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[#111827]">
                          {emp.name}
                        </div>
                        <div className="truncate text-xs text-[#6b7487]">
                          {emp.department} · {emp.email}
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${riskTextClass(
                          emp.level
                        )}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${riskDotClass(
                            emp.level
                          )}`}
                        />
                        {emp.score}/100
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/8">
                      <div
                        className={`h-full rounded-full ${riskBarClass(
                          emp.level
                        )}`}
                        style={{ width: `${Math.max(4, emp.score)}%` }}
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-900/8 pt-2.5 text-xs">
                      <div>
                        <span className="block text-[#6b7487]">Phish clicks</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            emp.phishingClicks > 0
                              ? "text-red-700"
                              : "text-[#4b5565]"
                          }`}
                        >
                          {emp.phishingClicks}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#6b7487]">Overdue</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            emp.overdueTrainings > 0
                              ? "text-amber-700"
                              : "text-[#4b5565]"
                          }`}
                        >
                          {emp.overdueTrainings}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#6b7487]">Failed quizzes</span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            emp.failedQuizAttempts > 0
                              ? "text-amber-700"
                              : "text-[#4b5565]"
                          }`}
                        >
                          {emp.failedQuizAttempts}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-900/8 text-xs font-medium text-[#6b7487]">
                    <tr>
                      <th className="pb-2.5 pr-4 font-medium">Employee</th>
                      <th className="pb-2.5 pr-4 font-medium">Risk score</th>
                      <th className="pb-2.5 px-3 font-medium text-right">
                        Phish clicks
                      </th>
                      <th className="pb-2.5 px-3 font-medium text-right">
                        Overdue
                      </th>
                      <th className="pb-2.5 pl-3 font-medium text-right">
                        Failed quizzes
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/6">
                    {riskSummary.employeeRisks.slice(0, 8).map((emp) => (
                      <tr key={emp.userId} className="hover:bg-[#f5f7fa]/70">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#111827]">
                            {emp.name}
                          </div>
                          <div className="text-xs text-[#6b7487]">
                            {emp.department} · {emp.email}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${riskDotClass(
                                emp.level
                              )}`}
                            />
                            <span className="font-mono text-xs font-medium tabular-nums text-[#111827]">
                              {emp.score}
                            </span>
                            <span
                              className={`text-xs ${riskTextClass(emp.level)}`}
                            >
                              {riskLabel(emp.level)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1 w-28 overflow-hidden rounded-full bg-[#eceff4]">
                            <div
                              className={`h-full rounded-full ${riskBarClass(
                                emp.level
                              )}`}
                              style={{ width: `${Math.max(4, emp.score)}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              emp.phishingClicks > 0
                                ? "font-medium text-red-700"
                                : "text-[#6b7487]"
                            }
                          >
                            {emp.phishingClicks}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              emp.overdueTrainings > 0
                                ? "font-medium text-amber-700"
                                : "text-[#6b7487]"
                            }
                          >
                            {emp.overdueTrainings}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              emp.failedQuizAttempts > 0
                                ? "font-medium text-amber-700"
                                : "text-[#6b7487]"
                            }
                          >
                            {emp.failedQuizAttempts}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Department Risk & Compliance */}
        <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-base font-medium text-[#111827]">
              Department compliance
            </h2>
            <Link
              href="/admin/reports"
              className="text-xs font-medium text-[#0369a1] hover:text-[#075985]"
            >
              Full report
            </Link>
          </div>

          {riskSummary.departmentRisks.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6b7487]">
              Onboard employees to view department risk and completion metrics.
            </p>
          ) : (
            <div className="space-y-3">
              {riskSummary.departmentRisks.map((d) => (
                <div
                  key={d.department}
                  className="rounded-lg border border-slate-900/8 bg-[#f5f7fa]/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#111827]">
                        {d.department}
                      </div>
                      <div className="text-xs text-[#6b7487] tabular-nums">
                        {d.employeeCount} staff · {d.phishingClicks} click
                        {d.phishingClicks === 1 ? "" : "s"}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${riskTextClass(
                        d.level
                      )}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${riskDotClass(
                          d.level
                        )}`}
                      />
                      {d.avgRiskScore}/100
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between text-xs text-[#4b5565] mb-1.5">
                    <span>Training completion</span>
                    <span className="font-mono tabular-nums">
                      {d.completedAssignments}/{d.totalAssignments} (
                      {d.completionRate}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/8">
                    <div
                      className={`h-full rounded-full ${
                        d.completionRate >= 80
                          ? "bg-emerald-600"
                          : d.completionRate >= 50
                          ? "bg-amber-500"
                          : "bg-[#0369a1]"
                      }`}
                      style={{ width: `${d.completionRate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Module progress + Recent completions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-base font-medium text-[#111827]">
              Training module progress
            </h2>
            <Link
              href="/admin/trainings"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0369a1] hover:text-[#075985]"
            >
              Manage modules
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {trainings.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6b7487]">
              No training modules created yet.
            </p>
          ) : (
            <div className="space-y-3">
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
                    className="rounded-lg border border-slate-900/8 bg-[#f5f7fa]/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/trainings/${t.id}/edit`}
                          className="block truncate text-sm font-medium text-[#111827] hover:text-[#0369a1]"
                        >
                          {t.title}
                        </Link>
                        <div className="mt-0.5 text-xs text-[#6b7487]">
                          {t.category} · {t.questions.length} MCQs ·{" "}
                          {t.status.toLowerCase()}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <div className="text-sm font-medium text-[#111827]">
                          {pct}%
                        </div>
                        <div className="text-xs text-[#6b7487]">
                          {done}/{total}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/8">
                      <div
                        className="h-full rounded-full bg-[#0369a1]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-base font-medium text-[#111827]">
              Recent completions
            </h2>
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0369a1] hover:text-[#075985]"
            >
              All progress
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {recentCompletions.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6b7487]">
              No completed training modules yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-900/6">
              {recentCompletions.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#111827]">
                      {c.user!.name}
                    </div>
                    <div className="truncate text-xs text-[#6b7487]">
                      {c.training!.title}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                      {c.bestScorePercent}%
                    </div>
                    <div className="mt-0.5 text-xs text-[#6b7487] tabular-nums">
                      {formatDate(c.completedAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
