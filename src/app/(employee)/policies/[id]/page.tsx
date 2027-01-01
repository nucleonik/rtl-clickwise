import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getPolicyById, listPolicyAcksByUser } from "@/lib/store";
import { formatDate } from "@/lib/utils";
import { PolicySignOffClient } from "@/components/employee/PolicySignOffClient";

export const dynamic = "force-dynamic";

export default async function EmployeePolicyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const [policy, userAcks] = await Promise.all([
    getPolicyById(id),
    listPolicyAcksByUser(user.id),
  ]);

  if (!policy || policy.status !== "PUBLISHED") {
    notFound();
  }

  const existingAck =
    userAcks.find(
      (a) => a.policyId === policy.id && a.policyVersion === policy.version
    ) || null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>My training</span>
        </Link>

        <div className="flex items-center gap-2 font-mono text-xs text-[#6b7487] tabular-nums">
          <span>v{policy.version}</span>
          {policy.dueDate && <span>· Due {formatDate(policy.dueDate)}</span>}
        </div>
      </div>

      {/* Policy Document */}
      <article className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-8 shadow-2xs space-y-4">
        <div>
          <span className="rounded bg-[#eceff4] px-2 py-0.5 text-xs font-medium text-[#4b5565]">
            {policy.category}
          </span>
          <h1 className="mt-2.5 text-xl sm:text-2xl font-medium tracking-[-0.01em] text-[#111827]">
            {policy.title}
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">{policy.summary}</p>
        </div>

        <div className="border-t border-slate-900/8 pt-5 whitespace-pre-wrap text-sm leading-relaxed text-[#111827]">
          {policy.content}
        </div>
      </article>

      {/* Digital Sign-Off Box */}
      <PolicySignOffClient
        policyId={policy.id}
        policyVersion={policy.version}
        defaultName={user.name}
        existingAck={
          existingAck
            ? {
                signatureName: existingAck.signatureName,
                acknowledgedAt: existingAck.acknowledgedAt,
              }
            : null
        }
      />
    </div>
  );
}
