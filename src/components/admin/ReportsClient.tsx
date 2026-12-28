"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  BellRing,
  Search,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Award,
  Copy,
  Check,
  Loader2,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Compliance Reports &amp; Email Delivery Log
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Audit employee completion progress across every module, export CSV
            reports, and send email reminders.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={sendingTarget !== null}
            onClick={() =>
              sendReminder(
                trainingFilter ? { trainingId: trainingFilter } : {}
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
          >
            {sendingTarget === "all" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <BellRing className="h-4 w-4" />
            )}
            {sendingTarget === "all" ? "Sending Reminders..." : "Remind All Pending"}
          </button>
          <a
            href={buildExportUrl()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 pt-3">
          <div className="flex gap-6">
            <button
              type="button"
              onClick={() => setTab("progress")}
              className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
                tab === "progress"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Employee Progress Matrix ({filtered.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("emails")}
              className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer inline-flex items-center gap-1.5 ${
                tab === "emails"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Mail className="h-4 w-4" />
              Email Delivery Log ({emailLogs.length})
            </button>
          </div>
          <span className="hidden sm:inline-block pb-3 text-xs text-slate-500">
            Email Mode: <strong className="uppercase">{emailProvider}</strong>
          </span>
        </div>

        {tab === "progress" ? (
          <>
            {/* Filters */}
            <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search employee or training..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={trainingFilter}
                onChange={(e) => setTrainingFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">All Trainings</option>
                {trainings.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="QUIZ_PENDING">Quiz Pending</option>
                <option value="WATCHING">Watching Video</option>
                <option value="NOT_STARTED">Not Started</option>
                <option value="OVERDUE">Overdue Only</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No matching training assignments found.
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Employee</th>
                      <th className="px-5 py-3">Training</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Video %</th>
                      <th className="px-5 py-3">Quiz Score</th>
                      <th className="px-5 py-3">Due / Completed</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((a) => {
                      const overdue = isOverdue(a.status, a.dueDate);
                      return (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">
                              {a.employeeName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {a.employeeEmail} · {a.department}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-medium text-slate-800">
                            {a.trainingTitle}
                          </td>
                          <td className="px-5 py-3.5">
                            {overdue ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                                <AlertTriangle className="h-3 w-3" />
                                Overdue
                              </span>
                            ) : (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  a.status === "COMPLETED"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : a.status === "QUIZ_PENDING"
                                    ? "bg-indigo-100 text-indigo-800"
                                    : a.status === "WATCHING"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {a.status.replace("_", " ")}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className="h-full bg-blue-600"
                                  style={{
                                    width: `${a.videoProgressPercent}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs text-slate-600">
                                {a.videoProgressPercent}%
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {a.bestScorePercent !== null
                              ? `${a.bestScorePercent}% (${a.attemptsCount})`
                              : "—"}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">
                            {a.completedAt
                              ? `Done ${formatDate(a.completedAt)}`
                              : `Due ${formatDate(a.dueDate)}`}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {a.status === "COMPLETED" ? (
                              <Link
                                href={`/trainings/${a.id}/certificate`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Award className="h-3.5 w-3.5 text-blue-600" />
                                Cert
                              </Link>
                            ) : (
                              <button
                                type="button"
                                disabled={sendingTarget !== null}
                                onClick={() =>
                                  sendReminder({ assignmentId: a.id })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                              >
                                {sendingTarget === a.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <BellRing className="h-3.5 w-3.5" />
                                )}
                                {sendingTarget === a.id ? "Sending..." : "Remind"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : (
          <div className="overflow-x-auto">
            {emailLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No emails have been triggered yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Time</th>
                    <th className="px-5 py-3">Recipient</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Subject</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {emailLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {log.recipient}
                      </td>
                      <td className="px-5 py-3 text-xs font-semibold text-slate-600">
                        {log.type}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {log.subject}
                        {log.error && (
                          <div className="text-xs text-red-600 mt-0.5">
                            {log.error}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            log.status === "SENT"
                              ? "bg-emerald-100 text-emerald-800"
                              : log.status === "LOGGED_DEV"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {log.preview && (
                          <button
                            type="button"
                            onClick={() => copyText(log.id, log.preview!)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            {copiedId === log.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />{" "}
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" /> Copy URL
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
