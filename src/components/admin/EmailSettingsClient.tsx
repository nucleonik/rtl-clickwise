"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Send,
  RotateCcw,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";

export interface SavedEmailSettingsView {
  fromName: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  hasPassword: boolean;
  updatedAt: string;
  updatedByEmail: string;
}

export interface EnvEmailFallbackView {
  provider: string;
  fromName: string;
  email: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  hasPassword: boolean;
}

const SMTP_PRESETS = [
  {
    id: "gmail",
    label: "Gmail / Google Workspace",
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
  },
  {
    id: "outlook",
    label: "Microsoft 365 / Outlook",
    host: "smtp.office365.com",
    port: 587,
    secure: false,
  },
  {
    id: "custom",
    label: "Custom SMTP",
    host: "",
    port: 587,
    secure: false,
  },
];

export function EmailSettingsClient({
  initialSaved,
  envFallback,
  adminEmail,
}: {
  initialSaved: SavedEmailSettingsView | null;
  envFallback: EnvEmailFallbackView;
  adminEmail: string;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<SavedEmailSettingsView | null>(
    initialSaved
  );

  const [fromName, setFromName] = useState(
    initialSaved?.fromName || envFallback.fromName || "RTL Shield"
  );
  const [email, setEmail] = useState(
    initialSaved?.email || envFallback.email || ""
  );
  const [appPassword, setAppPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [smtpHost, setSmtpHost] = useState(
    initialSaved?.smtpHost || envFallback.smtpHost || "smtp.gmail.com"
  );
  const [smtpPort, setSmtpPort] = useState(
    initialSaved?.smtpPort || envFallback.smtpPort || 465
  );
  const [smtpSecure, setSmtpSecure] = useState(
    initialSaved ? initialSaved.smtpSecure : envFallback.smtpSecure
  );
  const [verifyBeforeSave, setVerifyBeforeSave] = useState(true);

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Test email state
  const [testRecipient, setTestRecipient] = useState(adminEmail);
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function applyPreset(preset: (typeof SMTP_PRESETS)[number]) {
    if (preset.host) setSmtpHost(preset.host);
    setSmtpPort(preset.port);
    setSmtpSecure(preset.secure);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromName,
          email,
          appPassword,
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
          text: data.error || "Failed to save email settings.",
        });
        return;
      }

      setSaved(data.settings);
      setAppPassword("");
      setBanner({
        type: "success",
        text: `System email saved (${data.settings.fromName} <${data.settings.email}>). All invites, notifications, reminders, and password resets now use this account.`,
      });
      router.refresh();
    } catch {
      setBanner({
        type: "error",
        text: "Network error while saving email settings.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    const ok = window.confirm(
      "Remove custom portal email settings and fall back to server environment variables?"
    );
    if (!ok) return;

    setBanner(null);
    setResetting(true);
    try {
      const res = await fetch("/api/admin/settings/email", {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        setBanner({
          type: "error",
          text: data.error || "Could not reset email settings.",
        });
        return;
      }

      setSaved(null);
      setFromName(envFallback.fromName || "RTL Shield");
      setEmail(envFallback.email || "");
      setAppPassword("");
      setSmtpHost(envFallback.smtpHost || "smtp.gmail.com");
      setSmtpPort(envFallback.smtpPort || 465);
      setSmtpSecure(envFallback.smtpSecure);
      setBanner({
        type: "success",
        text: "Custom portal email settings cleared. Now using server environment defaults.",
      });
      router.refresh();
    } finally {
      setResetting(false);
    }
  }

  async function handleSendTest(e: React.FormEvent) {
    e.preventDefault();
    setTestResult(null);
    setSendingTest(true);
    try {
      const res = await fetch("/api/admin/settings/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testRecipient }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTestResult({
          type: "error",
          text: data.error || "Failed to send test email.",
        });
        return;
      }
      setTestResult({
        type: "success",
        text: data.message || `Test email sent to ${testRecipient}.`,
      });
    } catch {
      setTestResult({
        type: "error",
        text: "Network error while sending test email.",
      });
    } finally {
      setSendingTest(false);
    }
  }

  const activeSourceLabel = saved
    ? "Portal settings (Firestore encrypted)"
    : envFallback.provider === "smtp"
    ? "Server environment (.env SMTP)"
    : envFallback.provider === "resend"
    ? "Server environment (Resend)"
    : "Console dev mode (not sending live emails)";

  const activeSenderDisplay = saved
    ? `${saved.fromName} <${saved.email}>`
    : envFallback.email
    ? `${envFallback.fromName} <${envFallback.email}>`
    : "Not configured";

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
          Portal settings
        </h1>
        <p className="mt-1 text-sm text-[#4b5565]">
          Configure the system sender email and app password used for employee invites, training alerts, reminders, and password resets
        </p>
      </div>

      {/* Active Delivery Status Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Active email source
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm font-medium text-[#111827]">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                saved || envFallback.provider !== "console"
                  ? "bg-emerald-600"
                  : "bg-amber-500"
              }`}
            />
            <span className="truncate">{activeSourceLabel}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Active sender address
          </div>
          <div className="mt-2 truncate font-mono text-xs font-medium text-[#111827]">
            {activeSenderDisplay}
          </div>
        </div>

        <div className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs font-medium text-[#6b7487]">
            Credential security
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[#4b5565]">
            <ShieldCheck className="h-4 w-4 text-[#0369a1] shrink-0" strokeWidth={1.5} />
            <span>
              {saved
                ? `AES-256-GCM encrypted · updated ${formatDateTime(saved.updatedAt)}`
                : "Encrypted with AES-256-GCM on save"}
            </span>
          </div>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main SMTP Configuration Form */}
        <section className="lg:col-span-2 rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-900/8 pb-4">
            <div>
              <h2 className="text-base font-medium text-[#111827]">
                System outbound email (SMTP)
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487]">
                Overrides the default server sender immediately — no redeployment needed
              </p>
            </div>

            {saved && (
              <button
                type="button"
                disabled={resetting}
                onClick={handleReset}
                className="inline-flex h-8 self-start sm:self-auto items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#4b5565] hover:bg-[#eceff4] hover:text-[#111827] disabled:opacity-60 cursor-pointer"
              >
                {resetting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>Reset to server default</span>
              </button>
            )}
          </div>

          {/* Quick Provider Presets */}
          <div>
            <div className="text-xs font-medium text-[#6b7487] mb-2">
              Quick SMTP presets
            </div>
            <div className="flex flex-wrap gap-2">
              {SMTP_PRESETS.map((preset) => {
                const active =
                  preset.host &&
                  smtpHost.toLowerCase() === preset.host.toLowerCase() &&
                  Number(smtpPort) === preset.port;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                      active
                        ? "border-[#0369a1] bg-[#0369a1]/[0.06] text-[#0369a1]"
                        : "border-slate-900/12 bg-white text-[#4b5565] hover:bg-[#f5f7fa] hover:text-[#111827]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Sender display name *
                </label>
                <input
                  type="text"
                  required
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                  placeholder="RTL Shield"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111827]">
                  Sender email address *
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="security@company.com"
                    className="h-10 w-full rounded-lg border border-slate-900/15 bg-white pl-9 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827]">
                App password {saved ? "(leave blank to keep current)" : "*"}
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                <input
                  type={showPassword ? "text" : "password"}
                  required={!saved}
                  value={appPassword}
                  onChange={(e) => setAppPassword(e.target.value)}
                  placeholder={
                    saved
                      ? "•••••••••••••••• (saved & encrypted)"
                      : "16-character Gmail App Password"
                  }
                  className="h-10 w-full rounded-lg border border-slate-900/15 bg-white pl-9 pr-10 font-mono text-sm text-[#111827] focus:border-[#0369a1]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6b7487] hover:bg-[#eceff4] hover:text-[#111827] cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.5} />
                  )}
                </button>
              </div>
              <p className="mt-1 text-xs text-[#6b7487]">
                Spaces in Gmail App Passwords are stripped automatically. Stored encrypted in Firestore.
              </p>
            </div>

            {/* SMTP Server Details */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-1">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4b5565]">
                  SMTP host *
                </label>
                <input
                  type="text"
                  required
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.gmail.com"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 font-mono text-xs text-[#111827] focus:border-[#0369a1]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4b5565]">
                  Port *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 font-mono text-xs text-[#111827] focus:border-[#0369a1]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#4b5565] cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  onChange={(e) => setSmtpSecure(e.target.checked)}
                  className="h-4 w-4 accent-[#0369a1]"
                />
                <span>Use SSL/TLS (port 465)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-[#4b5565] cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifyBeforeSave}
                  onChange={(e) => setVerifyBeforeSave(e.target.checked)}
                  className="h-4 w-4 accent-[#0369a1]"
                />
                <span>Verify SMTP connection before saving</span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
                <span>{saving ? "Verifying and saving" : "Save email settings"}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right Column: Send Test Email + Quick Guide */}
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-medium text-[#111827]">
                Send a test email
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487]">
                Verify that your active sender can deliver to an inbox
              </p>
            </div>

            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                  testResult.type === "error"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-900"
                }`}
              >
                {testResult.type === "error" ? (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" strokeWidth={1.5} />
                )}
                <span>{testResult.text}</span>
              </div>
            )}

            <form onSubmit={handleSendTest} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#4b5565]">
                  Recipient email
                </label>
                <input
                  type="email"
                  required
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder="you@company.com"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
                />
              </div>

              <button
                type="submit"
                disabled={sendingTest}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-4 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                {sendingTest ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.5} />
                )}
                <span>{sendingTest ? "Sending test" : "Send test email"}</span>
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs space-y-3">
            <h2 className="text-sm font-medium text-[#111827]">
              Gmail App Password setup
            </h2>
            <ol className="list-decimal pl-4 space-y-2 text-xs text-[#4b5565] leading-relaxed">
              <li>
                Open your Google Account under <strong className="font-medium text-[#111827]">Security</strong> and ensure{" "}
                <strong className="font-medium text-[#111827]">2-Step Verification</strong> is enabled.
              </li>
              <li>
                Search for <strong className="font-medium text-[#111827]">App passwords</strong>, create a new one labeled <span className="font-mono">RTL Shield</span>, and copy the 16-character code.
              </li>
              <li>
                Select the <strong className="font-medium text-[#111827]">Gmail / Google Workspace</strong> preset, enter your email and App Password, and save.
              </li>
            </ol>
            <p className="border-t border-slate-900/8 pt-3 text-xs text-[#6b7487]">
              Note: Simulated phishing demo sender accounts are managed separately under{" "}
              <strong className="font-medium text-[#4b5565]">Phishing sims → Demo senders</strong>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
