"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Send,
  Mail,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  MousePointerClick,
  ShieldCheck,
  Download,
  Loader2,
  AlertCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  PlugZap,
  BookOpen,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";

export interface PhishingSenderView {
  id: string;
  label: string;
  fromName: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  createdAt: string;
}

export interface PhishingTargetView {
  id: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  deliveryStatus: "SENT" | "FAILED";
  deliveryError: string | null;
  sentAt: string;
  openedAt: string | null;
  openCount: number;
  clickedAt: string | null;
  clickCount: number;
  remedialAssignmentId: string | null;
  remedialAssignedAt: string | null;
}

export interface PhishingCampaignView {
  id: string;
  name: string;
  senderLabel: string;
  senderEmail: string;
  senderFromName: string;
  subject: string;
  remedialTrainingId: string | null;
  remedialTrainingTitle: string | null;
  remedialDueDays: number;
  totalTargeted: number;
  totalSent: number;
  totalFailed: number;
  sentAt: string;
  stats: {
    deliveredCount: number;
    openedCount: number;
    clickedCount: number;
    safeCount: number;
    openRate: number;
    clickRate: number;
    safeRate: number;
  };
  targets: PhishingTargetView[];
}

export interface TrainingSelectOption {
  id: string;
  title: string;
  category: string;
  status: string;
}

export interface EmployeeSelectOption {
  id: string;
  name: string;
  email: string;
  department: string;
}

const STARTER_TEMPLATES = [
  {
    id: "password-expiry",
    label: "IT Password Expiry",
    name: "Q1 IT Password Reset Simulation",
    subject: "Action Required: Your Corporate Email Password Expires in 24 Hours",
    linkLabel: "Keep Current Password",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nOur automated IT security check detected that your corporate email password is scheduled to expire within 24 hours. To prevent interruption to your email and VPN access, please confirm your account right away.\n\n{{PHISHING_LINK}}\n\nFailure to verify before 5:00 PM today will result in temporary account suspension.\n\nRegards,\nIT Helpdesk Operations`,
    redFlags: [
      "Artificial urgency threatening account suspension within 24 hours.",
      "Sender email comes from an external/unverified demo address rather than official IT.",
      "Legitimate IT departments never ask you to 'keep your current password' via an email link.",
    ],
  },
  {
    id: "hr-policy",
    label: "HR Policy / Bonus Update",
    name: "HR Benefit & Policy Review Simulation",
    subject: "Updated 2027 Employee Compensation & Leave Policy — Sign-Off Needed",
    linkLabel: "View Confidential HR Document",
    bodyText: `Hello {{EMPLOYEE_NAME}},\n\nHuman Resources has uploaded the revised Employee Compensation & Annual Leave Policy for your department. All staff members are required to review and acknowledge the document before Friday.\n\n{{PHISHING_LINK}}\n\nThank you for your prompt cooperation,\nHR Administration`,
    redFlags: [
      "Emotional or financial bait ('Compensation & Leave Policy') designed to make you click quickly.",
      "Unexpected external link instead of your company's official HR intranet.",
      "Check the actual sender email address — display names are easy to spoof.",
    ],
  },
  {
    id: "shared-doc",
    label: "Shared Document / Invoice",
    name: "Shared File Verification Simulation",
    subject: "Reminder: Pending Document Shared With You for Approval",
    linkLabel: "Open Shared Document",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nA colleague has shared an urgent approval document with you. Please open and confirm the details below so processing is not delayed.\n\n{{PHISHING_LINK}}\n\nIf you have any issues opening the file, reply directly to this message.`,
    redFlags: [
      "Vague message ('A colleague shared an urgent document') with no specific project or person named.",
      "Always hover over links to inspect the real domain before clicking.",
      "When unsure about a shared file, verify directly with the sender on Teams/Slack or phone.",
    ],
  },
];

export function PhishingManagerClient({
  initialSenders,
  initialCampaigns,
  trainings,
  employees,
  departments,
}: {
  initialSenders: PhishingSenderView[];
  initialCampaigns: PhishingCampaignView[];
  trainings: TrainingSelectOption[];
  employees: EmployeeSelectOption[];
  departments: string[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"reports" | "compose" | "senders">("reports");
  const [senders, setSenders] = useState(initialSenders);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [expandedId, setExpandedId] = useState<string | null>(
    initialCampaigns[0]?.id || null
  );

  // Global feedback banner
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Demo sender form state
  const [senderLabel, setSenderLabel] = useState("");
  const [senderFromName, setSenderFromName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [senderPass, setSenderPass] = useState("");
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState(465);
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [verifyBeforeSave, setVerifyBeforeSave] = useState(true);
  const [savingSender, setSavingSender] = useState(false);
  const [busySenderId, setBusySenderId] = useState<string | null>(null);

  // Campaign composer state
  const [campName, setCampName] = useState(STARTER_TEMPLATES[0].name);
  const [selectedSenderId, setSelectedSenderId] = useState(
    initialSenders[0]?.id || ""
  );
  const [subject, setSubject] = useState(STARTER_TEMPLATES[0].subject);
  const [linkLabel, setLinkLabel] = useState(STARTER_TEMPLATES[0].linkLabel);
  const [bodyText, setBodyText] = useState(STARTER_TEMPLATES[0].bodyText);
  const [audience, setAudience] = useState<
    "ALL_EMPLOYEES" | "DEPARTMENTS" | "SPECIFIC_USERS"
  >("ALL_EMPLOYEES");
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [remedialTrainingId, setRemedialTrainingId] = useState(
    trainings.find((t) => t.status === "PUBLISHED")?.id || ""
  );
  const [remedialDueDays, setRemedialDueDays] = useState(7);
  const [sendRemedialEmail, setSendRemedialEmail] = useState(true);
  const [teachableTitle, setTeachableTitle] = useState(
    "Oops! That was a Simulated Phishing Test"
  );
  const [teachableMessage, setTeachableMessage] = useState(
    "Don't worry — no harm was done and no data was collected. This test was sent by your security team via RTLShield to help everyone recognize real phishing attempts."
  );
  const [redFlagsText, setRedFlagsText] = useState(
    STARTER_TEMPLATES[0].redFlags.join("\n")
  );
  const [launching, setLaunching] = useState(false);
  const [deletingCampId, setDeletingCampId] = useState<string | null>(null);

  // Aggregate KPIs across all campaigns
  const totalDelivered = campaigns.reduce(
    (s, c) => s + c.stats.deliveredCount,
    0
  );
  const totalOpened = campaigns.reduce((s, c) => s + c.stats.openedCount, 0);
  const totalClicked = campaigns.reduce((s, c) => s + c.stats.clickedCount, 0);
  const totalSafe = campaigns.reduce((s, c) => s + c.stats.safeCount, 0);
  const overallOpenRate =
    totalDelivered > 0 ? Math.round((totalOpened / totalDelivered) * 100) : 0;
  const overallClickRate =
    totalDelivered > 0 ? Math.round((totalClicked / totalDelivered) * 100) : 0;
  const overallSafeRate =
    totalDelivered > 0 ? Math.round((totalSafe / totalDelivered) * 100) : 0;

  async function reloadAll() {
    const [sRes, cRes] = await Promise.all([
      fetch("/api/admin/phishing/senders"),
      fetch("/api/admin/phishing/campaigns"),
    ]);
    if (sRes.ok) {
      const d = await sRes.json();
      setSenders(d.senders);
      if (!selectedSenderId && d.senders.length > 0) {
        setSelectedSenderId(d.senders[0].id);
      }
    }
    if (cRes.ok) {
      const d = await cRes.json();
      setCampaigns(d.campaigns);
    }
    router.refresh();
  }

  function applyTemplate(tpl: (typeof STARTER_TEMPLATES)[number]) {
    setCampName(tpl.name);
    setSubject(tpl.subject);
    setLinkLabel(tpl.linkLabel);
    setBodyText(tpl.bodyText);
    setRedFlagsText(tpl.redFlags.join("\n"));
  }

  async function handleAddSender(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSavingSender(true);
    try {
      const res = await fetch("/api/admin/phishing/senders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: senderLabel,
          fromName: senderFromName,
          email: senderEmail,
          appPassword: senderPass,
          smtpHost,
          smtpPort: Number(smtpPort),
          smtpSecure,
          verifyConnection: verifyBeforeSave,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to save demo sender account.",
        });
        return;
      }
      setBanner({
        type: "success",
        text: `Demo sender "${data.sender.label}" (${data.sender.email}) saved and encrypted.`,
      });
      setSenderLabel("");
      setSenderFromName("");
      setSenderEmail("");
      setSenderPass("");
      setSelectedSenderId(data.sender.id);
      await reloadAll();
    } catch {
      setBanner({ type: "error", text: "Network error saving sender account." });
    } finally {
      setSavingSender(false);
    }
  }

  async function handleTestSender(id: string) {
    setBanner(null);
    setBusySenderId(`test-${id}`);
    try {
      const res = await fetch(`/api/admin/phishing/senders/${id}`, {
        method: "POST",
      });
      const data = await res.json();
      setBanner({
        type: res.ok ? "success" : "error",
        text: res.ok
          ? data.message || "SMTP connection verified!"
          : data.error || "SMTP verification failed.",
      });
    } finally {
      setBusySenderId(null);
    }
  }

  async function handleDeleteSender(sender: PhishingSenderView) {
    if (
      !window.confirm(
        `Remove demo sender "${sender.label}" (${sender.email})? Existing campaign reports will not be affected.`
      )
    ) {
      return;
    }
    setBusySenderId(`del-${sender.id}`);
    try {
      const res = await fetch(`/api/admin/phishing/senders/${sender.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await reloadAll();
      }
    } finally {
      setBusySenderId(null);
    }
  }

  async function handleLaunchCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);

    if (!selectedSenderId) {
      setBanner({
        type: "error",
        text: "Please add and select a Demo Sender Account first (see the Demo Sender Accounts tab).",
      });
      return;
    }

    const ok = window.confirm(
      `Launch simulated phishing campaign "${campName}" now?\n\nTest emails with individual tracking links will be dispatched to the selected employees.`
    );
    if (!ok) return;

    setLaunching(true);
    try {
      const redFlags = redFlagsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/phishing/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: campName,
          senderId: selectedSenderId,
          subject,
          bodyText,
          linkLabel,
          teachableTitle,
          teachableMessage,
          redFlags,
          audience,
          departments:
            audience === "DEPARTMENTS" ? selectedDepartments : undefined,
          userIds: audience === "SPECIFIC_USERS" ? selectedUserIds : undefined,
          remedialTrainingId: remedialTrainingId || null,
          remedialDueDays: Number(remedialDueDays),
          sendRemedialEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to launch campaign.",
        });
        return;
      }

      setBanner({
        type: "success",
        text: `Campaign launched! Sent ${data.totalSent} of ${data.totalTargeted} simulated phishing email(s)${
          data.totalFailed > 0 ? ` (${data.totalFailed} failed)` : ""
        }.`,
      });
      await reloadAll();
      setExpandedId(data.campaignId);
      setTab("reports");
    } catch {
      setBanner({ type: "error", text: "Network error launching campaign." });
    } finally {
      setLaunching(false);
    }
  }

  async function handleDeleteCampaign(c: PhishingCampaignView) {
    if (
      !window.confirm(
        `Delete phishing campaign "${c.name}" and all of its open/click tracking records?`
      )
    ) {
      return;
    }
    setDeletingCampId(c.id);
    try {
      const res = await fetch(`/api/admin/phishing/campaigns/${c.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await reloadAll();
      }
    } finally {
      setDeletingCampId(null);
    }
  }

  const publishedTrainings = trainings.filter((t) => t.status === "PUBLISHED");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Simulated Phishing Campaigns
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Send controlled test phishing emails using demo sender accounts,
            monitor opens &amp; link clicks, and auto-assign refresher training
            to employees who click.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/phishing/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => setTab("compose")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            New Phishing Test
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">
              Test Emails Sent
            </span>
            <Mail className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {totalDelivered}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across {campaigns.length} campaign(s)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-emerald-700">
              Safe (Not Opened)
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-emerald-700">
            {overallSafeRate}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {totalSafe} of {totalDelivered} employees safe
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-amber-700">
              Opened (Warning)
            </span>
            <Eye className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-amber-700">
            {overallOpenRate}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {totalOpened} opened email pixel
          </p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-red-700">
              Clicked Link (High Risk)
            </span>
            <MousePointerClick className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-red-600">
            {overallClickRate}%
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {totalClicked} clicked simulated link
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            {banner.text}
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

      {/* Main Tabs Card */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 px-6 pt-3 gap-6">
          <button
            type="button"
            onClick={() => setTab("reports")}
            className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "reports"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Campaign Reports ({campaigns.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("compose")}
            className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "compose"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Draft &amp; Launch Test
          </button>
          <button
            type="button"
            onClick={() => setTab("senders")}
            className={`pb-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              tab === "senders"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Demo Sender Accounts ({senders.length})
          </button>
        </div>

        {/* ==================== TAB 1: REPORTS ==================== */}
        {tab === "reports" && (
          <div className="p-6 space-y-4">
            {campaigns.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center">
                <ShieldAlert className="mx-auto h-10 w-10 text-slate-400" />
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  No phishing simulations sent yet
                </h3>
                <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
                  First add a Demo Sender Account (Gmail + App Password), then
                  draft and send your first simulated phishing test to your
                  employees.
                </p>
                <div className="mt-5 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setTab(senders.length === 0 ? "senders" : "compose")
                    }
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    {senders.length === 0
                      ? "1. Add Demo Sender Account"
                      : "Draft First Phishing Test"}
                  </button>
                </div>
              </div>
            ) : (
              campaigns.map((c) => {
                const isOpen = expandedId === c.id;
                const openedOnlyCount = Math.max(
                  0,
                  c.stats.openedCount - c.stats.clickedCount
                );
                const denom = c.stats.deliveredCount || 1;
                const clickedPct = Math.round(
                  (c.stats.clickedCount / denom) * 100
                );
                const openedOnlyPct = Math.round(
                  (openedOnlyCount / denom) * 100
                );
                const safePct = Math.max(0, 100 - clickedPct - openedOnlyPct);

                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                  >
                    <div className="p-5 bg-white">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900">
                              {c.name}
                            </h3>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                              Sent {formatDateTime(c.sentAt)}
                            </span>
                            {c.remedialTrainingTitle && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                                <BookOpen className="h-3 w-3" />
                                Auto-Assigns: {c.remedialTrainingTitle}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            From: <strong>{c.senderFromName}</strong> &lt;
                            {c.senderEmail}&gt; · Subject:{" "}
                            <span className="text-slate-700">{c.subject}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={`/api/admin/phishing/export?campaignId=${c.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            CSV
                          </a>
                          <button
                            type="button"
                            disabled={deletingCampId === c.id}
                            onClick={() => handleDeleteCampaign(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            {deletingCampId === c.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isOpen ? null : c.id)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                          >
                            {isOpen ? (
                              <>
                                Hide Details <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                View Targets ({c.targets.length}){" "}
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Stacked Risk Progress Bar */}
                      <div className="mt-4">
                        <div className="flex flex-wrap justify-between gap-2 text-xs font-medium mb-1.5">
                          <span className="text-emerald-700">
                            Safe (Not Opened):{" "}
                            <strong>{c.stats.safeCount}</strong> ({safePct}%)
                          </span>
                          <span className="text-amber-700">
                            Opened Only: <strong>{openedOnlyCount}</strong> (
                            {openedOnlyPct}%)
                          </span>
                          <span className="text-red-600">
                            Clicked Link (High Risk):{" "}
                            <strong>{c.stats.clickedCount}</strong> ({clickedPct}
                            %)
                          </span>
                        </div>
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="bg-emerald-500 transition-all"
                            style={{ width: `${safePct}%` }}
                          />
                          <div
                            className="bg-amber-400 transition-all"
                            style={{ width: `${openedOnlyPct}%` }}
                          />
                          <div
                            className="bg-red-500 transition-all"
                            style={{ width: `${clickedPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Expanded Per-Employee Table */}
                    {isOpen && (
                      <div className="border-t border-slate-200 overflow-x-auto bg-white">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                            <tr>
                              <th className="px-5 py-3">Employee</th>
                              <th className="px-5 py-3">Status</th>
                              <th className="px-5 py-3">Email Opened</th>
                              <th className="px-5 py-3">Link Clicked</th>
                              <th className="px-5 py-3">Remedial Training</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {c.targets.map((t) => (
                              <tr key={t.id} className="hover:bg-slate-50/70">
                                <td className="px-5 py-3">
                                  <div className="font-semibold text-slate-900">
                                    {t.employeeName}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {t.employeeEmail} · {t.department}
                                  </div>
                                  {t.deliveryStatus === "FAILED" && (
                                    <div className="text-xs text-red-600 mt-0.5">
                                      Delivery failed: {t.deliveryError}
                                    </div>
                                  )}
                                </td>
                                <td className="px-5 py-3">
                                  {t.deliveryStatus === "FAILED" ? (
                                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                      Send Failed
                                    </span>
                                  ) : t.clickedAt ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                                      <AlertTriangle className="h-3 w-3" />
                                      High Risk — Clicked Link
                                    </span>
                                  ) : t.openedAt ? (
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
                                <td className="px-5 py-3 text-xs text-slate-600">
                                  {t.openedAt ? (
                                    <>
                                      {formatDateTime(t.openedAt)}
                                      <span className="text-slate-400">
                                        {" "}
                                        ({t.openCount}×)
                                      </span>
                                    </>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="px-5 py-3 text-xs text-slate-600">
                                  {t.clickedAt ? (
                                    <span className="font-semibold text-red-700">
                                      {formatDateTime(t.clickedAt)} ({t.clickCount}
                                      ×)
                                    </span>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="px-5 py-3 text-xs">
                                  {t.remedialAssignedAt ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                                      <BookOpen className="h-3 w-3" />
                                      Auto-Assigned
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ==================== TAB 2: COMPOSE & LAUNCH ==================== */}
        {tab === "compose" && (
          <form onSubmit={handleLaunchCampaign} className="p-6 space-y-6">
            {senders.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <span>
                  You haven&apos;t added a <strong>Demo Sender Account</strong>{" "}
                  yet. Add at least one Gmail/SMTP demo account before sending.
                </span>
                <button
                  type="button"
                  onClick={() => setTab("senders")}
                  className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                >
                  Add Demo Sender →
                </button>
              </div>
            )}

            {/* Starter Templates */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Quick Starter Templates
              </div>
              <div className="flex flex-wrap gap-2">
                {STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Campaign Name (Internal) *
                </label>
                <input
                  type="text"
                  required
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Demo Sender Account *
                </label>
                <select
                  required
                  value={selectedSenderId}
                  onChange={(e) => setSelectedSenderId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Select a demo sender account...</option>
                  {senders.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} — {s.fromName} &lt;{s.email}&gt;
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Email Subject Line *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Tracking Link / Button Text *
                </label>
                <input
                  type="text"
                  required
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="e.g., Verify Account Now"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Email Body + Placeholders */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-sm font-semibold text-slate-700">
                  Simulated Email Body *
                </label>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-500">Insert:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setBodyText((prev) => `${prev} {{EMPLOYEE_NAME}}`)
                    }
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    {"{{EMPLOYEE_NAME}}"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBodyText((prev) => `${prev}\n\n{{PHISHING_LINK}}`)
                    }
                    className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    {"{{PHISHING_LINK}}"}
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <p className="mt-1 text-xs text-slate-500">
                Each employee gets a unique open-tracking pixel and unique{" "}
                <code>{"{{PHISHING_LINK}}"}</code> URL automatically.
              </p>
            </div>

            {/* Audience Selection */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <label className="block text-sm font-bold text-slate-900">
                Target Employees (Active Registered Staff Only)
              </label>
              <div className="grid grid-cols-3 gap-2 max-w-md">
                {[
                  { id: "ALL_EMPLOYEES", label: "All Employees" },
                  { id: "DEPARTMENTS", label: "Departments" },
                  { id: "SPECIFIC_USERS", label: "Select Users" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setAudience(
                        opt.id as
                          | "ALL_EMPLOYEES"
                          | "DEPARTMENTS"
                          | "SPECIFIC_USERS"
                      )
                    }
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                      audience === opt.id
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {audience === "DEPARTMENTS" && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {departments.map((dept) => (
                    <label
                      key={dept}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedDepartments.includes(dept)}
                        onChange={(e) =>
                          setSelectedDepartments((prev) =>
                            e.target.checked
                              ? [...prev, dept]
                              : prev.filter((d) => d !== dept)
                          )
                        }
                        className="accent-blue-600"
                      />
                      {dept}
                    </label>
                  ))}
                </div>
              )}

              {audience === "SPECIFIC_USERS" && (
                <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 space-y-1.5">
                  {employees.map((emp) => (
                    <label
                      key={emp.id}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(emp.id)}
                        onChange={(e) =>
                          setSelectedUserIds((prev) =>
                            e.target.checked
                              ? [...prev, emp.id]
                              : prev.filter((id) => id !== emp.id)
                          )
                        }
                        className="accent-blue-600"
                      />
                      <span className="font-semibold text-slate-900">
                        {emp.name}
                      </span>
                      <span className="text-slate-500">
                        ({emp.email} · {emp.department})
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-Assign Remedial Training & Teachable Moment */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Teachable Moment &amp; Auto-Assign Training on Click
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  When an employee clicks the simulated phishing link, they see
                  this educational page and are automatically enrolled in the
                  training module you select below.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Auto-Assign Training Module (When Clicked)
                  </label>
                  <select
                    value={remedialTrainingId}
                    onChange={(e) => setRemedialTrainingId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">
                      None (Show Teachable Moment page only)
                    </option>
                    {publishedTrainings.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Due In (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={remedialDueDays}
                    onChange={(e) => setRemedialDueDays(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {remedialTrainingId && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendRemedialEmail}
                    onChange={(e) => setSendRemedialEmail(e.target.checked)}
                    className="accent-blue-600"
                  />
                  Also send an RTLShield training assignment email when
                  auto-enrolled
                </label>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Teachable Moment Heading
                  </label>
                  <input
                    type="text"
                    value={teachableTitle}
                    onChange={(e) => setTeachableTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Teachable Moment Explanation
                  </label>
                  <input
                    type="text"
                    value={teachableMessage}
                    onChange={(e) => setTeachableMessage(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Red Flags Checklist (one per line)
                </label>
                <textarea
                  rows={3}
                  value={redFlagsText}
                  onChange={(e) => setRedFlagsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={launching || senders.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {launching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending Simulated Emails...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Launch Phishing Simulation
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 3: DEMO SENDERS ==================== */}
        {tab === "senders" && (
          <div className="p-6 space-y-6">
            <form
              onSubmit={handleAddSender}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Add Demo Email Sender Account (Gmail / SMTP)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  App Passwords are encrypted with AES-256-GCM before saving to
                  Firestore and are never displayed again.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Internal Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={senderLabel}
                    onChange={(e) => setSenderLabel(e.target.value)}
                    placeholder="e.g., IT Helpdesk Demo"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Display From Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={senderFromName}
                    onChange={(e) => setSenderFromName(e.target.value)}
                    placeholder="e.g., IT Support"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Demo Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="demo-sender@gmail.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    App Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={senderPass}
                    onChange={(e) => setSenderPass(e.target.value)}
                    placeholder="xxxx xxxx xxxx xxxx"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SMTP Host
                  </label>
                  <input
                    type="text"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SMTP Port
                  </label>
                  <input
                    type="number"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-end gap-4 pb-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smtpSecure}
                      onChange={(e) => setSmtpSecure(e.target.checked)}
                      className="accent-blue-600"
                    />
                    Use SSL/TLS (port 465)
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={verifyBeforeSave}
                      onChange={(e) => setVerifyBeforeSave(e.target.checked)}
                      className="accent-blue-600"
                    />
                    Verify SMTP
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSender}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {savingSender ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying &amp; Saving...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Save Demo Sender
                  </>
                )}
              </button>
            </form>

            {/* Saved Senders List */}
            {senders.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">
                No demo sender accounts added yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Label</th>
                      <th className="px-5 py-3">Display Name &amp; Email</th>
                      <th className="px-5 py-3">SMTP Server</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {senders.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {s.label}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {s.fromName}{" "}
                          <span className="text-xs text-slate-500">
                            &lt;{s.email}&gt;
                          </span>
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-500">
                          {s.smtpHost}:{s.smtpPort}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busySenderId !== null}
                              onClick={() => handleTestSender(s.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                            >
                              {busySenderId === `test-${s.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <PlugZap className="h-3.5 w-3.5 text-blue-600" />
                              )}
                              Test SMTP
                            </button>
                            <button
                              type="button"
                              disabled={busySenderId !== null}
                              onClick={() => handleDeleteSender(s)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                            >
                              {busySenderId === `del-${s.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
