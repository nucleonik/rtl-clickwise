"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileCheck2,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";

interface PolicySignOffClientProps {
  policyId: string;
  policyVersion: string;
  defaultName: string;
  existingAck: {
    signatureName: string;
    acknowledgedAt: string;
  } | null;
}

export function PolicySignOffClient({
  policyId,
  policyVersion,
  defaultName,
  existingAck,
}: PolicySignOffClientProps) {
  const router = useRouter();
  const [ack, setAck] = useState(existingAck);
  const [confirmed, setConfirmed] = useState(false);
  const [signatureName, setSignatureName] = useState(defaultName);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSign(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!confirmed) {
      setError("Please check the acknowledgment box first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/employee/policies/${policyId}/acknowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signatureName, confirmed: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not record your signature.");
        return;
      }
      setAck({
        signatureName: data.acknowledgment.signatureName,
        acknowledgedAt: data.acknowledgment.acknowledgedAt,
      });
      router.refresh();
    } catch {
      setError("Network error while submitting acknowledgment.");
    } finally {
      setSubmitting(false);
    }
  }

  if (ack) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6 space-y-3">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5"
            strokeWidth={1.5}
          />
          <div>
            <h2 className="text-base font-medium text-emerald-950">
              Policy digitally signed (v{policyVersion})
            </h2>
            <p className="mt-1 text-xs text-emerald-800 font-mono tabular-nums">
              Signed as &ldquo;{ack.signatureName}&rdquo; on{" "}
              {formatDateTime(ack.acknowledgedAt)}
            </p>
          </div>
        </div>
        <div>
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-lg bg-[#111827] px-4 text-xs font-medium text-white hover:bg-slate-800"
          >
            Back to my training
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSign}
      className="rounded-xl border border-slate-900/10 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
    >
      <div>
        <h2 className="text-base font-medium text-[#111827]">
          Digital sign-off (v{policyVersion})
        </h2>
        <p className="mt-0.5 text-xs text-[#6b7487]">
          Your name, timestamp, and policy version are recorded for compliance audits
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      <label className="flex items-start gap-2.5 rounded-lg border border-slate-900/10 bg-[#f5f7fa] p-3.5 text-sm text-[#111827] cursor-pointer">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#0369a1]"
        />
        <span>
          I confirm that I have read, understood, and agree to comply with this
          policy (version {policyVersion}).
        </span>
      </label>

      <div>
        <label className="block text-sm font-medium text-[#111827]">
          Type your full name as digital signature *
        </label>
        <input
          type="text"
          required
          value={signatureName}
          onChange={(e) => setSignatureName(e.target.value)}
          placeholder="Your full name"
          className="mt-1.5 h-11 w-full rounded-lg border border-slate-900/15 bg-white px-3.5 text-sm text-[#111827] focus:border-[#0369a1]"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
        ) : (
          <FileCheck2 className="h-4 w-4" strokeWidth={1.5} />
        )}
        <span>{submitting ? "Recording sign-off" : "Sign and acknowledge"}</span>
      </button>
    </form>
  );
}
