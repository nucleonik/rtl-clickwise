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

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState<"EMPLOYEE" | "ADMIN">("EMPLOYEE");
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
        text: `Deleted ${user.name} (${user.email}) and removed ${data.deletedAssignments} assignment(s).`,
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

  function renderRisk(u: EmployeeSummaryRow) {
    if (u.riskScore === null || !u.riskLevel) {
      return <span className="font-mono text-xs text-[#6b7487]">—</span>;
    }
    const dot =
      u.riskLevel === "HIGH"
        ? "bg-red-600"
        : u.riskLevel === "MEDIUM"
        ? "bg-amber-600"
        : "bg-emerald-600";
    const text =
      u.riskLevel === "HIGH"
        ? "text-red-700"
        : u.riskLevel === "MEDIUM"
        ? "text-amber-700"
        : "text-emerald-700";
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${text}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        {u.riskScore}/100
      </span>
    );
  }

  function renderUserActions(u: EmployeeSummaryRow, compact = false) {
    const btnH = compact ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-xs";
    return (
      <div
        className={`flex flex-wrap items-center gap-1.5 ${
          compact ? "justify-end" : ""
        }`}
      >
        {u.isActive && (
          <button
            type="button"
            disabled={busyActionId !== null}
            onClick={() => sendPasswordReset(u)}
            className={`inline-flex ${btnH} items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white font-medium text-[#111827] hover:bg-[#eceff4] disabled:opacity-60 cursor-pointer`}
            title="Email a single-use password reset link"
          >
            {busyActionId === `reset-${u.id}` ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <KeyRound className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
            )}
            <span>
              {busyActionId === `reset-${u.id}` ? "Sending" : "Reset password"}
            </span>
          </button>
        )}

        <button
          type="button"
          disabled={busyActionId !== null}
          onClick={() => toggleUserActive(u)}
          className={`inline-flex ${btnH} items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white font-medium text-[#4b5565] hover:bg-[#eceff4] hover:text-[#111827] disabled:opacity-60 cursor-pointer`}
        >
          {busyActionId === `toggle-${u.id}` ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
          ) : u.isActive ? (
            <UserX className="h-3.5 w-3.5 text-[#6b7487]" strokeWidth={1.5} />
          ) : (
            <UserCheck className="h-3.5 w-3.5 text-emerald-700" strokeWidth={1.5} />
          )}
          <span>
            {busyActionId === `toggle-${u.id}`
              ? "Updating"
              : u.isActive
              ? "Deactivate"
              : "Reactivate"}
          </span>
        </button>

        <button
          type="button"
          disabled={busyActionId !== null}
          onClick={() => deleteEmployee(u)}
          className={`inline-flex ${btnH} items-center gap-1.5 rounded-lg border border-red-200 bg-white font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer`}
          title="Permanently delete employee and records"
        >
          {busyActionId === `delete-${u.id}` ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
          ) : (
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
          <span>{busyActionId === `delete-${u.id}` ? "Deleting" : "Delete"}</span>
        </button>
      </div>
    );
  }

  function renderInviteActions(inv: InvitationRow, compact = false) {
    const btnH = compact ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-xs";
    return (
      <div
        className={`flex flex-wrap items-center gap-1.5 ${
          compact ? "justify-end" : ""
        }`}
      >
        {inv.status === "PENDING" && inv.inviteUrl && (
          <button
            type="button"
            onClick={() => copyLink(inv.id, inv.inviteUrl!)}
            className={`inline-flex ${btnH} items-center gap-1.5 rounded-lg border border-[#0369a1]/25 bg-[#0369a1]/[0.05] font-medium text-[#0369a1] hover:bg-[#0369a1]/10 cursor-pointer`}
          >
            {copiedId === inv.id ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                Copy link
              </>
            )}
          </button>
        )}
        {inv.status !== "ACCEPTED" && (
          <button
            type="button"
            disabled={busyActionId === `resend-${inv.id}`}
            onClick={() => handleResend(inv.id)}
            className={`inline-flex ${btnH} items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white font-medium text-[#4b5565] hover:bg-[#eceff4] disabled:opacity-60 cursor-pointer`}
          >
            {busyActionId === `resend-${inv.id}` ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>
              {busyActionId === `resend-${inv.id}` ? "Sending" : "Resend"}
            </span>
          </button>
        )}
        {inv.status === "PENDING" && (
          <button
            type="button"
            disabled={busyActionId === `revoke-${inv.id}`}
            onClick={() => handleRevoke(inv.id)}
            className={`inline-flex ${btnH} items-center gap-1.5 rounded-lg border border-red-200 bg-white font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer`}
          >
            {busyActionId === `revoke-${inv.id}` ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
            ) : (
              <Ban className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>Revoke</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
          Employees and invitations
        </h1>
        <p className="mt-1 text-sm text-[#4b5565]">
          Invite staff individually or in bulk, issue password reset links, and review risk scores
        </p>
      </div>

      {/* Invite panel */}
      <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-900/8 pb-4">
          <h2 className="text-base font-medium text-[#111827]">
            Send invitations
          </h2>

          <div className="grid grid-cols-2 sm:inline-flex rounded-lg bg-[#eceff4] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setInviteMode("single")}
              className={`h-8 rounded-md px-3 cursor-pointer ${
                inviteMode === "single"
                  ? "bg-white text-[#111827] shadow-2xs"
                  : "text-[#4b5565]"
              }`}
            >
              Single invite
            </button>
            <button
              type="button"
              onClick={() => setInviteMode("bulk")}
              className={`h-8 rounded-md px-3 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                inviteMode === "bulk"
                  ? "bg-white text-[#111827] shadow-2xs"
                  : "text-[#4b5565]"
              }`}
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
              Bulk CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {successLinks.length > 0 && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" strokeWidth={1.5} />
              Invitations processed
            </div>
            <ul className="space-y-2 text-xs">
              {successLinks.map((r, i) => (
                <li
                  key={i}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-white px-3 py-2.5 border border-emerald-200/80"
                >
                  <span className="break-all">
                    <strong className="font-medium text-[#111827]">{r.email}</strong>{" "}
                    — {r.message || "Invitation created and email sent"}
                  </span>
                  {r.inviteUrl && (
                    <button
                      type="button"
                      onClick={() => copyLink(`res-${i}`, r.inviteUrl!)}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      {copiedId === `res-${i}` ? (
                        <>
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Copy invite link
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
              placeholder="Work email *"
              className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] placeholder:text-[#6b7487]/80 focus:border-[#0369a1]"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] placeholder:text-[#6b7487]/80 focus:border-[#0369a1]"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department"
              className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] placeholder:text-[#6b7487]/80 focus:border-[#0369a1]"
            />
            <select
              value={role}
              onChange={(e) =>
                setRole(e.target.value as "EMPLOYEE" | "ADMIN")
              }
              className="h-10 rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 sm:col-span-2 lg:col-span-1 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <MailPlus className="h-4 w-4" strokeWidth={1.5} />
              )}
              <span>Send invite</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleBulkInvite} className="mt-4 space-y-3">
            <p className="text-xs text-[#6b7487]">
              One employee per line:{" "}
              <code className="rounded bg-[#eceff4] px-1.5 py-0.5 font-mono text-[#111827]">
                email@company.com, Full Name, Department
              </code>
            </p>
            <textarea
              rows={4}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`sara@company.com, Sara Lee, Engineering\njohn@company.com, John Patel, Finance`}
              className="w-full rounded-lg border border-slate-900/15 bg-white p-3 font-mono text-xs text-[#111827] focus:border-[#0369a1]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <Upload className="h-4 w-4" strokeWidth={1.5} />
              )}
              <span>Send bulk invitations</span>
            </button>
          </form>
        )}
      </section>

      {/* Action banner */}
      {actionMessage && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            actionMessage.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <span className="flex items-start gap-2">
            {actionMessage.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" strokeWidth={1.5} />
            )}
            <span>{actionMessage.text}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {actionMessage.copyUrl && (
              <button
                type="button"
                onClick={() => copyLink("reset-url", actionMessage.copyUrl!)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0369a1] px-3 text-xs font-medium text-white hover:bg-[#075985] cursor-pointer"
              >
                {copiedId === "reset-url" ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Copy reset link
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-xs font-medium hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Directory & Invitations */}
      <section className="rounded-xl border border-slate-900/8 bg-white shadow-2xs overflow-hidden">
        <div className="flex border-b border-slate-900/8 px-4 sm:px-6 pt-3 gap-6 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setTab("employees")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "employees"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Registered accounts{" "}
            <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
              {users.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("invites")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "invites"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Invitation history{" "}
            <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
              {invites.length}
            </span>
          </button>
        </div>

        {tab === "employees" ? (
          <>
            {/* Mobile card list */}
            <div className="divide-y divide-slate-900/8 md:hidden">
              {users.map((u) => (
                <div key={u.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-[#111827]">
                          {u.name}
                        </span>
                        <span className="rounded bg-[#eceff4] px-1.5 py-0.5 text-[11px] font-medium text-[#4b5565]">
                          {u.role === "ADMIN" ? "Admin" : "Employee"}
                        </span>
                      </div>
                      <div className="truncate text-xs text-[#6b7487]">
                        {u.email}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${
                        u.isActive ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          u.isActive ? "bg-emerald-600" : "bg-red-600"
                        }`}
                      />
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#f5f7fa] p-2.5 text-xs">
                    <div>
                      <span className="block text-[#6b7487]">Department</span>
                      <span className="font-medium text-[#111827] truncate block">
                        {u.department || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#6b7487]">Risk score</span>
                      <div className="mt-0.5">{renderRisk(u)}</div>
                    </div>
                    <div>
                      <span className="block text-[#6b7487]">Trainings</span>
                      <span className="font-mono font-medium tabular-nums text-[#111827]">
                        {u.stats.completed}/{u.stats.assigned}
                        {u.stats.avgScore !== null && ` · ${u.stats.avgScore}%`}
                      </span>
                    </div>
                  </div>

                  <div className="pt-0.5">{renderUserActions(u, false)}</div>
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
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Risk score</th>
                    <th className="px-4 py-3 font-medium text-right">
                      Trainings
                    </th>
                    <th className="px-4 py-3 font-medium text-right">
                      Avg score
                    </th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/6">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#f5f7fa]/70">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-[#111827]">
                          {u.name}
                        </div>
                        <div className="text-xs text-[#6b7487]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-[#4b5565]">
                        {u.department || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            u.role === "ADMIN"
                              ? "bg-[#111827] text-white"
                              : "bg-[#eceff4] text-[#4b5565]"
                          }`}
                        >
                          {u.role === "ADMIN" ? "Admin" : "Employee"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">{renderRisk(u)}</td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#111827]">
                        {u.stats.completed}/{u.stats.assigned}
                        {u.stats.overdue > 0 && (
                          <span className="ml-1.5 text-red-700">
                            ({u.stats.overdue} overdue)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#4b5565]">
                        {u.stats.avgScore !== null
                          ? `${u.stats.avgScore}%`
                          : "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            u.isActive ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              u.isActive ? "bg-emerald-600" : "bg-red-600"
                            }`}
                          />
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {renderUserActions(u, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : invites.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6b7487]">
            No invitations sent yet.
          </div>
        ) : (
          <>
            {/* Mobile invite cards */}
            <div className="divide-y divide-slate-900/8 md:hidden">
              {invites.map((inv) => (
                <div key={inv.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#111827]">
                        {inv.email}
                      </div>
                      <div className="text-xs text-[#6b7487]">
                        {inv.name || "Unnamed"}
                        {inv.department ? ` · ${inv.department}` : ""}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${
                        inv.status === "ACCEPTED"
                          ? "text-emerald-700"
                          : inv.status === "PENDING"
                          ? "text-amber-700"
                          : "text-[#6b7487]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          inv.status === "ACCEPTED"
                            ? "bg-emerald-600"
                            : inv.status === "PENDING"
                            ? "bg-amber-600"
                            : "bg-[#6b7487]"
                        }`}
                      />
                      {inv.status.charAt(0) + inv.status.slice(1).toLowerCase()}
                    </span>
                  </div>
                  <div className="text-xs text-[#6b7487] tabular-nums">
                    Expires {formatDate(inv.expiresAt)}
                  </div>
                  <div>{renderInviteActions(inv, false)}</div>
                </div>
              ))}
            </div>

            {/* Desktop invite table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-900/8 bg-[#f5f7fa] text-xs font-medium text-[#6b7487]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Invitee</th>
                    <th className="px-4 py-3 font-medium">Department</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Expires</th>
                    <th className="px-6 py-3 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/6">
                  {invites.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#f5f7fa]/70">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-[#111827]">
                          {inv.email}
                        </div>
                        {inv.name && (
                          <div className="text-xs text-[#6b7487]">
                            {inv.name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#4b5565]">
                        {inv.department || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            inv.status === "ACCEPTED"
                              ? "text-emerald-700"
                              : inv.status === "PENDING"
                              ? "text-amber-700"
                              : "text-[#6b7487]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              inv.status === "ACCEPTED"
                                ? "bg-emerald-600"
                                : inv.status === "PENDING"
                                ? "bg-amber-600"
                                : "bg-[#6b7487]"
                            }`}
                          />
                          {inv.status.charAt(0) +
                            inv.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#6b7487]">
                        {formatDate(inv.expiresAt)}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {renderInviteActions(inv, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
