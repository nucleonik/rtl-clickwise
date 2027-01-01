import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  listAssignments,
  listPhishingCampaigns,
  listPhishingReports,
  listPhishingTargets,
  listPolicies,
  listPolicyAcks,
  listTrainings,
  listUsers,
} from "@/lib/store";
import { calculateOrganizationRisk } from "@/lib/risk";
import { computeCampaignStats } from "@/lib/phishing-score";
import { buildMonthlyTrends } from "@/lib/analytics";
import { formatDate, isOverdue } from "@/lib/utils";
import { getOrgName } from "@/lib/email";
import { PrintButton } from "@/components/employee/PrintButton";
import { RiskTrendCharts } from "@/components/admin/RiskTrendCharts";

export const dynamic = "force-dynamic";

export default async function ExecutiveSummaryReportPage() {
  const [
    users,
    trainings,
    assignments,
    campaigns,
    phishingTargets,
    phishingReports,
    policies,
    policyAcks,
  ] = await Promise.all([
    listUsers(),
    listTrainings(),
    listAssignments(),
    listPhishingCampaigns(),
    listPhishingTargets(),
    listPhishingReports(200),
    listPolicies(),
    listPolicyAcks(),
  ]);

  const orgName = getOrgName();
  const activeEmployees = users.filter(
    (u) => u.role === "EMPLOYEE" && u.isActive
  );
  const completedAssigns = assignments.filter(
    (a) => a.status === "COMPLETED"
  ).length;
  const overdueAssigns = assignments.filter((a) =>
    isOverdue(a.status, a.dueDate)
  ).length;
  const completionRate =
    assignments.length > 0
      ? Math.round((completedAssigns / assignments.length) * 100)
      : 0;

  const riskSummary = calculateOrganizationRisk({
    users,
    assignments,
    phishingTargets,
  });

  const overallPhishing = computeCampaignStats(phishingTargets);

  const publishedPolicies = policies.filter((p) => p.status === "PUBLISHED");
  const expectedAcks = publishedPolicies.length * activeEmployees.length;
  const currentAcks = policyAcks.filter((ack) =>
    publishedPolicies.some(
      (p) => p.id === ack.policyId && p.version === ack.policyVersion
    )
  ).length;
  const policyRate =
    expectedAcks > 0
      ? Math.min(100, Math.round((currentAcks / expectedAcks) * 100))
      : 100;

  const trends = buildMonthlyTrends({
    users,
    assignments,
    phishingTargets,
    policies,
    policyAcks,
    months: 6,
  });

  const generatedOn = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Screen-only toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          href="/admin/reports"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Back to reports</span>
        </Link>
        <PrintButton />
      </div>

      {/* Report Document */}
      <div className="space-y-6 rounded-2xl border border-slate-900/10 bg-white p-6 sm:p-10 shadow-xs">
        {/* Letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-900/10 pb-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ReliSource"
              className="h-8 w-auto object-contain"
            />
            <div className="h-6 w-px bg-slate-900/12" />
            <div>
              <div className="text-sm font-semibold text-[#111827]">
                {orgName}
              </div>
              <div className="text-xs text-[#6b7487]">
                Executive Security Awareness &amp; Human Risk Summary
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right font-mono text-xs text-[#6b7487] tabular-nums">
            <div>Generated {generatedOn}</div>
            <div>{activeEmployees.length} active staff monitored</div>
          </div>
        </div>

        {/* Executive KPI Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4">
            <div className="text-xs text-[#6b7487]">Org risk score</div>
            <div className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-[#111827]">
              {riskSummary.orgRiskScore}
              <span className="text-xs text-[#6b7487]">/100</span>
            </div>
            <div className="mt-1 text-xs text-[#6b7487]">
              {riskSummary.highRiskCount} high-risk staff
            </div>
          </div>

          <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4">
            <div className="text-xs text-[#6b7487]">Phishing resilience</div>
            <div className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-[#111827]">
              {overallPhishing.deliveredCount > 0
                ? overallPhishing.campaignScore
                : "—"}
              {overallPhishing.deliveredCount > 0 && (
                <span className="text-xs text-[#6b7487]">/100</span>
              )}
            </div>
            <div className="mt-1 text-xs text-[#6b7487] tabular-nums">
              {overallPhishing.clickRate}% click rate · {phishingReports.length}{" "}
              reports
            </div>
          </div>

          <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4">
            <div className="text-xs text-[#6b7487]">Training compliance</div>
            <div className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-[#111827]">
              {completionRate}%
            </div>
            <div className="mt-1 text-xs text-[#6b7487] tabular-nums">
              {completedAssigns}/{assignments.length} done · {overdueAssigns}{" "}
              overdue
            </div>
          </div>

          <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4">
            <div className="text-xs text-[#6b7487]">Policy sign-off</div>
            <div className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-[#111827]">
              {publishedPolicies.length > 0 ? `${policyRate}%` : "—"}
            </div>
            <div className="mt-1 text-xs text-[#6b7487] tabular-nums">
              {publishedPolicies.length} published polic
              {publishedPolicies.length === 1 ? "y" : "ies"}
            </div>
          </div>
        </div>

        {/* 6-Month Trend Visualization */}
        <RiskTrendCharts points={trends} compact />

        {/* Department Breakdown Table */}
        <div className="space-y-3">
          <h2 className="text-base font-medium text-[#111827]">
            Department risk and compliance breakdown
          </h2>
          {riskSummary.departmentRisks.length === 0 ? (
            <p className="text-sm text-[#6b7487]">
              No active department data available yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-900/8">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-900/8 bg-[#f5f7fa] text-xs text-[#6b7487]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Department</th>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Staff
                    </th>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Avg risk
                    </th>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Phish clicks
                    </th>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Training completion
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/6">
                  {riskSummary.departmentRisks.map((d) => (
                    <tr key={d.department}>
                      <td className="px-4 py-2.5 font-medium text-[#111827]">
                        {d.department}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#4b5565]">
                        {d.employeeCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-[#111827]">
                        {d.avgRiskScore}/100
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#4b5565]">
                        {d.phishingClicks}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#111827]">
                        {d.completionRate}% ({d.completedAssignments}/
                        {d.totalAssignments})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Phishing Campaigns & Policies Summary */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-base font-medium text-[#111827]">
              Recent phishing simulations ({campaigns.length})
            </h2>
            {campaigns.length === 0 ? (
              <p className="text-xs text-[#6b7487]">No campaigns sent yet.</p>
            ) : (
              <div className="divide-y divide-slate-900/6 rounded-xl border border-slate-900/8">
                {campaigns.slice(0, 5).map((c) => {
                  const cTargets = phishingTargets.filter(
                    (t) => t.campaignId === c.id
                  );
                  const cStats = computeCampaignStats(cTargets);
                  return (
                    <div
                      key={c.id}
                      className="px-4 py-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#111827]">
                          {c.name}
                        </div>
                        <div className="text-[#6b7487] font-mono tabular-nums">
                          {formatDate(c.sentAt)} · {cStats.clickedCount} clicked
                          · {cStats.reportedCount} reported
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-medium tabular-nums text-[#111827]">
                        {cStats.campaignScore}/100
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-medium text-[#111827]">
              Published policies ({publishedPolicies.length})
            </h2>
            {publishedPolicies.length === 0 ? (
              <p className="text-xs text-[#6b7487]">
                No published policies yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-900/6 rounded-xl border border-slate-900/8">
                {publishedPolicies.slice(0, 5).map((p) => {
                  const signed = policyAcks.filter(
                    (a) => a.policyId === p.id && a.policyVersion === p.version
                  ).length;
                  const pct =
                    activeEmployees.length > 0
                      ? Math.min(
                          100,
                          Math.round((signed / activeEmployees.length) * 100)
                        )
                      : 0;
                  return (
                    <div
                      key={p.id}
                      className="px-4 py-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#111827]">
                          {p.title}
                        </div>
                        <div className="text-[#6b7487] font-mono tabular-nums">
                          v{p.version} · {signed}/{activeEmployees.length} signed
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-medium tabular-nums text-[#111827]">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-900/8 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b7487]">
          <span>
            {orgName} · Confidential Management Report · {trainings.length}{" "}
            training module(s)
          </span>
          <span className="font-mono tabular-nums">{generatedOn}</span>
        </div>
      </div>
    </div>
  );
}
