"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Trash2,
  Search,
  CheckCircle2,
  AlertTriangle,
  Eye,
  BookOpen,
  Award,
  MousePointerClick,
  ShieldCheck,
  Mail,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { CampaignScoreStats, PhishingTargetStatus } from "@/lib/phishing-score";
import { formatDateTime } from "@/lib/utils";

export interface CampaignTargetDetailRow {
  id: string;
  userId: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  status: PhishingTargetStatus;
  score: number | null;
  deliveryError: string | null;
  sentAt: string;
  openedAt: string | null;
  openCount: number;
  clickedAt: string | null;
  clickCount: number;
  remedialAssignmentId: string | null;
  remedialAssignedAt: string | null;
  remedialTrainingStatus: string | null;
}

export interface CampaignDepartmentBreakdown {
  department: string;
  delivered: number;
  safe: number;
  openedOnly: number;
  clicked: number;
  avgScore: number;
}

export interface CampaignDetailProps {
  campaign: {
    id: string;
    name: string;
    senderLabel: string;
    senderFromName: string;
    senderEmail: string;
    subject: string;
    bodyText: string;
    linkLabel: string;
    remedialTrainingTitle: string | null;
    remedialDueDays: number;
    sentAt: string;
    redFlags: string[];
  };
  stats: CampaignScoreStats;
  targets: CampaignTargetDetailRow[];
  departmentBreakdown: CampaignDepartmentBreakdown[];
}

function scoreBadgeStyle(score: number): string {
  if (score >= 80) return "bg-emerald-100 text-emerald-800";
  if (score >= 50) return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-700";
}

function scoreBarStyle(score: number): string {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-red-500";
}

export function CampaignDetailClient({
  campaign,
  stats,
  targets,
  departmentBreakdown,
}: CampaignDetailProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [deptFilter, setDeptFilter] = useState<string>("ALL");
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const departments = useMemo(
    () => Array.from(new Set(targets.map((t) => t.department))).sort(),
    [targets]
  );

  const filteredTargets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return targets.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (deptFilter !== "ALL" && t.department !== deptFilter) return false;
      if (q) {
        return (
          t.employeeName.toLowerCase().includes(q) ||
          t.employeeEmail.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [targets, search, statusFilter, deptFilter]);

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete campaign "${campaign.name}" and all of its tracking records?`
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/phishing/campaigns/${campaign.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/admin/phishing");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  const denom = stats.deliveredCount || 1;
  const safePct = Math.round((stats.safeCount / denom) * 100);
  const openedOnlyPct = Math.round((stats.openedOnlyCount / denom) * 100);
  const clickedPct = Math.round((stats.clickedCount / denom) * 100);

  return (
    <div className="space-y-6">
      {/* Back + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/phishing"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Phishing Campaigns
        </Link>

        <div className="flex items-center gap-2">
          <a
            href={`/api/admin/phishing/export?campaignId=${campaign.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Campaign CSV
          </a>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Delete Campaign
          </button>
        </div>
      </div>

      {/* Campaign Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {campaign.name}
              </h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Sent {formatDateTime(campaign.sentAt)}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              From: <strong>{campaign.senderFromName}</strong> &lt;
              {campaign.senderEmail}&gt; · Subject:{" "}
              <span className="font-medium text-slate-900">
                {campaign.subject}
              </span>
            </p>
            {campaign.remedialTrainingTitle && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mt-1">
                <BookOpen className="h-3.5 w-3.5" />
                Auto-Assigns on Click: {campaign.remedialTrainingTitle} (due in{" "}
                {campaign.remedialDueDays} days)
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowEmailPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Mail className="h-3.5 w-3.5 text-blue-600" />
            {showEmailPreview ? "Hide Sent Email" : "Preview Sent Email"}
            {showEmailPreview ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {showEmailPreview && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-2">
            <div>
              <span className="font-semibold text-slate-500">Subject:</span>{" "}
              <strong className="text-slate-900">{campaign.subject}</strong>
            </div>
            <pre className="whitespace-pre-wrap font-sans rounded-lg border border-slate-200 bg-white p-3.5 text-slate-700 leading-relaxed">
              {campaign.bodyText}
            </pre>
            <div className="text-[11px] text-slate-500">
              Button Label: <strong>{campaign.linkLabel}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Campaign Score & Breakdown KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Campaign Security Score
            </span>
            <Award className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold text-slate-900">
              {stats.campaignScore}
              <span className="text-sm font-medium text-slate-400"> / 100</span>
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreBadgeStyle(
                stats.campaignScore
              )}`}
            >
              {stats.campaignScore >= 80
                ? "Strong"
                : stats.campaignScore >= 50
                ? "Needs Attention"
                : "High Vulnerability"}
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${scoreBarStyle(
                stats.campaignScore
              )}`}
              style={{ width: `${Math.max(4, stats.campaignScore)}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Scoring: Safe = 100 pts · Opened Only = 60 pts · Clicked Link = 0
            pts
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-emerald-700">
              Safe (100 pts)
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-emerald-700">
            {stats.safeCount}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {safePct}% did not open
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-amber-700">
              Opened Only (60 pts)
            </span>
            <Eye className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-amber-700">
            {stats.openedOnlyCount}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {openedOnlyPct}% opened without clicking
          </p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-red-700">
              Clicked Link (0 pts)
            </span>
            <MousePointerClick className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-red-600">
            {stats.clickedCount}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {clickedPct}% clicked phishing link
          </p>
        </div>
      </div>

      {/* Department Score Breakdown for This Campaign */}
      {departmentBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Department Scores in This Campaign
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {departmentBreakdown.map((d) => (
              <div
                key={d.department}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {d.department}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${scoreBadgeStyle(
                      d.avgScore
                    )}`}
                  >
                    {d.avgScore}/100
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="text-emerald-700">{d.safe} safe</span>
                  <span className="text-amber-700">{d.openedOnly} opened</span>
                  <span className="text-red-600 font-semibold">
                    {d.clicked} clicked
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Employee Results Table (Full Campaign Roster & Individual Scores) */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Employee Results &amp; Individual Scores ({filteredTargets.length}{" "}
              of {targets.length})
            </h2>
            <p className="text-xs text-slate-500">
              Every targeted employee&apos;s individual score, open/click
              timestamps, and remedial training status.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or email..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Results ({targets.length})</option>
            <option value="CLICKED">
              Clicked Link — 0 pts ({stats.clickedCount})
            </option>
            <option value="OPENED">
              Opened Only — 60 pts ({stats.openedOnlyCount})
            </option>
            <option value="SAFE">Safe — 100 pts ({stats.safeCount})</option>
            {stats.failedCount > 0 && (
              <option value="FAILED">Send Failed ({stats.failedCount})</option>
            )}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          {filteredTargets.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No employees match your current filter.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Employee</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Score</th>
                  <th className="px-6 py-3">Result Status</th>
                  <th className="px-6 py-3">Opened</th>
                  <th className="px-6 py-3">Clicked</th>
                  <th className="px-6 py-3">Remedial Training</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTargets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {t.employeeName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {t.employeeEmail}
                      </div>
                      {t.deliveryError && (
                        <div className="text-xs text-red-600 mt-0.5">
                          Error: {t.deliveryError}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-600">
                      {t.department}
                    </td>
                    <td className="px-6 py-3.5">
                      {t.score !== null ? (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${scoreBadgeStyle(
                            t.score
                          )}`}
                        >
                          {t.score} / 100
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      {t.status === "FAILED" ? (
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          Send Failed
                        </span>
                      ) : t.status === "CLICKED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          <AlertTriangle className="h-3 w-3" />
                          High Risk — Clicked
                        </span>
                      ) : t.status === "OPENED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <Eye className="h-3 w-3" />
                          Warning — Opened
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Safe — Not Opened
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {t.openedAt ? (
                        <>
                          {formatDateTime(t.openedAt)}{" "}
                          <span className="text-slate-400">
                            ({t.openCount}×)
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs whitespace-nowrap">
                      {t.clickedAt ? (
                        <span className="font-semibold text-red-700">
                          {formatDateTime(t.clickedAt)} ({t.clickCount}×)
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs">
                      {t.remedialAssignedAt ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                            t.remedialTrainingStatus === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          <BookOpen className="h-3 w-3" />
                          {t.remedialTrainingStatus === "COMPLETED"
                            ? "Completed"
                            : t.remedialTrainingStatus === "WATCHING"
                            ? "Watching"
                            : t.remedialTrainingStatus === "QUIZ_PENDING"
                            ? "Quiz Pending"
                            : "Assigned"}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
