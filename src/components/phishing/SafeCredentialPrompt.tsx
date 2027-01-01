"use client";

import { useState } from "react";
import { Lock, Shield, ArrowRight, Loader2 } from "lucide-react";

interface SafeCredentialPromptProps {
  token: string;
  employeeEmail: string;
  orgName: string;
  children: React.ReactNode;
}

/**
 * Safe simulated corporate login prompt for CREDENTIAL_CHECK awareness campaigns.
 * Strictly zero data capture: form input values are NEVER read, logged, or sent
 * over the network; submitting immediately clears inputs, records a boolean
 * simulation event via empty POST, and reveals the Teachable Moment.
 */
export function SafeCredentialPrompt({
  token,
  employeeEmail,
  orgName,
  children,
}: SafeCredentialPromptProps) {
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dummyUser, setDummyUser] = useState(employeeEmail);
  const [dummySecret, setDummySecret] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Immediately wipe inputs — NEVER read or transmit them
    setDummySecret("");
    setSubmitting(true);
    try {
      await fetch(`/api/p/submit/${token}`, { method: "POST" });
    } catch {
      // Reveal teachable moment regardless of network hiccup
    } finally {
      setSubmitting(false);
      setRevealed(true);
    }
  }

  if (revealed) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#f5f7fa] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[400px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-900/10 bg-white shadow-2xs">
            <Shield className="h-5 w-5 text-[#0369a1]" strokeWidth={1.5} />
          </div>
          <h1 className="mt-3 text-lg font-medium text-[#111827]">
            Corporate Account Verification
          </h1>
          <p className="mt-1 text-xs text-[#6b7487]">
            Confirm your workspace identity to continue
          </p>
        </div>

        <div className="rounded-2xl border border-slate-900/10 bg-white p-6 sm:p-7 shadow-xs">
          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Work email
              </label>
              <input
                type="email"
                required
                autoComplete="off"
                value={dummyUser}
                onChange={(e) => setDummyUser(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-900/15 bg-white px-3 text-sm text-[#111827] focus:border-[#0369a1]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={dummySecret}
                  onChange={(e) => setDummySecret(e.target.value)}
                  placeholder="Enter password"
                  className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <>
                  <span>Verify &amp; continue</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-900/8 pt-3.5 text-center">
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="text-xs font-medium text-[#6b7487] hover:text-[#111827] cursor-pointer"
            >
              Wait — this looks suspicious ({orgName})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
