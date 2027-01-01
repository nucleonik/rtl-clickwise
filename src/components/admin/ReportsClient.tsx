"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  BellRing,
  Search,
  CheckCircle2,
  Mail,
  Award,
  Copy,
  Check,
  Loader2,
  FileText,
} from "lucide-react";
import { formatDate, formatDateTime, isOverdue } from "@/lib/utils";

export interface ReportAssignmentRow {
  id: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  trainingId: string;
  trainingTitle: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  videoProgressPercent: number;
  bestScorePercent: number | null;
  attemptsCount: number;
}

export interface EmailLogRow {
  id: string;
  recipient: string;
  subject: string;
  type: string;
  status: string;
  preview: string | null;
  error: string | null;
  createdAt: string;
}

function formatStatusLabel(status: string, overdue: boolean) {
  if (overdue) return "Overdue";
  if (status === "COMPLETED") return "Completed";
  if (status === "QUIZ_PENDING") return "Quiz pending";
  if (status === "WATCHING") return "Watching";
  return "Not started";
}

function statusDotClass(status: string, overdue: boolean) {
  if (overdue) return "bg-red-600";
  if (status === "COMPLETED") return "bg-emerald-600";
  if (status === "QUIZ_PENDING" || status === "WATCHING") return "bg-[#0369a1]";
  return "bg-[#6b7487]";
}

function statusTextClass(status: string, overdue: boolean) {
  if (overdue) return "text-red-700";
  if (status === "COMPLETED") return "text-emerald-700";
  if (status === "QUIZ_PENDING" || status === "WATCHING") return "text-[#0369a1]";
  return "text-[#6b7487]";
}

export function ReportsClient({
  assignments,
  trainings,
  departments,
  emailLogs,
  emailProvider,
}: {
  assignments: ReportAssignmentRow[];
  trainings: Array<{ id: string; title: string }>;
  departments: string[];
  emailLogs: EmailLogRow[];
  emailProvider: string;
}) {
  const [tab, setTab] = useState<"progress" | "emails">("progress");
  const [search, setSearch] = useState("");
  const [trainingFilter, setTrainingFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [sendingTarget, setSendingTarget] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (trainingFilter && a.trainingId !== trainingFilter) return false;
      if (deptFilter && a.department !== deptFilter) return false;
      if (statusFilter === "OVERDUE") {
        if (!isOverdue(a.status, a.dueDate)) return false;
      } else if (statusFilter && a.status !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          a.employeeName.toLowerCase().includes(q) ||
          a.employeeEmail.toLowerCase().includes(q) ||
          a.trainingTitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assignments, search, trainingFilter, deptFilter, statusFilter]);

  function buildExportUrl() {
    const params = new URLSearchParams();
    if (trainingFilter) params.set("trainingId", trainingFilter);
    if (deptFilter) params.set("department", deptFilter);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    return `/api/admin/reports/export${qs ? `?${qs}` : ""}`;
  }

  async function sendReminder(payload: {
    trainingId?: string;
    assignmentId?: string;
  }) {
    const key = payload.assignmentId || "all";
    setSendingTarget(key);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setBanner(
          `Dispatched ${data.sent} reminder email(s) (targeted ${data.targeted} incomplete assignment(s)).`
        );
      }
    } finally {
      setSendingTarget(null);
    }
  }

  function copyText(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Header + responsive action buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
            Compliance reports and email log
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Audit module completion across departments, send reminders, and export CSV records
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
          <Link
            href="/admin/reports/executive"
            className="col-span-2 sm:col-span-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <FileText className="h-4 w-4 text-[#0369a1]" strokeWidth={1.5} />
            <span>Executive PDF</span>
          </Link>
          <button
            type="button"
            disabled={sendingTarget !== null}
            onClick={() =>
              sendReminder(
                trainingFilter ? { trainingId: trainingFilter } : {}
              )
            }
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
          >
            {sendingTarget === "all" ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <BellRing className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>
              {sendingTarget === "all" ? "Sending" : "Remind pending"}
            </span>
          </button>
          <a
            href={buildExportUrl()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {banner && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" strokeWidth={1.5} />
            <span>{banner}</span>
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="self-end sm:self-auto text-xs font-medium hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main tabbed card */}
      <div className="rounded-xl border border-slate-900/8 bg-white shadow-2xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-900/8 px-4 sm:px-6 pt-3 gap-4">
          <div className="flex gap-6 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab("progress")}
              className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
                tab === "progress"
                  ? "border-[#0369a1] text-[#111827]"
                  : "border-transparent text-[#6b7487] hover:text-[#111827]"
              }`}
            >
              Progress matrix{" "}
              <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
                {filtered.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("emails")}
              className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                tab === "emails"
                  ? "border-[#0369a1] text-[#111827]"
                  : "border-transparent text-[#6b7487] hover:text-[#111827]"
              }`}
            >
              <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Email delivery log</span>
              <span className="font-mono text-xs text-[#6b7487] tabular-nums">
                {emailLogs.length}
              </span>
            </button>
          </div>
          <span className="hidden sm:inline-block shrink-0 pb-3 text-xs text-[#6b7487]">
            Mode: <span className="font-mono text-[#111827]">{emailProvider}</span>
          </span>
        </div>

        {tab === "progress" ? (
          <>
            {/* Filters */}
            <div className="grid grid-cols-1 gap-3 border-b border-slate-900/8 bg-[#f5f7fa] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff or modules"
                  className="h-10 w-full rounded-lg border border-slate-900/15 bg-white pl-9 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                />
              </div>

              <select
                value={trainingFilter}
                onChange={(e) => setTrainingFilter(e.target.value)}
                className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
              >
                <option value="">All modules</option>
                {trainings.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
              >
                <option value="">All statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="QUIZ_PENDING">Quiz pending</option>
                <option value="WATCHING">Watching video</option>
                <option value="NOT_STARTED">Not started</option>
                <option value="OVERDUE">Overdue only</option>
              </select>
            </div>

            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#6b7487]">
                No matching training assignments found.
              </div>
            ) : (
              <>
                {/* Mobile progress cards */}
                <div className="divide-y divide-slate-900/8 md:hidden">
                  {filtered.map((a) => {
                    const overdue = isOverdue(a.status, a.dueDate);
                    return (
                      <div key={a.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#111827]">
                              {a.employeeName}
                            </div>
                            <div className="truncate text-xs text-[#6b7487]">
                              {a.department} · {a.trainingTitle}
                            </div>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${statusTextClass(
                              a.status,
                              overdue
                            )}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusDotClass(
                                a.status,
                                overdue
                              )}`}
                            />
                            {formatStatusLabel(a.status, overdue)}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#f5f7fa] p-2.5 text-xs font-mono tabular-nums">
                          <div>
                            <span className="block font-sans text-[#6b7487]">
                              Video
                            </span>
                            <span className="font-medium text-[#111827]">
                              {a.videoProgressPercent}%
                            </span>
                          </div>
                          <div>
                            <span className="block font-sans text-[#6b7487]">
                              Quiz
                            </span>
                            <span className="font-medium text-[#111827]">
                              {a.bestScorePercent !== null
                                ? `${a.bestScorePercent}%`
                                : "—"}
                            </span>
                          </div>
                          <div>
                            <span className="block font-sans text-[#6b7487]">
                              {a.completedAt ? "Done" : "Due"}
                            </span>
                            <span className="text-[#4b5565]">
                              {a.completedAt
                                ? formatDate(a.completedAt)
                                : formatDate(a.dueDate)}
                            </span>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          {a.status === "COMPLETED" ? (
                            <Link
                              href={`/trainings/${a.id}/certificate`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
                            >
                              <Award className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
                              <span>Certificate</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              disabled={sendingTarget !== null}
                              onClick={() =>
                                sendReminder({ assignmentId: a.id })
                              }
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                            >
                              {sendingTarget === a.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                              ) : (
                                <BellRing className="h-3.5 w-3.5" strokeWidth={1.5} />
                              )}
                              <span>
                                {sendingTarget === a.id ? "Sending" : "Remind"}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop progress table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-900/8 bg-[#f5f7fa] text-xs font-medium text-[#6b7487]">
                      <tr>
                        <th className="px-6 py-3 font-medium">Employee</th>
                        <th className="px-4 py-3 font-medium">Module</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Video</th>
                        <th className="px-4 py-3 font-medium text-right">
                          Quiz score
                        </th>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-6 py-3 font-medium text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/6">
                      {filtered.map((a) => {
                        const overdue = isOverdue(a.status, a.dueDate);
                        return (
                          <tr key={a.id} className="hover:bg-[#f5f7fa]/70">
                            <td className="px-6 py-3.5">
                              <div className="font-medium text-[#111827]">
                                {a.employeeName}
                              </div>
                              <div className="text-xs text-[#6b7487]">
                                {a.employeeEmail} · {a.department}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-[#111827]">
                              {a.trainingTitle}
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusTextClass(
                                  a.status,
                                  overdue
                                )}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${statusDotClass(
                                    a.status,
                                    overdue
                                  )}`}
                                />
                                {formatStatusLabel(a.status, overdue)}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#eceff4]">
                                  <div
                                    className="h-full bg-[#0369a1]"
                                    style={{
                                      width: `${a.videoProgressPercent}%`,
                                    }}
                                  />
                                </div>
                                <span className="font-mono text-xs tabular-nums text-[#4b5565]">
                                  {a.videoProgressPercent}%
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#111827]">
                              {a.bestScorePercent !== null
                                ? `${a.bestScorePercent}% (${a.attemptsCount})`
                                : "—"}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#6b7487] whitespace-nowrap">
                              {a.completedAt
                                ? `Done ${formatDate(a.completedAt)}`
                                : `Due ${formatDate(a.dueDate)}`}
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              {a.status === "COMPLETED" ? (
                                <Link
                                  href={`/trainings/${a.id}/certificate`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-2.5 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
                                >
                                  <Award className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
                                  <span>Cert</span>
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  disabled={sendingTarget !== null}
                                  onClick={() =>
                                    sendReminder({ assignmentId: a.id })
                                  }
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                                >
                                  {sendingTarget === a.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                                  ) : (
                                    <BellRing className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  )}
                                  <span>
                                    {sendingTarget === a.id
                                      ? "Sending"
                                      : "Remind"}
                                  </span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        ) : emailLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6b7487]">
            No emails have been triggered yet.
          </div>
        ) : (
          <>
            {/* Mobile email log cards */}
            <div className="divide-y divide-slate-900/8 md:hidden">
              {emailLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#111827]">
                        {log.recipient}
                      </div>
                      <div className="font-mono text-xs text-[#6b7487] tabular-nums">
                        {formatDateTime(log.createdAt)} · {log.type}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${
                        log.status === "SENT"
                          ? "text-emerald-700"
                          : log.status === "LOGGED_DEV"
                          ? "text-[#0369a1]"
                          : "text-red-700"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          log.status === "SENT"
                            ? "bg-emerald-600"
                            : log.status === "LOGGED_DEV"
                            ? "bg-[#0369a1]"
                            : "bg-red-600"
                        }`}
                      />
                      {log.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#4b5565]">{log.subject}</p>
                  {log.error && (
                    <p className="text-xs text-red-700">{log.error}</p>
                  )}
                  {log.preview && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => copyText(log.id, log.preview!)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-2.5 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
                      >
                        {copiedId === log.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" strokeWidth={1.5} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-[#4b5565]" strokeWidth={1.5} />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop email log table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-900/8 bg-[#f5f7fa] text-xs font-medium text-[#6b7487]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Time</th>
                    <th className="px-4 py-3 font-medium">Recipient</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Subject</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/6">
                  {emailLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#f5f7fa]/70">
                      <td className="px-6 py-3 font-mono text-xs tabular-nums text-[#6b7487] whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#111827]">
                        {log.recipient}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#4b5565]">
                        {log.type}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4b5565]">
                        {log.subject}
                        {log.error && (
                          <div className="text-xs text-red-700 mt-0.5">
                            {log.error}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            log.status === "SENT"
                              ? "text-emerald-700"
                              : log.status === "LOGGED_DEV"
                              ? "text-[#0369a1]"
                              : "text-red-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              log.status === "SENT"
                                ? "bg-emerald-600"
                                : log.status === "LOGGED_DEV"
                                ? "bg-[#0369a1]"
                                : "bg-red-600"
                            }`}
                          />
                          {log.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        {log.preview && (
                          <button
                            type="button"
                            onClick={() => copyText(log.id, log.preview!)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-2.5 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
                          >
                            {copiedId === log.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-700" strokeWidth={1.5} />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5 text-[#4b5565]" strokeWidth={1.5} />
                                <span>Copy URL</span>
                              </>
                            )}
                          </button>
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
