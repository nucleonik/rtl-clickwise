"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Building2,
  Lock,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { SecurityLoadingOverlay } from "@/components/SecurityLoadingOverlay";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

interface InviteInfo {
  email: string;
  name: string;
  department: string;
  role: string;
  expiresAt: string;
}

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token || "";

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [validating, setValidating] = useState(true);
  const [invalidError, setInvalidError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "creating" | "redirecting">(
    "idle"
  );
  const submitting = phase !== "idle";

  useEffect(() => {
    async function validate() {
      try {
        const res = await fetch(`/api/invites/accept/${token}`);
        const data = await res.json();
        if (!res.ok) {
          setInvalidError(data.error || "Invalid invitation link.");
        } else {
          setInvite(data.invite);
          setName(data.invite.name || "");
          setDepartment(data.invite.department || "");
        }
      } catch {
        setInvalidError("Could not validate invitation link.");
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

    setPhase("creating");
    try {
      const res = await fetch(`/api/invites/accept/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, department, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Could not complete registration.");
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
    <div className="min-h-screen flex flex-col justify-center bg-[#f5f7fa] px-4 py-8 sm:py-12">
      {submitting && (
        <SecurityLoadingOverlay
          title={
            phase === "creating" ? "Creating account" : "Loading workspace"
          }
          subtitle={
            phase === "creating"
              ? "Step 1 of 2 · Setting up your RTL Shield profile"
              : "Step 2 of 2 · Loading your assigned modules"
          }
        />
      )}

      <div className="mx-auto w-full max-w-[420px]">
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
            Employee onboarding and account setup
          </p>
        </div>

        <div className="rounded-2xl border border-slate-900/10 bg-white p-6 sm:p-8 shadow-xs">
          {validating ? (
            <div className="flex flex-col items-center py-8 text-[#6b7487]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0369a1]" strokeWidth={1.5} />
              <p className="mt-3 text-sm">Verifying invitation</p>
            </div>
          ) : invalidError ? (
            <div className="text-center py-4">
              <AlertCircle className="mx-auto h-8 w-8 text-red-600" strokeWidth={1.5} />
              <h1 className="mt-3 text-lg font-medium text-[#111827]">
                Invitation unavailable
              </h1>
              <p className="mt-2 text-sm text-[#4b5565]">{invalidError}</p>
              <Link
                href="/login"
                className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#111827] px-4 text-sm font-medium text-white hover:bg-slate-800"
              >
                Go to sign in
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span className="truncate">
                  Invited as <strong className="font-semibold">{invite?.email}</strong>
                </span>
              </div>

              <h1 className="mt-4 text-lg font-medium text-[#111827]">
                Create your account
              </h1>
              <p className="mt-1 text-sm text-[#6b7487]">
                Complete your profile to access assigned trainings
              </p>

              {submitError && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#111827]">
                    Full name
                  </label>
                  <div className="relative mt-1.5">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                      strokeWidth={1.5}
                    />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                      className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#111827]">
                    Department
                  </label>
                  <div className="relative mt-1.5">
                    <Building2
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                      strokeWidth={1.5}
                    />
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="Engineering, Finance, HR"
                      className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>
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
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#111827]">
                    Confirm password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7487]"
                      strokeWidth={1.5}
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pl-10 pr-3 text-sm text-[#111827] focus:border-[#0369a1]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-11 w-full items-center justify-center rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? "Creating account" : "Complete registration"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
