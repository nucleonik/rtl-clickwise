"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { SecurityLoadingOverlay } from "@/components/SecurityLoadingOverlay";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "authenticating" | "redirecting">(
    "idle"
  );

  const loading = phase !== "idle";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPhase("authenticating");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setPhase("idle");
        return;
      }

      setPhase("redirecting");
      const target = data.user.role === "ADMIN" ? "/admin" : "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setPhase("idle");
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#f5f7fa] px-4 py-8 sm:py-12">
      {loading && (
        <SecurityLoadingOverlay
          title={
            phase === "authenticating"
              ? "Verifying credentials"
              : "Loading workspace"
          }
          subtitle={
            phase === "authenticating"
              ? "Step 1 of 2 · Authenticating your session"
              : "Step 2 of 2 · Preparing your training portal"
          }
        />
      )}

      <div className="mx-auto w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ReliSource"
              className="h-8 w-auto object-contain"
            />
            <div className="h-6 w-px bg-slate-900/12" />
            <span className="text-lg font-semibold text-[#111827]">
              {ORG_NAME}
            </span>
          </div>
          <p className="mt-2 text-sm text-[#4b5565]">
            Security awareness and compliance portal
          </p>
        </div>

        <div className="rounded-2xl border border-slate-900/10 bg-white p-6 sm:p-8 shadow-xs">
          <h1 className="text-lg font-medium text-[#111827]">Sign in</h1>
          <p className="mt-1 text-sm text-[#6b7487]">
            Invite-only access for organization staff and administrators
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[#111827]"
              >
                Work email
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] placeholder:text-[#6b7487]/70 focus:border-[#0369a1]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#111827]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                  strokeWidth={1.5}
                />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] placeholder:text-[#6b7487]/70 focus:border-[#0369a1]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
              <span>{loading ? "Signing in" : "Sign in"}</span>
              {!loading && <ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-900/8 pt-4 text-center text-xs text-[#6b7487]">
            Need access or a password reset? Contact your security administrator.
          </div>
        </div>
      </div>
    </div>
  );
}
