"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Send,
  Plus,
  Trash2,
  CheckCircle2,
  Eye,
  MousePointerClick,
  ShieldCheck,
  Download,
  Loader2,
  AlertCircle,
  Sparkles,
  PlugZap,
  BookOpen,
  Award,
  ArrowRight,
  Search,
} from "lucide-react";
import type { CampaignScoreStats } from "@/lib/phishing-score";
import { plainTextToEmailHtml, stripHtmlToPlainText } from "@/lib/email-html";
import { RichTextEmailEditor } from "@/components/admin/RichTextEmailEditor";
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

export interface PhishingCampaignSummary {
  id: string;
  name: string;
  senderLabel: string;
  senderEmail: string;
  senderFromName: string;
  subject: string;
  simulationType?: "LINK" | "CREDENTIAL_CHECK" | "ATTACHMENT";
  attachmentName?: string | null;
  dripDays?: number;
  remedialTrainingId: string | null;
  remedialTrainingTitle: string | null;
  remedialDueDays: number;
  totalTargeted: number;
  totalSent: number;
  totalFailed: number;
  sentAt: string;
  stats: CampaignScoreStats;
}

export interface PhishingReportView {
  id: string;
  employeeName: string;
  employeeEmail: string;
  department: string;
  subject: string;
  senderInfo: string;
  notes: string;
  matchedCampaignName: string | null;
  isSimulatedMatch: boolean;
  bonusPointsAwarded: number;
  createdAt: string;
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

const TEMPLATE_CATEGORIES = [
  "All",
  "IT & Access",
  "HR & Payroll",
  "Finance",
  "Collaboration",
  "Social Engineering",
  "Office & Rewards",
] as const;

type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

const STARTER_TEMPLATES = [
  {
    id: "password-expiry",
    category: "IT & Access",
    label: "IT Password Expiry",
    name: "Q1 IT Password Reset Simulation",
    subject:
      "Action Required: Your Corporate Email Password Expires in 24 Hours",
    linkLabel: "Keep Current Password",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nOur automated IT security check detected that your corporate email password is scheduled to expire within 24 hours. To prevent interruption to your email and VPN access, please confirm your account right away.\n\n{{PHISHING_LINK}}\n\nFailure to verify before 5:00 PM today will result in temporary account suspension.\n\nRegards,\nIT Helpdesk Operations`,
    redFlags: [
      "Artificial urgency threatening account suspension within 24 hours.",
      "Sender email comes from an external/unverified demo address rather than official IT.",
      "Legitimate IT departments never ask you to 'keep your current password' via an email link.",
    ],
  },
  {
    id: "mfa-reverify",
    category: "IT & Access",
    label: "MFA / 2FA Re-Verification",
    name: "MFA Device Re-Verification Simulation",
    subject:
      "Security Notice: Re-Verify Your Multi-Factor Authentication Device Today",
    linkLabel: "Re-Verify MFA Device",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nFollowing our scheduled identity server migration, your registered Multi-Factor Authentication (MFA) device needs to be re-synced to avoid sign-in lockouts tomorrow morning.\n\nPlease confirm your authenticator registration using the portal link below:\n\n{{PHISHING_LINK}}\n\nIf you do not complete re-verification within 12 hours, you will need to contact the helpdesk for manual recovery.\n\nThanks,\nIdentity & Access Management Team`,
    redFlags: [
      "Pressures you with a looming lockout ('within 12 hours') to rush past verification.",
      "Legitimate MFA changes are managed directly through your official company SSO portal, not emailed links.",
      "Inspect the actual sender address and hover over the button URL before clicking.",
    ],
  },
  {
    id: "mailbox-full",
    category: "IT & Access",
    label: "Mailbox Quota Full",
    name: "Mailbox Storage Limit Simulation",
    subject:
      "Warning: Your Corporate Mailbox Has Reached 98% Storage Capacity",
    linkLabel: "Expand Mailbox Storage",
    bodyText: `Hello {{EMPLOYEE_NAME}},\n\nYour corporate email account has reached 98% of its allocated storage quota. Incoming messages will begin bouncing unless you increase your mailbox limit or archive older messages immediately.\n\nClick below to request an instant storage quota upgrade:\n\n{{PHISHING_LINK}}\n\nAutomated Mail Administration Service`,
    redFlags: [
      "Classic 'mailbox full' scare tactic claiming incoming emails will immediately bounce.",
      "Unfamiliar sender address instead of your official internal IT or mail system.",
      "Real storage limits are visible inside your email client settings — never via an external link.",
    ],
  },
  {
    id: "vpn-security-patch",
    category: "IT & Access",
    label: "Mandatory VPN / Security Patch",
    name: "Critical VPN & Endpoint Patch Simulation",
    subject:
      "Mandatory Update: Critical Security Patch Required for Your Work Laptop",
    linkLabel: "Install Security Update Now",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nIT Security has released an emergency VPN and endpoint patch to fix a high-severity vulnerability. All employees working remotely or in the office must apply this update before end of day.\n\nDownload and verify your device patch status here:\n\n{{PHISHING_LINK}}\n\nDevices not updated by 6:00 PM will lose corporate network access.\n\nBest,\nEndpoint Security Team`,
    redFlags: [
      "Threatens loss of network access by 6:00 PM to create panic and bypass critical thinking.",
      "Software and VPN updates are pushed through official device management (MDM/Windows Update), not email links.",
      "Check the sender domain carefully before trusting any IT security alert.",
    ],
  },
  {
    id: "hr-policy",
    category: "HR & Payroll",
    label: "HR Policy / Bonus Update",
    name: "HR Benefit & Policy Review Simulation",
    subject:
      "Updated 2027 Employee Compensation & Leave Policy — Sign-Off Needed",
    linkLabel: "View Confidential HR Document",
    bodyText: `Hello {{EMPLOYEE_NAME}},\n\nHuman Resources has uploaded the revised Employee Compensation & Annual Leave Policy for your department. All staff members are required to review and acknowledge the document before Friday.\n\n{{PHISHING_LINK}}\n\nThank you for your prompt cooperation,\nHR Administration`,
    redFlags: [
      "Emotional or financial bait ('Compensation & Leave Policy') designed to make you click quickly.",
      "Unexpected external link instead of your company's official HR intranet.",
      "Check the actual sender email address — display names are easy to spoof.",
    ],
  },
  {
    id: "payroll-direct-deposit",
    category: "HR & Payroll",
    label: "Payroll / Direct Deposit Alert",
    name: "Payroll Direct Deposit Verification Simulation",
    subject:
      "Urgent: Confirm Your Direct Deposit Details Before This Month's Payroll Cut-Off",
    linkLabel: "Verify Bank & Payroll Details",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nDuring our routine payroll verification ahead of this month's salary run, we flagged a mismatch in your direct deposit profile. To prevent a delay in receiving your upcoming paycheck, please review and confirm your banking details immediately.\n\n{{PHISHING_LINK}}\n\nChanges must be confirmed before 3:00 PM today to avoid being pushed to the next pay cycle.\n\nRegards,\nPayroll Operations`,
    redFlags: [
      "Uses fear of a delayed paycheck ('next pay cycle') to make you act without checking.",
      "Always log in directly to your official HR/Payroll portal by typing its address yourself.",
      "Verify any sudden banking or payroll alerts directly with HR via phone or internal chat.",
    ],
  },
  {
    id: "unpaid-invoice",
    category: "Finance",
    label: "Overdue Vendor Invoice",
    name: "Overdue Vendor Invoice Approval Simulation",
    subject:
      "Overdue Invoice #INV-4082 — Immediate Department Approval Required",
    linkLabel: "Review & Approve Invoice #INV-4082",
    bodyText: `Hello {{EMPLOYEE_NAME}},\n\nAccounts Payable has received a final reminder for vendor invoice #INV-4082 (amount: $3,840.00), which is currently listed under your cost center and past due by 14 days.\n\nPlease review the attached breakdown and confirm approval so late fees are avoided:\n\n{{PHISHING_LINK}}\n\nThank you,\nAccounts Payable Desk`,
    redFlags: [
      "Generic invoice number and unexpected dollar amount meant to trigger curiosity or alarm.",
      "Does not name a specific vendor, purchase order, or known internal finance contact.",
      "Always verify unusual payment or invoice approvals through your official finance system.",
    ],
  },
  {
    id: "expense-reimbursement",
    category: "Finance",
    label: "Expense Report Rejected",
    name: "Expense Reimbursement Action Simulation",
    subject:
      "Action Needed: Your Recent Expense Reimbursement Could Not Be Processed",
    linkLabel: "Fix Expense Submission",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nYour recent travel/office expense reimbursement request was placed on hold because a receipt verification step is missing. Please review the flagged line item and re-submit so finance can release the funds this week.\n\n{{PHISHING_LINK}}\n\nFinance & Expense Processing`,
    redFlags: [
      "Creates curiosity even if you didn't submit an expense report ('Why is there an expense under my name?').",
      "Sender email does not match your official finance or expense platform.",
      "Hover over the link first and check your actual expense tool directly instead of clicking email links.",
    ],
  },
  {
    id: "shared-doc",
    category: "Collaboration",
    label: "Shared Document / File",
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
  {
    id: "meeting-recording",
    category: "Collaboration",
    label: "Meeting Recording & Notes",
    name: "Shared Meeting Recording Simulation",
    subject: "New Meeting Recording & Action Items Shared With You",
    linkLabel: "View Meeting Recording & Transcript",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nYou were mentioned in the action items from today's internal planning sync. The meeting transcript and video recording are now ready for your review.\n\nOpen the summary below to confirm your assigned follow-ups:\n\n{{PHISHING_LINK}}\n\nAutomated Meeting Assistant`,
    redFlags: [
      "Mentions vague 'action items' from an unnamed meeting to exploit curiosity.",
      "Check if you actually attended or were invited to a meeting before clicking any recording link.",
      "Verify the sender email and link destination — attackers frequently spoof meeting recap bots.",
    ],
  },
  {
    id: "missed-voicemail",
    category: "Social Engineering",
    label: "Missed Voicemail Audio",
    name: "Missed Voicemail Notification Simulation",
    subject: "New Voice Message Received (00:42) — Playback Ready",
    linkLabel: "Play Voice Message (00:42)",
    bodyText: `Hello {{EMPLOYEE_NAME}},\n\nYou have 1 new unread corporate voicemail message.\n\nCaller ID: Internal Extension (Unavailable)\nDuration: 00:42\nStatus: High Priority\n\nListen to the audio recording and view the auto-transcription here:\n\n{{PHISHING_LINK}}\n\nUnified Messaging System`,
    redFlags: [
      "Uses a short, mysterious voicemail ('00:42 — High Priority') to spark immediate curiosity.",
      "No real caller name, phone number, or official corporate phone system domain.",
      "Legitimate voicemail alerts come from your organization's verified telephony system.",
    ],
  },
  {
    id: "executive-urgent-favor",
    category: "Social Engineering",
    label: "Urgent Executive / CEO Request",
    name: "Executive Impersonation (BEC) Simulation",
    subject: "Quick Favor Needed Before My Next Meeting — Confidential",
    linkLabel: "View Confidential Request Details",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nI'm stepping into a back-to-back client call and can't take phone calls right now, but I need you to handle an urgent confidential task for me in the next 30 minutes.\n\nI've put the short brief and vendor contact at the link below — please review it quietly and let me know once done.\n\n{{PHISHING_LINK}}\n\nThanks for handling this quickly.`,
    redFlags: [
      "Classic Business Email Compromise (BEC) tactic: authority + urgency + secrecy ('handle quietly').",
      "Discourages phone verification ('can't take phone calls right now') to isolate the target.",
      "Always verify unusual executive requests out-of-band via official Teams/Slack or a known phone number.",
    ],
  },
  {
    id: "office-delivery-survey",
    category: "Office & Rewards",
    label: "Parcel Delivery / Gift Voucher",
    name: "Courier Delivery & Employee Voucher Simulation",
    subject:
      "Action Required: Confirm Your Details to Claim Your Q1 Office Delivery / Appreciation Voucher",
    linkLabel: "Confirm Details & Claim Now",
    bodyText: `Hi {{EMPLOYEE_NAME}},\n\nOur office logistics team attempted to dispatch your Q1 employee appreciation package and digital voucher, but your delivery confirmation is still pending.\n\nPlease verify your details below within 24 hours so your package isn't returned:\n\n{{PHISHING_LINK}}\n\nOffice Services & Culture Team`,
    redFlags: [
      "'Free gift/voucher' combined with a 24-hour deadline is a classic reward-based phishing lure.",
      "Sender email is an external/unverified account rather than an official internal announcement.",
      "Real company perks or deliveries are announced on official internal channels — verify before clicking.",
    ],
  },
];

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

export function PhishingManagerClient({
  initialSenders,
  initialCampaigns,
  initialOverallStats,
  initialReports = [],
  trainings,
  employees,
  departments,
}: {
  initialSenders: PhishingSenderView[];
  initialCampaigns: PhishingCampaignSummary[];
  initialOverallStats: CampaignScoreStats;
  initialReports?: PhishingReportView[];
  trainings: TrainingSelectOption[];
  employees: EmployeeSelectOption[];
  departments: string[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "campaigns" | "compose" | "reports" | "senders"
  >("campaigns");
  const [senders, setSenders] = useState(initialSenders);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [reports, setReports] = useState<PhishingReportView[]>(initialReports);
  const [campaignSearch, setCampaignSearch] = useState("");
  const [runningDrip, setRunningDrip] = useState(false);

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
  const [activeTemplateId, setActiveTemplateId] = useState<string>(
    STARTER_TEMPLATES[0].id
  );
  const [templateCategory, setTemplateCategory] =
    useState<TemplateCategory>("All");
  const [campName, setCampName] = useState(STARTER_TEMPLATES[0].name);
  const [selectedSenderId, setSelectedSenderId] = useState(
    initialSenders[0]?.id || ""
  );
  const [subject, setSubject] = useState(STARTER_TEMPLATES[0].subject);
  const [linkLabel, setLinkLabel] = useState(STARTER_TEMPLATES[0].linkLabel);
  const [simulationType, setSimulationType] = useState<
    "LINK" | "CREDENTIAL_CHECK" | "ATTACHMENT"
  >("LINK");
  const [attachmentName, setAttachmentName] = useState(
    "Q1_Confidential_Review.pdf"
  );
  const [dripDays, setDripDays] = useState<number>(0);
  const [bodyText, setBodyText] = useState(() =>
    plainTextToEmailHtml(STARTER_TEMPLATES[0].bodyText)
  );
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
    "Don't worry — no harm was done and no data was collected. This test was sent by your security team via RTL Shield to help everyone recognize real phishing attempts."
  );
  const [redFlagsText, setRedFlagsText] = useState(
    STARTER_TEMPLATES[0].redFlags.join("\n")
  );
  const [launching, setLaunching] = useState(false);
  const [deletingCampId, setDeletingCampId] = useState<string | null>(null);

  // Recompute Overall Phishing Score dynamically from current campaigns list
  const overall = useMemo(() => {
    if (campaigns === initialCampaigns) return initialOverallStats;
    const delivered = campaigns.reduce((s, c) => s + c.stats.deliveredCount, 0);
    const safe = campaigns.reduce((s, c) => s + c.stats.safeCount, 0);
    const openedOnly = campaigns.reduce(
      (s, c) => s + c.stats.openedOnlyCount,
      0
    );
    const clicked = campaigns.reduce((s, c) => s + c.stats.clickedCount, 0);
    const openedTotal = openedOnly + clicked;
    const denom = delivered || 1;
    const weightedScore =
      delivered > 0
        ? Math.round((safe * 100 + openedOnly * 60) / delivered)
        : 100;
    return {
      deliveredCount: delivered,
      safeCount: safe,
      openedOnlyCount: openedOnly,
      openedTotalCount: openedTotal,
      clickedCount: clicked,
      safeRate: delivered > 0 ? Math.round((safe / denom) * 100) : 0,
      openRate: delivered > 0 ? Math.round((openedTotal / denom) * 100) : 0,
      clickRate: delivered > 0 ? Math.round((clicked / denom) * 100) : 0,
      campaignScore: weightedScore,
    };
  }, [campaigns, initialCampaigns, initialOverallStats]);

  const filteredCampaigns = useMemo(() => {
    const q = campaignSearch.trim().toLowerCase();
    if (!q) return campaigns;
    return campaigns.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.senderEmail.toLowerCase().includes(q)
    );
  }, [campaigns, campaignSearch]);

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
      if (Array.isArray(d.reports)) setReports(d.reports);
    }
    router.refresh();
  }

  async function handleRunDripNow() {
    setRunningDrip(true);
    setBanner(null);
    try {
      const res = await fetch("/api/cron/automation?task=drip", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to process scheduled drip queue.",
        });
        return;
      }
      const d = data.drip;
      setBanner({
        type: "success",
        text: `Drip queue checked (${d.checked} scheduled): ${d.sent} due email(s) sent, ${d.remainingScheduled} waiting for future send windows.`,
      });
      await reloadAll();
    } finally {
      setRunningDrip(false);
    }
  }

  const visibleTemplates = useMemo(() => {
    if (templateCategory === "All") return STARTER_TEMPLATES;
    return STARTER_TEMPLATES.filter((t) => t.category === templateCategory);
  }, [templateCategory]);

  function applyTemplate(tpl: (typeof STARTER_TEMPLATES)[number]) {
    setActiveTemplateId(tpl.id);
    setCampName(tpl.name);
    setSubject(tpl.subject);
    setLinkLabel(tpl.linkLabel);
    setBodyText(plainTextToEmailHtml(tpl.bodyText));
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
          simulationType,
          attachmentName:
            simulationType === "ATTACHMENT" ? attachmentName : null,
          dripDays: Number(dripDays),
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

      // Open the dedicated Campaign Report page immediately
      router.push(`/admin/phishing/${data.campaignId}`);
      router.refresh();
    } catch {
      setBanner({ type: "error", text: "Network error launching campaign." });
    } finally {
      setLaunching(false);
    }
  }

  async function handleDeleteCampaign(c: PhishingCampaignSummary) {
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
            Simulated phishing campaigns
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Compare organization and campaign scores, or open any campaign to inspect employee results
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
          <a
            href="/api/admin/phishing/export"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <Download className="h-4 w-4 text-[#4b5565]" strokeWidth={1.5} />
            <span>Export CSV</span>
          </a>
          <button
            type="button"
            onClick={() => setTab("compose")}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] cursor-pointer"
          >
            <Send className="h-4 w-4" strokeWidth={1.5} />
            <span>New test</span>
          </button>
        </div>
      </div>

      {/* Overall Score + Summary KPI Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-5">
        <div className="col-span-3 lg:col-span-2 rounded-xl border border-slate-900/10 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6b7487]">
              Overall phishing score
            </span>
            {overall.deliveredCount > 0 && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  overall.campaignScore >= 80
                    ? "text-emerald-700"
                    : overall.campaignScore >= 50
                    ? "text-amber-700"
                    : "text-red-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${scoreBarStyle(
                    overall.campaignScore
                  )}`}
                />
                {overall.campaignScore >= 80
                  ? "Strong resilience"
                  : overall.campaignScore >= 50
                  ? "Needs improvement"
                  : "High vulnerability"}
              </span>
            )}
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-medium tabular-nums text-[#111827] leading-none">
              {overall.deliveredCount > 0 ? overall.campaignScore : "—"}
            </span>
            {overall.deliveredCount > 0 && (
              <span className="font-mono text-sm tabular-nums text-[#6b7487]">
                / 100
              </span>
            )}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
            <div
              className={`h-full rounded-full ${scoreBarStyle(
                overall.deliveredCount > 0 ? overall.campaignScore : 0
              )}`}
              style={{
                width: `${
                  overall.deliveredCount > 0
                    ? Math.max(4, overall.campaignScore)
                    : 0
                }%`,
              }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#6b7487] tabular-nums">
            {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"} ·{" "}
            {overall.deliveredCount} delivered
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7487]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            <span>Safe</span>
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-emerald-700 leading-none">
            {overall.safeRate}%
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {overall.safeCount} of {overall.deliveredCount} · 100 pts
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7487]">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            <span>Opened only</span>
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-amber-700 leading-none">
            {overall.deliveredCount > 0
              ? Math.round(
                  (overall.openedOnlyCount / overall.deliveredCount) * 100
                )
              : 0}
            %
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {overall.openedOnlyCount} of {overall.deliveredCount} · 60 pts
          </p>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7487]">
            <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
            <span>Clicked</span>
          </div>
          <div className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium tabular-nums text-red-700 leading-none">
            {overall.clickRate}%
          </div>
          <p className="mt-2 text-xs text-[#6b7487] tabular-nums">
            {overall.clickedCount} of {overall.deliveredCount} · 0 pts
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

      {/* Main Tabs Container */}
      <div className="rounded-xl border border-slate-900/8 bg-white shadow-2xs overflow-hidden">
        <div className="flex border-b border-slate-900/8 px-4 sm:px-6 pt-3 gap-6 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setTab("campaigns")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "campaigns"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Campaigns{" "}
            <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
              {campaigns.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("compose")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "compose"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Draft and launch
          </button>
          <button
            type="button"
            onClick={() => setTab("reports")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "reports"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Reported emails{" "}
            <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
              {reports.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("senders")}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === "senders"
                ? "border-[#0369a1] text-[#111827]"
                : "border-transparent text-[#6b7487] hover:text-[#111827]"
            }`}
          >
            Demo senders{" "}
            <span className="ml-1 font-mono text-xs text-[#6b7487] tabular-nums">
              {senders.length}
            </span>
          </button>
        </div>

        {/* ==================== TAB 1: CLEAN CAMPAIGNS DIRECTORY ==================== */}
        {tab === "campaigns" && (
          <div className="p-4 sm:p-6 space-y-4">
            {campaigns.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    type="text"
                    value={campaignSearch}
                    onChange={(e) => setCampaignSearch(e.target.value)}
                    placeholder="Search campaigns"
                    className="h-10 w-full rounded-lg border border-slate-900/15 bg-white pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#6b7487]/80 focus:border-[#0369a1]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {campaigns.some((c) => c.stats.scheduledCount > 0) && (
                    <button
                      type="button"
                      disabled={runningDrip}
                      onClick={handleRunDripNow}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0369a1]/30 bg-[#0369a1]/[0.06] px-3 text-xs font-medium text-[#0369a1] hover:bg-[#0369a1]/12 disabled:opacity-60 cursor-pointer"
                    >
                      {runningDrip && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                      )}
                      <span>
                        {runningDrip ? "Dispatching" : "Dispatch due drips now"}
                      </span>
                    </button>
                  )}
                  <span className="text-xs text-[#6b7487]">
                    Open any campaign to inspect employee scores
                  </span>
                </div>
              </div>
            )}

            {campaigns.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-8 sm:p-10 text-center">
                <ShieldAlert className="mx-auto h-8 w-8 text-[#6b7487]" strokeWidth={1.5} />
                <h3 className="mt-3 text-base font-medium text-[#111827]">
                  No phishing simulations sent yet
                </h3>
                <p className="mt-1 text-sm text-[#6b7487] max-w-md mx-auto">
                  Add a demo sender account first, then draft and launch your first simulation.
                </p>
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      setTab(senders.length === 0 ? "senders" : "compose")
                    }
                    className="h-10 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] cursor-pointer"
                  >
                    {senders.length === 0
                      ? "Add demo sender"
                      : "Draft first campaign"}
                  </button>
                </div>
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <p className="text-center py-8 text-sm text-[#6b7487]">
                No campaigns match &ldquo;{campaignSearch}&rdquo;.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredCampaigns.map((c) => {
                  const denom = c.stats.deliveredCount || 1;
                  const clickedPct = Math.round(
                    (c.stats.clickedCount / denom) * 100
                  );
                  const openedOnlyPct = Math.round(
                    (c.stats.openedOnlyCount / denom) * 100
                  );
                  const safePct = Math.max(0, 100 - clickedPct - openedOnlyPct);

                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 hover:border-slate-900/18"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Left: Campaign Info */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <Link
                              href={`/admin/phishing/${c.id}`}
                              className="text-base font-medium text-[#111827] hover:text-[#0369a1]"
                            >
                              {c.name}
                            </Link>
                            <span
                              className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${
                                c.stats.campaignScore >= 80
                                  ? "text-emerald-700"
                                  : c.stats.campaignScore >= 50
                                  ? "text-amber-700"
                                  : "text-red-700"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${scoreBarStyle(
                                  c.stats.campaignScore
                                )}`}
                              />
                              {c.stats.campaignScore} / 100
                            </span>
                            <span className="font-mono text-xs text-[#6b7487] tabular-nums">
                              {formatDateTime(c.sentAt)}
                            </span>
                          </div>

                          <p className="text-xs text-[#6b7487] truncate">
                            From <span className="text-[#4b5565] font-medium">{c.senderFromName}</span>{" "}
                            &lt;{c.senderEmail}&gt; · {c.subject}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs font-mono tabular-nums">
                            <span className="text-[#4b5565]">
                              {c.stats.deliveredCount} sent
                            </span>
                            {c.stats.scheduledCount > 0 && (
                              <span className="rounded bg-[#0369a1]/10 px-1.5 py-0.5 text-[#0369a1]">
                                {c.stats.scheduledCount} drip queued
                              </span>
                            )}
                            <span className="text-emerald-700">
                              {c.stats.safeCount} safe
                            </span>
                            {c.stats.reportedCount > 0 && (
                              <span className="text-[#0369a1] font-medium">
                                {c.stats.reportedCount} reported
                              </span>
                            )}
                            <span className="text-amber-700">
                              {c.stats.openedOnlyCount} opened
                            </span>
                            <span className="text-red-700">
                              {c.stats.clickedCount} clicked
                            </span>
                            {c.simulationType && c.simulationType !== "LINK" && (
                              <span className="rounded bg-[#eceff4] px-2 py-0.5 font-sans text-[#4b5565]">
                                {c.simulationType === "CREDENTIAL_CHECK"
                                  ? "Safe login check"
                                  : "Simulated attachment"}
                              </span>
                            )}
                            {c.remedialTrainingTitle && (
                              <span className="inline-flex items-center gap-1 rounded bg-[#eceff4] px-2 py-0.5 font-sans font-medium text-[#4b5565]">
                                <BookOpen className="h-3 w-3 text-[#0369a1]" strokeWidth={1.5} />
                                {c.remedialTrainingTitle}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Right: Clean mobile-ready action bar */}
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0 border-t border-slate-900/6 pt-3 lg:border-t-0 lg:pt-0">
                          <Link
                            href={`/admin/phishing/${c.id}`}
                            className="col-span-2 sm:col-span-1 sm:order-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                          >
                            <span>Open report</span>
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Link>
                          <a
                            href={`/api/admin/phishing/export?campaignId=${c.id}`}
                            className="sm:order-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
                          >
                            <Download className="h-3.5 w-3.5 text-[#4b5565]" strokeWidth={1.5} />
                            <span>CSV</span>
                          </a>
                          <button
                            type="button"
                            disabled={deletingCampId === c.id}
                            onClick={() => handleDeleteCampaign(c)}
                            className="sm:order-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                          >
                            {deletingCampId === c.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {/* Compact Stacked Progress Bar */}
                      <div className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
                        <div
                          className="bg-emerald-600"
                          style={{ width: `${safePct}%` }}
                          title={`Safe: ${c.stats.safeCount} (${safePct}%)`}
                        />
                        <div
                          className="bg-amber-500"
                          style={{ width: `${openedOnlyPct}%` }}
                          title={`Opened only: ${c.stats.openedOnlyCount} (${openedOnlyPct}%)`}
                        />
                        <div
                          className="bg-red-600"
                          style={{ width: `${clickedPct}%` }}
                          title={`Clicked link: ${c.stats.clickedCount} (${clickedPct}%)`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: COMPOSE & LAUNCH ==================== */}
        {tab === "compose" && (
          <form onSubmit={handleLaunchCampaign} className="p-4 sm:p-6 space-y-6">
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
            <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs font-medium text-[#4b5565]">
                  Starter templates{" "}
                  <span className="font-mono text-[#6b7487] tabular-nums">
                    ({STARTER_TEMPLATES.length})
                  </span>
                </div>

                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {TEMPLATE_CATEGORIES.map((cat) => {
                    const isActive = templateCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTemplateCategory(cat)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                          isActive
                            ? "bg-[#111827] text-white"
                            : "bg-white text-[#4b5565] border border-slate-900/10 hover:text-[#111827]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTemplates.map((tpl) => {
                  const selected = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className={`text-left rounded-lg border px-3 py-2.5 cursor-pointer ${
                        selected
                          ? "border-[#0369a1] bg-[#0369a1]/[0.06]"
                          : "border-slate-900/10 bg-white hover:border-slate-900/20"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-medium ${
                            selected ? "text-[#0369a1]" : "text-[#111827]"
                          }`}
                        >
                          {tpl.label}
                        </span>
                        <span className="rounded bg-[#eceff4] px-1.5 py-0.5 text-[11px] text-[#6b7487] whitespace-nowrap">
                          {tpl.category}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-[#6b7487]">
                        {tpl.subject}
                      </p>
                    </button>
                  );
                })}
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
                <label className="block text-sm font-medium text-[#111827]">
                  Tracking Link / Button Text *
                </label>
                <input
                  type="text"
                  required
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="e.g., Verify Account Now"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-900/15 px-3 text-sm focus:border-[#0369a1]"
                />
              </div>
            </div>

            {/* Simulation Type & Drip Schedule Controls */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#4b5565]">
                  Simulation type
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "LINK", label: "Standard link" },
                    { id: "CREDENTIAL_CHECK", label: "Safe login check" },
                    { id: "ATTACHMENT", label: "Attachment card" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSimulationType(
                          opt.id as "LINK" | "CREDENTIAL_CHECK" | "ATTACHMENT"
                        )
                      }
                      className={`h-9 rounded-lg border px-2 text-xs font-medium cursor-pointer ${
                        simulationType === opt.id
                          ? "border-[#0369a1] bg-[#0369a1]/[0.08] text-[#0369a1]"
                          : "border-slate-900/10 bg-white text-[#4b5565] hover:text-[#111827]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {simulationType === "CREDENTIAL_CHECK" && (
                  <p className="text-xs text-[#6b7487]">
                    Displays a safe corporate sign-in awareness check before the teachable moment. No typed passwords are ever transmitted or stored.
                  </p>
                )}
                {simulationType === "ATTACHMENT" && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={attachmentName}
                      onChange={(e) => setAttachmentName(e.target.value)}
                      placeholder="Q1_Confidential_Review.pdf"
                      className="h-9 w-full rounded-lg border border-slate-900/15 bg-white px-3 font-mono text-xs text-[#111827]"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#4b5565]">
                  Delivery schedule (drip spread)
                </label>
                <select
                  value={dripDays}
                  onChange={(e) => setDripDays(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-xs font-medium text-[#111827] focus:border-[#0369a1]"
                >
                  <option value={0}>Send immediately to all targets</option>
                  <option value={1}>Drip randomly over 1 day (24 hours)</option>
                  <option value={3}>Drip randomly over 3 days</option>
                  <option value={5}>Drip randomly over 5 days</option>
                  <option value={7}>Drip randomly over 7 days</option>
                </select>
                <p className="text-xs text-[#6b7487]">
                  Spreading sends prevents coworkers from warning each other. Queued emails dispatch automatically every hour.
                </p>
              </div>
            </div>

            {/* Rich Text Email Body Editor */}
            <RichTextEmailEditor
              value={bodyText}
              onChange={setBodyText}
              linkLabel={linkLabel}
              subject={subject}
            />
            {stripHtmlToPlainText(bodyText).length < 10 && (
              <p className="text-xs text-amber-700">
                Write at least 10 characters in the email body before sending.
              </p>
            )}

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
                  Also send an RTL Shield training assignment email when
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

        {/* ==================== TAB 3: EMPLOYEE REPORTED EMAILS ==================== */}
        {tab === "reports" && (
          <div className="p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-medium text-[#111827]">
                Employee phishing reports
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487]">
                Suspicious emails submitted via the Employee Portal Report Phishing button. Matches against active simulations award +20 bonus resilience points.
              </p>
            </div>

            {reports.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-8 text-center text-sm text-[#6b7487]">
                No phishing reports submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-900/8 rounded-xl border border-slate-900/8 overflow-hidden">
                {reports.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#111827]">
                          {r.subject}
                        </span>
                        {r.isSimulatedMatch ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800">
                            Sim catch
                            {r.bonusPointsAwarded > 0 &&
                              ` (+${r.bonusPointsAwarded} pts)`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            External / real alert
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#6b7487]">
                        Reported by <span className="text-[#111827] font-medium">{r.employeeName}</span> ({r.department})
                        {r.senderInfo ? ` · Sender: ${r.senderInfo}` : ""}
                        {r.matchedCampaignName
                          ? ` · Campaign: ${r.matchedCampaignName}`
                          : ""}
                      </div>
                      {r.notes && (
                        <p className="text-xs text-[#4b5565]">{r.notes}</p>
                      )}
                    </div>
                    <div className="shrink-0 font-mono text-xs text-[#6b7487] tabular-nums">
                      {formatDateTime(r.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
