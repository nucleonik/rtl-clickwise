"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Flag,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Award,
} from "lucide-react";

export function ReportPhishingButton({
  totalBonusPoints,
}: {
  totalBonusPoints: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [senderInfo, setSenderInfo] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    isSimulatedMatch: boolean;
    bonusPointsAwarded: number;
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/employee/report-phishing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, senderInfo, notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit report.");
        return;
      }
      setResult({
        isSimulatedMatch: data.isSimulatedMatch,
        bonusPointsAwarded: data.bonusPointsAwarded,
        message: data.message,
      });
      setSubject("");
      setSenderInfo("");
      setNotes("");
      router.refresh();
    } catch {
      setError("Network error while submitting report.");
    } finally {
      setSubmitting(false);
    }
  }

  function closeModal() {
    setOpen(false);
    setResult(null);
    setError(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-900/12 bg-white px-4 text-sm font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
      >
        <Flag className="h-4 w-4 text-[#0369a1]" strokeWidth={1.5} />
        <span>Report phishing</span>
        {totalBonusPoints > 0 && (
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 tabular-nums">
            +{totalBonusPoints} pts
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/50 p-0 sm:p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[90dvh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-2xl border border-slate-900/10 bg-white shadow-lg overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-900/8 px-5 sm:px-6 py-4">
              <div>
                <h2 className="text-base font-medium text-[#111827]">
                  Report suspicious email
                </h2>
                <p className="text-xs text-[#6b7487]">
                  Spotting a simulated test awards +20 bonus resilience points
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6b7487] hover:bg-[#eceff4] cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {result ? (
                <div className="text-center py-4 space-y-3">
                  {result.isSimulatedMatch ? (
                    <Award
                      className="mx-auto h-10 w-10 text-emerald-700"
                      strokeWidth={1.5}
                    />
                  ) : (
                    <CheckCircle2
                      className="mx-auto h-10 w-10 text-[#0369a1]"
                      strokeWidth={1.5}
                    />
                  )}
                  <h3 className="text-base font-medium text-[#111827]">
                    {result.isSimulatedMatch
                      ? "Simulated phishing caught"
                      : "Report logged for security review"}
                  </h3>
                  <p className="text-sm text-[#4b5565]">{result.message}</p>
                  {result.bonusPointsAwarded > 0 && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 font-mono text-xs font-medium text-emerald-800 tabular-nums">
                      +{result.bonusPointsAwarded} bonus resilience points
                    </div>
                  )}
                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="h-10 rounded-lg bg-[#111827] px-5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  id="report-phishing-form"
                  onSubmit={handleSubmit}
                  className="space-y-4"
                >
                  {error && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                      <AlertCircle
                        className="h-4 w-4 shrink-0 mt-0.5"
                        strokeWidth={1.5}
                      />
                      <span>{error}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-[#111827]">
                      Suspicious email subject *
                    </label>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Paste the email subject line"
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#111827]">
                      Sender name or email address
                    </label>
                    <input
                      type="text"
                      value={senderInfo}
                      onChange={(e) => setSenderInfo(e.target.value)}
                      placeholder="e.g., IT Helpdesk <external@gmail.com>"
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#111827]">
                      Why did it look suspicious? (optional)
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Urgent deadline, external sender, unexpected attachment..."
                      className="mt-1.5 w-full rounded-lg border border-slate-900/15 bg-white p-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>
                </form>
              )}
            </div>

            {!result && (
              <div className="flex items-center justify-end gap-2 border-t border-slate-900/8 bg-[#f5f7fa]/70 px-5 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-10 rounded-lg border border-slate-900/12 bg-white px-4 text-sm font-medium text-[#4b5565] hover:bg-[#eceff4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="report-phishing-form"
                  disabled={submitting}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      strokeWidth={1.5}
                    />
                  ) : (
                    <Flag className="h-4 w-4" strokeWidth={1.5} />
                  )}
                  <span>{submitting ? "Submitting" : "Submit report"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
