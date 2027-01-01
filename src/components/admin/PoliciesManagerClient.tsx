"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  PlusCircle,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/utils";
import { plainTextToEmailHtml, stripHtmlToPlainText } from "@/lib/email-html";
import { RichTextEmailEditor } from "@/components/admin/RichTextEmailEditor";

export interface PolicyAckView {
  id: string;
  userId: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  policyVersion: string;
  signatureName: string;
  acknowledgedAt: string;
  ipAddress: string | null;
}

export interface PolicySummaryView {
  id: string;
  title: string;
  category: string;
  version: string;
  summary: string;
  content: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  dueDate: string | null;
  publishedAt: string | null;
  updatedAt: string;
  signedCount: number;
  totalEmployees: number;
  complianceRate: number;
  acknowledgments: PolicyAckView[];
}

const POLICY_TEMPLATES = [
  {
    id: "aup",
    label: "Acceptable Use Policy",
    title: "Acceptable Use Policy (AUP)",
    category: "Governance & AI",
    summary:
      "Standards for responsible use of corporate laptops, email, cloud apps, and network resources.",
    content: `1. Purpose
This policy defines acceptable use of company-managed devices, accounts, email, and cloud systems to protect ReliSource and client information.

2. Device & Account Security
- Lock your workstation whenever stepping away and keep automatic OS/security updates enabled.
- Never share your corporate password, MFA codes, or session tokens with anyone, including IT staff.
- Do not install unauthorized software, browser extensions, or remote access tools on company devices.

3. Email & Messaging Safety
- Verify unexpected requests involving wire transfers, credentials, gift cards, or urgent document approvals via a second channel (phone or official internal chat).
- Report suspicious emails immediately using the RTL Shield Report Phishing tool.

4. Compliance
Violations of this policy may result in revoked system access and disciplinary review.`,
  },
  {
    id: "password",
    label: "Password & Auth Policy",
    title: "Password & Authentication Policy",
    category: "Identity & Access",
    summary:
      "Minimum password complexity, password manager use, and mandatory Multi-Factor Authentication (MFA).",
    content: `1. Password Standards
- Corporate passwords must be at least 12 characters long (passphrases encouraged) and unique to every system.
- Never reuse your corporate password on personal websites or third-party tools.

2. Multi-Factor Authentication (MFA)
- MFA is mandatory on corporate email, VPN, code repositories, cloud consoles, and HR/finance systems.
- Never approve unexpected MFA push notifications; deny and report immediately to IT Security.

3. Credential Storage
- Store work credentials only in approved password managers — never in plain-text files, spreadsheets, sticky notes, or chat messages.`,
  },
  {
    id: "data-protection",
    label: "Data Protection Policy",
    title: "Data Protection & Confidentiality Policy",
    category: "Data Protection",
    summary:
      "Classification, handling, transfer, and retention rules for confidential company and client data.",
    content: `1. Data Classification
All company and client records fall into Public, Internal, Confidential, or Restricted tiers. Treat customer PII, source code, contracts, and financial data as Confidential by default.

2. Handling & Transfer
- Share confidential files only through approved corporate cloud storage with least-privilege permissions — never via personal email or unapproved file-sharing sites.
- Do not store company or client datasets on unencrypted USB drives or personal devices.

3. Incident Reporting
- Report suspected data leaks, misdirected emails containing confidential files, or lost/stolen devices to Information Security within 1 hour of discovery.`,
  },
  {
    id: "ai-usage",
    label: "Generative AI Usage Policy",
    title: "Generative AI & LLM Usage Policy",
    category: "Governance & AI",
    summary:
      "Safe guidelines for using AI coding assistants and chatbots without exposing proprietary or client data.",
    content: `1. Approved Use
Employees may use company-approved AI tools to assist with drafting, summarizing, and coding provided all confidentiality and review rules below are followed.

2. Prohibited Inputs
- Never paste client PII, credentials, API keys, private contracts, health/financial records, or proprietary customer source code into unapproved public AI tools.
- Disable model training/history sharing whenever available on approved enterprise AI accounts.

3. Human Verification
- Employees remain fully accountable for verifying accuracy, security, and licensing of all AI-assisted code, reports, and communications before external or production use.`,
  },
];

const CATEGORIES = [
  "Identity & Access",
  "Threat Awareness",
  "Endpoint & Network",
  "Data Protection",
  "Governance & AI",
];

export function PoliciesManagerClient({
  initialPolicies,
  totalEmployees,
}: {
  initialPolicies: PolicySummaryView[];
  totalEmployees: number;
}) {
  const router = useRouter();
  const [policies, setPolicies] = useState(initialPolicies);
  const [tab, setTab] = useState<"list" | "editor">("list");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Editor state (create or edit)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState(POLICY_TEMPLATES[0].title);
  const [category, setCategory] = useState(POLICY_TEMPLATES[0].category);
  const [version, setVersion] = useState("1.0");
  const [summary, setSummary] = useState(POLICY_TEMPLATES[0].summary);
  const [content, setContent] = useState(() =>
    plainTextToEmailHtml(POLICY_TEMPLATES[0].content)
  );
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const publishedPolicies = policies.filter((p) => p.status === "PUBLISHED");
  const totalExpected = publishedPolicies.length * totalEmployees;
  const totalSigned = publishedPolicies.reduce(
    (sum, p) => sum + p.signedCount,
    0
  );
  const overallRate =
    totalExpected > 0
      ? Math.min(100, Math.round((totalSigned / totalExpected) * 100))
      : 0;

  async function reloadPolicies() {
    const res = await fetch("/api/admin/policies");
    if (res.ok) {
      const data = await res.json();
      setPolicies(data.policies);
    }
    router.refresh();
  }

  function startNewPolicy(tpl?: (typeof POLICY_TEMPLATES)[number]) {
    const t = tpl || POLICY_TEMPLATES[0];
    setEditingId(null);
    setTitle(t.title);
    setCategory(t.category);
    setVersion("1.0");
    setSummary(t.summary);
    setContent(plainTextToEmailHtml(t.content));
    setDueDate("");
    setStatus("PUBLISHED");
    setTab("editor");
  }

  function startEditPolicy(p: PolicySummaryView, bumpVersion = false) {
    setEditingId(p.id);
    setTitle(p.title);
    setCategory(p.category);
    if (bumpVersion) {
      const major = parseInt(p.version.split(".")[0] || "1", 10);
      setVersion(`${Number.isFinite(major) ? major + 1 : 2}.0`);
    } else {
      setVersion(p.version);
    }
    setSummary(p.summary);
    setContent(plainTextToEmailHtml(p.content));
    setDueDate(p.dueDate ? p.dueDate.slice(0, 10) : "");
    setStatus(p.status === "DRAFT" ? "DRAFT" : "PUBLISHED");
    setTab("editor");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSaving(true);
    try {
      const url = editingId
        ? `/api/admin/policies/${editingId}`
        : "/api/admin/policies";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          version,
          summary,
          content,
          status,
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to save policy.",
        });
        return;
      }

      setBanner({
        type: "success",
        text: editingId
          ? `Updated "${title}" (v${version}).`
          : `Published "${title}" (v${version}) for employee digital sign-off.`,
      });
      setTab("list");
      await reloadPolicies();
    } catch {
      setBanner({ type: "error", text: "Network error saving policy." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: PolicySummaryView) {
    if (
      !window.confirm(
        `Delete policy "${p.title}" and all of its sign-off records?`
      )
    ) {
      return;
    }
    setBusyId(p.id);
    try {
      const res = await fetch(`/api/admin/policies/${p.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await reloadPolicies();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
            Compliance policies and sign-off
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Publish versioned security policies, track digital employee attestations, and export audit proof
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
          <a
            href="/api/admin/policies/export"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <Download className="h-4 w-4 text-[#4b5565]" strokeWidth={1.5} />
            <span>Audit CSV</span>
          </a>
          <button
            type="button"
            onClick={() => startNewPolicy()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
            <span>New policy</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Overall policy sign-off
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {publishedPolicies.length > 0 ? `${overallRate}%` : "—"}
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {totalSigned} of {totalExpected} current attestations
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Published policies
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {publishedPolicies.length}
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {policies.length} total in library
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Active staff covered
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#111827] leading-none">
            {totalEmployees}
          </div>
          <p className="mt-2 text-xs text-[#6b7487]">
            Version-tracked attestations
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <span className="flex items-start gap-2">
            {banner.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" strokeWidth={1.5} />
            )}
            <span>{banner.text}</span>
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

      {/* Main Card */}
      <div className="rounded-xl border border-slate-900/8 bg-white shadow-2xs overflow-hidden">
        <div className="flex border-b border-slate-900/8 px-4 sm:px-6 pt-3 gap-6">
          <button
            type="button"
            onClick={() => setTab("list")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "list"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Policies{" "}
            <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
              {policies.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("editor")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "editor"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            {editingId ? "Edit policy" : "Create policy"}
          </button>
        </div>

        {tab === "list" ? (
          <div className="p-4 sm:p-6 space-y-4">
            {policies.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-8 text-center space-y-4">
                <FileCheck2
                  className="mx-auto h-8 w-8 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                <div>
                  <h2 className="text-base font-medium text-[#111827]">
                    No compliance policies published yet
                  </h2>
                  <p className="mt-1 text-sm text-[#6b7487]">
                    Start with one of the ready-to-use templates below to collect timestamped digital sign-offs.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {POLICY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => startNewPolicy(tpl)}
                      className="h-9 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {policies.map((p) => {
                  const isOpen = expandedId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-900/8 bg-white overflow-hidden"
                    >
                      <div className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`inline-flex items-center gap-1.5 font-medium ${
                                  p.status === "PUBLISHED"
                                    ? "text-emerald-700"
                                    : "text-amber-700"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    p.status === "PUBLISHED"
                                      ? "bg-emerald-600"
                                      : "bg-amber-500"
                                  }`}
                                />
                                {p.status.charAt(0) +
                                  p.status.slice(1).toLowerCase()}
                              </span>
                              <span className="rounded bg-[#eceff4] px-2 py-0.5 font-mono font-medium text-[#111827]">
                                v{p.version}
                              </span>
                              <span className="rounded bg-[#f5f7fa] px-2 py-0.5 text-[#4b5565]">
                                {p.category}
                              </span>
                              {p.dueDate && (
                                <span className="font-mono text-[#6b7487] tabular-nums">
                                  Due {formatDate(p.dueDate)}
                                </span>
                              )}
                            </div>

                            <h3 className="text-base font-medium text-[#111827]">
                              {p.title}
                            </h3>
                            <p className="text-xs text-[#6b7487]">{p.summary}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditPolicy(p, false)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[#4b5565]" strokeWidth={1.5} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditPolicy(p, true)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0369a1]/25 bg-[#0369a1]/[0.06] px-3 text-xs font-medium text-[#0369a1] hover:bg-[#0369a1]/12 cursor-pointer"
                              title="Publish a new version requiring employees to re-sign"
                            >
                              New version
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(isOpen ? null : p.id)
                              }
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
                            >
                              <span>Sign-offs ({p.signedCount})</span>
                              {isOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => handleDelete(p)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                            >
                              {busyId === p.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              )}
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>

                        {/* Sign-off bar */}
                        <div>
                          <div className="flex justify-between text-xs text-[#4b5565] mb-1.5 font-mono tabular-nums">
                            <span>
                              {p.signedCount}/{p.totalEmployees} employees signed
                              v{p.version}
                            </span>
                            <span>{p.complianceRate}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
                            <div
                              className="h-full rounded-full bg-[#0369a1]"
                              style={{ width: `${p.complianceRate}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Expandable Audit Sign-Off Log */}
                      {isOpen && (
                        <div className="border-t border-slate-900/8 bg-[#f5f7fa] p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#111827]">
                              Digital attestations for v{p.version}
                            </span>
                            <a
                              href={`/api/admin/policies/export?policyId=${p.id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0369a1] hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                              Export policy CSV
                            </a>
                          </div>

                          {p.acknowledgments.length === 0 ? (
                            <p className="text-xs text-[#6b7487]">
                              No employees have signed version {p.version} yet.
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-900/8 rounded-lg border border-slate-900/8 bg-white">
                              {p.acknowledgments.map((ack) => (
                                <div
                                  key={ack.id}
                                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                                >
                                  <div>
                                    <span className="font-medium text-[#111827]">
                                      {ack.employeeName}
                                    </span>{" "}
                                    <span className="text-[#6b7487]">
                                      ({ack.department} · {ack.employeeEmail})
                                    </span>
                                  </div>
                                  <div className="font-mono text-[#4b5565] tabular-nums">
                                    Signed &ldquo;{ack.signatureName}&rdquo; ·{" "}
                                    {formatDateTime(ack.acknowledgedAt)}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-5">
            {!editingId && (
              <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4 space-y-2.5">
                <div className="text-xs font-medium text-[#4b5565]">
                  Starter policy templates
                </div>
                <div className="flex flex-wrap gap-2">
                  {POLICY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => startNewPolicy(tpl)}
                      className="h-8 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[#111827]">
                  Policy title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm focus:border-[#0369a1]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Version *
                </label>
                <input
                  type="text"
                  required
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 font-mono text-sm focus:border-[#0369a1]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "DRAFT" | "PUBLISHED")
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm focus:border-[#0369a1]"
                >
                  <option value="PUBLISHED">Published (visible to staff)</option>
                  <option value="DRAFT">Draft (hidden)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm focus:border-[#0369a1]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Sign-off due date (optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm focus:border-[#0369a1]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[#111827]">
                  Short summary *
                </label>
                <input
                  type="text"
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm focus:border-[#0369a1]"
                />
              </div>
            </div>

            <RichTextEmailEditor
              variant="document"
              label="Full policy text *"
              value={content}
              onChange={setContent}
            />
            {stripHtmlToPlainText(content).length < 20 && (
              <p className="text-xs text-amber-700">
                Enter at least 20 characters of policy text before saving.
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setTab("list")}
                className="h-10 rounded-lg border border-slate-900/12 bg-white px-4 text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
              >
                {saving && (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                )}
                <span>
                  {saving
                    ? "Saving"
                    : editingId
                    ? "Save policy changes"
                    : "Publish policy"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
