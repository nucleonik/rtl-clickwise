import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, PlayCircle, Award, FileCheck2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import {
  listAssignmentsByUser,
  listPhishingReportsByUser,
  listPolicies,
  listPolicyAcksByUser,
  listTrainings,
} from "@/lib/store";
import { formatDate, isOverdue } from "@/lib/utils";
import { formatDuration } from "@/lib/youtube";
import { ReportPhishingButton } from "@/components/employee/ReportPhishingModal";

export const dynamic = "force-dynamic";

export default async function EmployeeDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [rawAssignments, trainings, allPolicies, userPolicyAcks, userReports] =
    await Promise.all([
      listAssignmentsByUser(user.id),
      listTrainings(),
      listPolicies(),
      listPolicyAcksByUser(user.id),
      listPhishingReportsByUser(user.id),
    ]);

  const publishedPolicies = allPolicies.filter((p) => p.status === "PUBLISHED");
  const ackMap = new Map(
    userPolicyAcks.map((a) => [`${a.policyId}_${a.policyVersion}`, a])
  );
  const policyItems = publishedPolicies.map((p) => ({
    ...p,
    ack: ackMap.get(`${p.id}_${p.version}`) || null,
  }));
  const pendingPolicyCount = policyItems.filter((p) => !p.ack).length;
  const totalBonusPoints = userReports.reduce(
    (sum, r) => sum + (r.bonusPointsAwarded || 0),
    0
  );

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
    <div className="space-y-6 sm:space-y-8">
      {/* Header + Report Phishing action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
            Security training
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            {user.name} · {user.department || "General"} — assigned modules, policies, and completion records
          </p>
        </div>

        <ReportPhishingButton totalBonusPoints={totalBonusPoints} />
      </div>

      {/* KPI Cards: 2x2 on mobile, 4-col on desktop, quiet chrome + tabular mono figures */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Pending modules
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {pending.length}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] tabular-nums">
            {overdueCount > 0 ? (
              <span className="font-medium text-red-700">
                {overdueCount} overdue
              </span>
            ) : (
              "All on schedule"
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">Completed</div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {completed.length}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] tabular-nums">
            Of {assignments.length} assigned
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Average quiz score
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {avgScore !== null ? `${avgScore}%` : "—"}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487]">
            Completed assessments
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Compliance status
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-base sm:text-lg font-medium leading-tight">
            {overdueCount > 0 ? (
              <>
                <span className="h-2 w-2 rounded-full bg-red-600" />
                <span className="text-red-700">Action required</span>
              </>
            ) : pending.length > 0 ? (
              <>
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <span className="text-amber-700">Training due</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                <span className="text-emerald-700">Up to date</span>
              </>
            )}
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] truncate">
            {user.department || "General"}
          </p>
        </div>
      </div>

      {/* Pending Trainings Section */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-medium text-[#111827]">
            Pending and due modules
          </h2>
          <span className="font-mono text-xs text-[#6b7487] tabular-nums">
            {pending.length} pending
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="rounded-xl border border-slate-900/8 bg-white p-8 text-center shadow-2xs">
            <CheckCircle2
              className="mx-auto h-8 w-8 text-emerald-700"
              strokeWidth={1.5}
            />
            <h3 className="mt-3 text-base font-medium text-[#111827]">
              All modules complete
            </h3>
            <p className="mt-1 text-sm text-[#6b7487]">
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
                  className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-2xs ${
                    overdue ? "border-red-300" : "border-slate-900/8"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="rounded bg-[#eceff4] px-2 py-0.5 font-medium text-[#4b5565]">
                        {a.training.category}
                      </span>
                      {overdue ? (
                        <span className="inline-flex items-center gap-1.5 font-mono font-medium text-red-700 tabular-nums">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                          Overdue · {formatDate(a.dueDate)}
                        </span>
                      ) : (
                        <span className="font-mono text-[#6b7487] tabular-nums">
                          Due {formatDate(a.dueDate)}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-base font-medium text-[#111827]">
                      {a.training.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#4b5565] line-clamp-2">
                      {a.training.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-[#6b7487] tabular-nums">
                      <span>{formatDuration(dur)}</span>
                      <span>·</span>
                      <span>{a.training.questions.length} MCQs</span>
                      <span>·</span>
                      <span>{a.training.passingScorePercent}% pass</span>
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between text-xs text-[#4b5565] mb-1.5">
                        <span>
                          {a.videoCompletedAt
                            ? "Video completed · quiz ready"
                            : watchPct > 0
                            ? "Video in progress"
                            : "Not started"}
                        </span>
                        <span className="font-mono tabular-nums">{watchPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
                        <div
                          className={`h-full rounded-full ${
                            a.videoCompletedAt
                              ? "bg-emerald-600"
                              : "bg-[#0369a1]"
                          }`}
                          style={{ width: `${watchPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-900/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs text-[#6b7487] tabular-nums">
                      {a.attempts.length > 0
                        ? `Previous attempts: ${a.attempts.length}`
                        : "Mandatory module"}
                    </span>
                    <Link
                      href={`/trainings/${a.id}`}
                      className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985]"
                    >
                      <PlayCircle className="h-4 w-4" strokeWidth={1.5} />
                      <span>
                        {a.videoCompletedAt
                          ? "Take quiz"
                          : watchPct > 0
                          ? "Resume module"
                          : "Start module"}
                      </span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Company Security Policies & Digital Sign-Off */}
      {policyItems.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-medium text-[#111827]">
              Security policies and sign-off
            </h2>
            <span className="font-mono text-xs text-[#6b7487] tabular-nums">
              {pendingPolicyCount > 0
                ? `${pendingPolicyCount} pending signature`
                : "All signed"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {policyItems.map((p) => (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-4 sm:p-5 shadow-2xs ${
                  !p.ack ? "border-amber-300" : "border-slate-900/8"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="rounded bg-[#eceff4] px-2 py-0.5 font-medium text-[#4b5565]">
                      {p.category} · v{p.version}
                    </span>
                    {p.ack ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        Signed {formatDate(p.ack.acknowledgedAt)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {p.dueDate
                          ? `Sign by ${formatDate(p.dueDate)}`
                          : "Signature required"}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 text-base font-medium text-[#111827]">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#4b5565] line-clamp-2">
                    {p.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-900/8 flex justify-end">
                  <Link
                    href={`/policies/${p.id}`}
                    className={`inline-flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-medium ${
                      p.ack
                        ? "border border-slate-900/12 bg-white text-[#111827] hover:bg-[#eceff4]"
                        : "bg-[#0369a1] text-white hover:bg-[#075985]"
                    }`}
                  >
                    <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{p.ack ? "View signed policy" : "Review and sign"}</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Past Trainings & Completion Report */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-medium text-[#111827]">
            Completed modules
          </h2>
          <span className="font-mono text-xs text-[#6b7487] tabular-nums">
            {completed.length} completed
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-900/8 bg-white shadow-2xs">
          {completed.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6b7487]">
              Completed modules, scores, and certificates will appear here once you pass an assessment.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="divide-y divide-slate-900/8 md:hidden">
                {completed.map((a) => (
                  <div key={a.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/trainings/${a.id}`}
                          className="block text-sm font-medium text-[#111827] hover:text-[#0369a1]"
                        >
                          {a.training.title}
                        </Link>
                        <div className="mt-0.5 text-xs text-[#6b7487]">
                          {a.training.category} · {formatDate(a.completedAt)}
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        {a.bestScorePercent}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[#6b7487] tabular-nums">
                        {a.attempts.length} attempt
                        {a.attempts.length === 1 ? "" : "s"}
                      </span>
                      <Link
                        href={`/trainings/${a.id}/certificate`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
                      >
                        <Award className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
                        <span>Certificate</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-900/8 bg-[#f5f7fa] text-xs font-medium text-[#6b7487]">
                    <tr>
                      <th className="px-6 py-3 font-medium">Module</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 font-medium">Completed</th>
                      <th className="px-4 py-3 font-medium text-right">
                        Score
                      </th>
                      <th className="px-4 py-3 font-medium text-right">
                        Attempts
                      </th>
                      <th className="px-6 py-3 font-medium text-right">
                        Certificate
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/6">
                    {completed.map((a) => (
                      <tr key={a.id} className="hover:bg-[#f5f7fa]/70">
                        <td className="px-6 py-3.5 font-medium text-[#111827]">
                          <Link
                            href={`/trainings/${a.id}`}
                            className="hover:text-[#0369a1]"
                          >
                            {a.training.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#4b5565]">
                          {a.training.category}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#4b5565]">
                          {formatDate(a.completedAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            {a.bestScorePercent}% passed
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#4b5565]">
                          {a.attempts.length}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <Link
                            href={`/trainings/${a.id}/certificate`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
                          >
                            <Award className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
                            <span>Certificate</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
