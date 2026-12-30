"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MailPlus,
  Copy,
  Check,
  RefreshCw,
  Ban,
  Upload,
  UserCheck,
  UserX,
  Trash2,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { formatDate } from "@/lib/utils";

export interface EmployeeSummaryRow {
  id: string;
  email: string;
  name: string;
  role: string;
  department: string;
  isActive: boolean;
  createdAt: string;
  riskScore: number | null;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | null;
  stats: {
    assigned: number;
    completed: number;
    pending: number;
    overdue: number;
    avgScore: number | null;
  };
}

export interface InvitationRow {
  id: string;
  email: string;
  name: string | null;
  department: string | null;
  role: string;
  status: string;
  inviteUrl: string | null;
  expiresAt: string;
  createdAt: string;
}

export function EmployeesManagerClient({
  initialUsers,
  initialInvites,
}: {
  initialUsers: EmployeeSummaryRow[];
  initialInvites: InvitationRow[];
}) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [invites, setInvites] = useState(initialInvites);
  const [tab, setTab] = useState<"employees" | "invites">("employees");
  const [inviteMode, setInviteMode] = useState<"single" | "bulk">("single");

  // Single invite state
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState<"EMPLOYEE" | "ADMIN">("EMPLOYEE");

  // Bulk CSV paste state
  const [bulkText, setBulkText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successLinks, setSuccessLinks] = useState<
    Array<{ email: string; inviteUrl?: string; message?: string }>
  >([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
    copyUrl?: string;
  } | null>(null);

  async function reloadData() {
    const [uRes, iRes] = await Promise.all([
      fetch("/api/admin/employees"),
      fetch("/api/invites"),
    ]);
    if (uRes.ok) {
      const d = await uRes.json();
      setUsers(d.users);
    }
    if (iRes.ok) {
      const d = await iRes.json();
      setInvites(d.invitations);
    }
    router.refresh();
  }

  async function handleSingleInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessLinks([]);
    setSubmitting(true);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, department, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send invite.");
        return;
      }
      setSuccessLinks(data.results || []);
      setEmail("");
      setName("");
      setDepartment("");
      setRole("EMPLOYEE");
      await reloadData();
    } catch {
      setError("Network error while sending invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBulkInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessLinks([]);

    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed = lines
      .map((line) => {
        const parts = line.split(",").map((p) => p.trim());
        return {
          email: parts[0] || "",
          name: parts[1] || undefined,
          department: parts[2] || undefined,
          role: "EMPLOYEE" as const,
        };
      })
      .filter((item) => item.email.includes("@"));

    if (parsed.length === 0) {
      setError(
        "Enter at least one valid email line (format: email, Full Name, Department)."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invites: parsed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Bulk invite failed.");
        return;
      }
      setSuccessLinks(data.results || []);
      setBulkText("");
      await reloadData();
    } catch {
      setError("Network error while sending bulk invitations.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend(inviteId: string) {
    setBusyActionId(`resend-${inviteId}`);
    try {
      const res = await fetch(`/api/invites/${inviteId}`, { method: "POST" });
      if (res.ok) {
        await reloadData();
      }
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleRevoke(inviteId: string) {
    setBusyActionId(`revoke-${inviteId}`);
    try {
      const res = await fetch(`/api/invites/${inviteId}`, { method: "DELETE" });
      if (res.ok) {
        await reloadData();
      }
    } finally {
      setBusyActionId(null);
    }
  }

  async function toggleUserActive(user: EmployeeSummaryRow) {
    setActionMessage(null);
    setBusyActionId(`toggle-${user.id}`);
    try {
      const res = await fetch("/api/admin/employees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, isActive: !user.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({
          type: "error",
          text: data.error || "Failed to update account.",
        });
        return;
      }
      await reloadData();
    } finally {
      setBusyActionId(null);
    }
  }

  async function sendPasswordReset(user: EmployeeSummaryRow) {
    const confirmed = window.confirm(
      `Send a password reset link to ${user.name} (${user.email})?\n\nThe link will be single-use and valid for 24 hours.`
    );
    if (!confirmed) return;

    setActionMessage(null);
    setBusyActionId(`reset-${user.id}`);
    try {
      const res = await fetch("/api/admin/employees/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({
          type: "error",
          text: data.error || "Failed to send password reset link.",
          copyUrl: data.resetUrl,
        });
        return;
      }
      setActionMessage({
        type: "success",
        text: `Password reset link emailed to ${user.email} (valid for 24 hours).`,
        copyUrl: data.resetUrl,
      });
    } catch {
      setActionMessage({
        type: "error",
        text: "Network error while sending password reset link.",
      });
    } finally {
      setBusyActionId(null);
    }
  }

  async function deleteEmployee(user: EmployeeSummaryRow) {
    const confirmed = window.confirm(
      `Permanently delete ${user.name} (${user.email})?\n\nThis will also remove all of their training assignments, quiz records, and invitations. This action cannot be undone.`
    );
    if (!confirmed) return;

    setActionMessage(null);
    setBusyActionId(`delete-${user.id}`);
    try {
      const res = await fetch("/api/admin/employees", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({
          type: "error",
          text: data.error || "Failed to delete employee.",
        });
        return;
      }
      setActionMessage({
        type: "success",
        text: `Deleted ${user.name} (${user.email}) and cleaned up ${data.deletedAssignments} assignment(s).`,
      });
      await reloadData();
    } catch {
      setActionMessage({
        type: "error",
        text: "Network error while deleting employee.",
      });
    } finally {
      setBusyActionId(null);
    }
  }

  function copyLink(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Employees &amp; Invitations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Invite employees individually or via CSV, manage access, and track
          individual training progress.
        </p>
      </div>

      {/* Invite Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <MailPlus className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Send Employee Invitations
            </h2>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setInviteMode("single")}
              className={`rounded-md px-3 py-1.5 cursor-pointer ${
                inviteMode === "single"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Single Invite
            </button>
            <button
              type="button"
              onClick={() => setInviteMode("bulk")}
              className={`rounded-md px-3 py-1.5 cursor-pointer inline-flex items-center gap-1 ${
                inviteMode === "bulk"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Bulk CSV Paste
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successLinks.length > 0 && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Invitation processing complete:
            </div>
            <ul className="space-y-1.5 text-xs">
              {successLinks.map((r, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 border border-emerald-200"
                >
                  <span>
                    <strong>{r.email}</strong> —{" "}
                    {r.message || "Invitation created & email triggered"}
                  </span>
                  {r.inviteUrl && (
                    <button
                      type="button"
                      onClick={() => copyLink(`res-${i}`, r.inviteUrl!)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      {copiedId === `res-${i}` ? (
                        <>
                          <Check className="h-3 w-3" /> Copied Link
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Invite Link
                        </>
                      )}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {inviteMode === "single" ? (
          <form
            onSubmit={handleSingleInvite}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="employee@company.com *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department (e.g. Finance)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <select
              value={role}
              onChange={(e) =>
                setRole(e.target.value as "EMPLOYEE" | "ADMIN")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MailPlus className="h-4 w-4" />
              )}
              Send Invite
            </button>
          </form>
        ) : (
          <form onSubmit={handleBulkInvite} className="mt-4 space-y-3">
            <p className="text-xs text-slate-500">
              Paste one employee per line in CSV format:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">
                email@company.com, Full Name, Department
              </code>
            </p>
            <textarea
              rows={4}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`sara@company.com, Sara Lee, Engineering\njohn@company.com, John Patel, Finance`}
              className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Send Bulk Invitations
            </button>
          </form>
        )}
      </div>

      {/* Directory & Invitations Tabs */}
      {actionMessage && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            actionMessage.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {actionMessage.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            {actionMessage.text}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {actionMessage.copyUrl && (
              <button
                type="button"
                onClick={() => copyLink("reset-url", actionMessage.copyUrl!)}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                {copiedId === "reset-url" ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Reset Link
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-xs font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200 px-6 pt-3 gap-6">
          <button
            type="button"
            onClick={() => setTab("employees")}
            className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "employees"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Registered Accounts ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("invites")}
            className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "invites"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Invitation History ({invites.length})
          </button>
        </div>

        {tab === "employees" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Employee</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Risk Score</th>
                  <th className="px-6 py-3">Trainings</th>
                  <th className="px-6 py-3">Avg Score</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {u.name}
                      </div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {u.department}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.role === "ADMIN"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      {u.riskScore !== null && u.riskLevel ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            u.riskLevel === "HIGH"
                              ? "bg-red-100 text-red-700"
                              : u.riskLevel === "MEDIUM"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {u.riskScore}/100
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      <strong>{u.stats.completed}</strong> / {u.stats.assigned}
                      {u.stats.overdue > 0 && (
                        <span className="ml-2 text-xs font-semibold text-red-600">
                          ({u.stats.overdue} overdue)
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {u.stats.avgScore !== null ? `${u.stats.avgScore}%` : "—"}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                        {u.isActive && (
                          <button
                            type="button"
                            disabled={busyActionId !== null}
                            onClick={() => sendPasswordReset(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
                            title="Email a single-use password reset link to this user"
                          >
                            {busyActionId === `reset-${u.id}` ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Sending...
                              </>
                            ) : (
                              <>
                                <KeyRound className="h-3.5 w-3.5" />
                                Reset Password
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyActionId !== null}
                          onClick={() => toggleUserActive(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                        >
                          {busyActionId === `toggle-${u.id}` ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Updating...
                            </>
                          ) : u.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-amber-600" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              Reactivate
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId !== null}
                          onClick={() => deleteEmployee(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                          title="Permanently delete employee and their records"
                        >
                          {busyActionId === `delete-${u.id}` ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Deleting...
                            </>
                          ) : (
                            <>
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {invites.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No invitations sent yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Invitee</th>
                    <th className="px-6 py-3">Department</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Expires</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invites.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {inv.email}
                        </div>
                        {inv.name && (
                          <div className="text-xs text-slate-500">
                            {inv.name}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {inv.department || "—"}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            inv.status === "ACCEPTED"
                              ? "bg-emerald-100 text-emerald-800"
                              : inv.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {formatDate(inv.expiresAt)}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {inv.status === "PENDING" && inv.inviteUrl && (
                            <button
                              type="button"
                              onClick={() => copyLink(inv.id, inv.inviteUrl!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                            >
                              {copiedId === inv.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> Copy Link
                                </>
                              )}
                            </button>
                          )}
                          {inv.status !== "ACCEPTED" && (
                            <button
                              type="button"
                              disabled={busyActionId === `resend-${inv.id}`}
                              onClick={() => handleResend(inv.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                            >
                              {busyActionId === `resend-${inv.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                              {busyActionId === `resend-${inv.id}`
                                ? "Sending..."
                                : "Resend"}
                            </button>
                          )}
                          {inv.status === "PENDING" && (
                            <button
                              type="button"
                              disabled={busyActionId === `revoke-${inv.id}`}
                              onClick={() => handleRevoke(inv.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                            >
                              {busyActionId === `revoke-${inv.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Ban className="h-3.5 w-3.5" />
                              )}
                              Revoke
                            </button>
                          )}
                        </div>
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
