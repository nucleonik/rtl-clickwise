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
import { renderSimulatedEmail } from "@/lib/email-html";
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
  scheduledSendAt?: string | null;
  submittedAt?: string | null;
  reportedAt?: string | null;
  reportedBonusPoints?: number;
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href="/admin/phishing"
          className="inline-flex h-9 self-start items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>All campaigns</span>
        </Link>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <a
            href={`/api/admin/phishing/export?campaignId=${campaign.id}`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3.5 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <Download className="h-3.5 w-3.5 text-[#4b5565]" strokeWidth={1.5} />
            <span>Export CSV</span>
          </a>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>Delete campaign</span>
          </button>
        </div>
      </div>

      {/* Campaign Header Card */}
      <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-xl sm:text-2xl font-medium tracking-[-0.01em] text-[#111827]">
                {campaign.name}
              </h1>
              <span className="font-mono text-xs text-[#6b7487] tabular-nums">
                Sent {formatDateTime(campaign.sentAt)}
              </span>
            </div>
            <p className="text-sm text-[#4b5565]">
              From <strong className="font-medium text-[#111827]">{campaign.senderFromName}</strong>{" "}
              &lt;{campaign.senderEmail}&gt; · Subject:{" "}
              <span className="text-[#111827]">{campaign.subject}</span>
            </p>
            {campaign.remedialTrainingTitle && (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[#eceff4] px-2.5 py-1 text-xs font-medium text-[#4b5565] mt-1">
                <BookOpen className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
                Auto-assigns on click: {campaign.remedialTrainingTitle} (due in{" "}
                {campaign.remedialDueDays} days)
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowEmailPreview((v) => !v)}
            className="inline-flex h-9 w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
          >
            <Mail className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
            <span>{showEmailPreview ? "Hide email" : "Preview email"}</span>
            {showEmailPreview ? (
              <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>

        {showEmailPreview && (
          <div className="mt-4 rounded-lg border border-slate-900/8 bg-[#f5f7fa] p-4 text-xs text-[#4b5565] space-y-2.5">
            <div>
              <span className="text-[#6b7487]">Subject:</span>{" "}
              <strong className="font-medium text-[#111827]">
                {campaign.subject}
              </strong>
            </div>
            <div
              className="rounded-lg border border-slate-900/8 bg-white text-sm text-[#111827] overflow-hidden"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest("a")) e.preventDefault();
              }}
              dangerouslySetInnerHTML={{
                __html: renderSimulatedEmail({
                  bodyText: campaign.bodyText,
                  employeeName: "{{EMPLOYEE_NAME}}",
                  clickUrl: "#preview",
                  linkLabel: campaign.linkLabel,
                  pixelUrl: null,
                }).html,
              }}
            />
            <div className="text-xs text-[#6b7487]">
              Button label:{" "}
              <strong className="font-medium text-[#111827]">
                {campaign.linkLabel}
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Campaign Score & Breakdown KPIs */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-5">
        <div className="col-span-3 lg:col-span-2 rounded-xl border border-slate-900/10 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6b7487]">
              Campaign security score
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                stats.campaignScore >= 80
                  ? "text-emerald-700"
                  : stats.campaignScore >= 50
                  ? "text-amber-700"
                  : "text-red-700"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${scoreBarStyle(
                  stats.campaignScore
                )}`}
              />
              {stats.campaignScore >= 80
                ? "Strong"
                : stats.campaignScore >= 50
                ? "Needs attention"
                : "High vulnerability"}
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-medium tabular-nums text-[#111827] leading-none">
              {stats.campaignScore}
            </span>
            <span className="font-mono text-sm tabular-nums text-[#6b7487]">
              / 100
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
            <div
              className={`h-full rounded-full ${scoreBarStyle(
                stats.campaignScore
              )}`}
              style={{ width: `${Math.max(4, stats.campaignScore)}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487]">
            Safe = 100 pts · Opened only = 60 pts · Clicked = 0 pts
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7487]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            <span>Safe</span>
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-emerald-700 leading-none">
            {stats.safeCount}
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {safePct}% not opened
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7487]">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            <span>Opened only</span>
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-amber-700 leading-none">
            {stats.openedOnlyCount}
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {openedOnlyPct}% no click
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7487]">
            <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
            <span>Clicked</span>
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-red-700 leading-none">
            {stats.clickedCount}
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {clickedPct}% clicked link
          </p>
        </div>
      </div>

      {/* Department Score Breakdown for This Campaign */}
      {departmentBreakdown.length > 0 && (
        <div className="rounded-xl border border-slate-900/8 bg-white p-5 shadow-2xs">
          <h2 className="text-sm font-medium text-[#111827] mb-3">
            Department scores
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {departmentBreakdown.map((d) => (
              <div
                key={d.department}
                className="rounded-lg border border-slate-900/8 bg-[#f5f7fa] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#111827] truncate">
                    {d.department}
                  </span>
                  <span
                    className={`font-mono text-xs font-medium tabular-nums ${
                      d.avgScore >= 80
                        ? "text-emerald-700"
                        : d.avgScore >= 50
                        ? "text-amber-700"
                        : "text-red-700"
                    }`}
                  >
                    {d.avgScore}/100
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums">
                  <span className="text-emerald-700">{d.safe} safe</span>
                  <span className="text-amber-700">{d.openedOnly} opened</span>
                  <span className="text-red-700">{d.clicked} clicked</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Employee Results Roster */}
      <div className="rounded-xl border border-slate-900/8 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-900/8 px-4 sm:px-6 py-4">
          <h2 className="text-base font-medium text-[#111827]">
            Employee results{" "}
            <span className="font-mono text-xs text-[#6b7487] tabular-nums">
              ({filteredTargets.length} of {targets.length})
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-[#6b7487]">
            Individual scores, open and click timestamps, and remedial training status
          </p>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-900/8 bg-[#f5f7fa] p-4 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees"
              className="h-10 w-full rounded-lg border border-slate-900/15 bg-white pl-9 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
          >
            <option value="ALL">All results ({targets.length})</option>
            <option value="CLICKED">
              Clicked link · 0 pts ({stats.clickedCount})
            </option>
            <option value="OPENED">
              Opened only · 60 pts ({stats.openedOnlyCount})
            </option>
            <option value="SAFE">Safe · 100 pts ({stats.safeCount})</option>
            {stats.failedCount > 0 && (
              <option value="FAILED">Send failed ({stats.failedCount})</option>
            )}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
          >
            <option value="ALL">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {filteredTargets.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6b7487]">
            No employees match your current filter.
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-slate-900/8 md:hidden">
              {filteredTargets.map((t) => (
                <div key={t.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#111827]">
                        {t.employeeName}
                      </div>
                      <div className="truncate text-xs text-[#6b7487]">
                        {t.department} · {t.employeeEmail}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-medium tabular-nums ${
                        t.score === null
                          ? "text-[#6b7487]"
                          : t.score >= 80
                          ? "text-emerald-700"
                          : t.score >= 50
                          ? "text-amber-700"
                          : "text-red-700"
                      }`}
                    >
                      {t.score !== null ? `${t.score} / 100` : "—"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {t.status === "FAILED" ? (
                      <span className="inline-flex items-center gap-1.5 text-[#6b7487]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#6b7487]" />
                        Send failed
                      </span>
                    ) : t.status === "SCHEDULED" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#0369a1]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#0369a1]" />
                        Drip scheduled
                      </span>
                    ) : t.status === "REPORTED" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#0369a1]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#0369a1]" />
                        Reported (+{t.reportedBonusPoints || 20} pts)
                      </span>
                    ) : t.status === "CLICKED" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-red-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                        {t.submittedAt ? "Clicked & submitted" : "Clicked link"}
                      </span>
                    ) : t.status === "OPENED" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Opened only
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        Safe
                      </span>
                    )}

                    {t.remedialAssignedAt && (
                      <span className="rounded bg-[#eceff4] px-2 py-0.5 text-[11px] font-medium text-[#4b5565]">
                        Remedial:{" "}
                        {t.remedialTrainingStatus === "COMPLETED"
                          ? "Completed"
                          : t.remedialTrainingStatus === "WATCHING"
                          ? "Watching"
                          : t.remedialTrainingStatus === "QUIZ_PENDING"
                          ? "Quiz pending"
                          : "Assigned"}
                      </span>
                    )}
                  </div>

                  {(t.openedAt || t.clickedAt || t.deliveryError) && (
                    <div className="rounded-lg bg-[#f5f7fa] p-2.5 text-xs text-[#4b5565] space-y-1 font-mono tabular-nums">
                      {t.openedAt && (
                        <div>
                          Opened: {formatDateTime(t.openedAt)} ({t.openCount}×)
                        </div>
                      )}
                      {t.clickedAt && (
                        <div className="text-red-700">
                          Clicked: {formatDateTime(t.clickedAt)} ({t.clickCount}×)
                        </div>
                      )}
                      {t.deliveryError && (
                        <div className="font-sans text-red-700">
                          Error: {t.deliveryError}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-900/8 bg-[#f5f7fa] text-xs font-medium text-[#6b7487]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Department</th>
                    <th className="px-4 py-3 font-medium text-right">Score</th>
                    <th className="px-4 py-3 font-medium">Result</th>
                    <th className="px-4 py-3 font-medium">Opened</th>
                    <th className="px-4 py-3 font-medium">Clicked</th>
                    <th className="px-6 py-3 font-medium">Remedial training</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/6">
                  {filteredTargets.map((t) => (
                    <tr key={t.id} className="hover:bg-[#f5f7fa]/70">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-[#111827]">
                          {t.employeeName}
                        </div>
                        <div className="text-xs text-[#6b7487]">
                          {t.employeeEmail}
                        </div>
                        {t.deliveryError && (
                          <div className="text-xs text-red-700 mt-0.5">
                            Error: {t.deliveryError}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#4b5565]">
                        {t.department}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums">
                        {t.score !== null ? (
                          <span
                            className={
                              t.score >= 80
                                ? "text-emerald-700"
                                : t.score >= 50
                                ? "text-amber-700"
                                : "text-red-700"
                            }
                          >
                            {t.score} / 100
                          </span>
                        ) : (
                          <span className="text-[#6b7487]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {t.status === "FAILED" ? (
                          <span className="inline-flex items-center gap-1.5 text-[#6b7487]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#6b7487]" />
                            Send failed
                          </span>
                        ) : t.status === "SCHEDULED" ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#0369a1]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#0369a1]" />
                            Drip{" "}
                            {t.scheduledSendAt
                              ? formatDateTime(t.scheduledSendAt)
                              : "queued"}
                          </span>
                        ) : t.status === "REPORTED" ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#0369a1]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#0369a1]" />
                            Reported (+{t.reportedBonusPoints || 20} pts)
                          </span>
                        ) : t.status === "CLICKED" ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-red-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                            {t.submittedAt
                              ? "Clicked & submitted"
                              : "Clicked link"}
                          </span>
                        ) : t.status === "OPENED" ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            Opened only
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            Safe
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#4b5565] whitespace-nowrap">
                        {t.openedAt ? (
                          <>
                            {formatDateTime(t.openedAt)}{" "}
                            <span className="text-[#6b7487]">
                              ({t.openCount}×)
                            </span>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums whitespace-nowrap">
                        {t.clickedAt ? (
                          <span className="font-medium text-red-700">
                            {formatDateTime(t.clickedAt)} ({t.clickCount}×)
                          </span>
                        ) : (
                          <span className="text-[#6b7487]">—</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-xs">
                        {t.remedialAssignedAt ? (
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              t.remedialTrainingStatus === "COMPLETED"
                                ? "text-emerald-700"
                                : "text-[#0369a1]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                t.remedialTrainingStatus === "COMPLETED"
                                  ? "bg-emerald-600"
                                  : "bg-[#0369a1]"
                              }`}
                            />
                            {t.remedialTrainingStatus === "COMPLETED"
                              ? "Completed"
                              : t.remedialTrainingStatus === "WATCHING"
                              ? "Watching"
                              : t.remedialTrainingStatus === "QUIZ_PENDING"
                              ? "Quiz pending"
                              : "Assigned"}
                          </span>
                        ) : (
                          <span className="text-[#6b7487]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
