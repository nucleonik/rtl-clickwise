"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
} from "lucide-react";
import { SecurityLoadingOverlay } from "@/components/SecurityLoadingOverlay";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*ClickWise/gi, "RTL Shield");

export default function ResetPasswordPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token || "";

  const [info, setInfo] = useState<{ email: string; name: string } | null>(
    null
  );
  const [validating, setValidating] = useState(true);
  const [invalidError, setInvalidError] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "saving" | "redirecting">("idle");
  const submitting = phase !== "idle";

  useEffect(() => {
    async function validate() {
      try {
        const res = await fetch(`/api/auth/reset-password/${token}`);
        const data = await res.json();
        if (!res.ok) {
          setInvalidError(data.error || "Invalid password reset link.");
        } else {
          setInfo(data.reset);
        }
      } catch {
        setInvalidError("Could not validate password reset link.");
      } finally {
        setValidating(false);
      }
    }
    if (token) validate();
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (password.length < 8) {
      setSubmitError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError("Passwords do not match.");
      return;
    }

    setPhase("saving");
    try {
      const res = await fetch(`/api/auth/reset-password/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Could not update password.");
        setPhase("idle");
        return;
      }
      setPhase("redirecting");
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setSubmitError("Network error. Please try again.");
      setPhase("idle");
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4 py-12">
      {submitting && (
        <SecurityLoadingOverlay
          title={
            phase === "saving"
              ? "Updating Your Password"
              : "Loading Your Dashboard"
          }
          subtitle={
            phase === "saving"
              ? "Step 1 of 2 — Securing your new credentials..."
              : "Step 2 of 2 — Opening your RTL Shield workspace..."
          }
        />
      )}

      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 inline-flex items-center justify-center rounded-2xl bg-white px-5 py-3 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ReliSource"
              className="h-10 w-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {ORG_NAME}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Admin-Authorized Password Reset
          </p>
        </div>

        <div className="rounded-2xl bg-white p-8 shadow-2xl border border-slate-200">
          {validating ? (
            <div className="flex flex-col items-center py-8 text-slate-500">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              <p className="mt-3 text-sm">Verifying your reset link...</p>
            </div>
          ) : invalidError ? (
            <div className="text-center py-4">
              <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
              <h2 className="mt-3 text-lg font-semibold text-slate-900">
                Reset Link Unavailable
              </h2>
              <p className="mt-2 text-sm text-slate-600">{invalidError}</p>
              <Link
                href="/login"
                className="mt-6 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Go to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-medium text-blue-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Resetting password for <strong>{info?.email}</strong>
                </span>
              </div>

              <h2 className="mt-4 text-lg font-semibold text-slate-900 flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-blue-600" />
                Set a New Password
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Hi {info?.name}, choose a new strong password for your account.
              </p>

              {submitError && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    New Password (min 8 characters)
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Confirm New Password
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
                >
                  {submitting ? "Updating Password..." : "Update Password & Sign In"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
