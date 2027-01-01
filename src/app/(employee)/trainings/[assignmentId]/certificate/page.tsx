import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getAssignmentById, getTrainingById, getUserById } from "@/lib/store";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "@/components/employee/PrintButton";

export const dynamic = "force-dynamic";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { assignmentId } = await params;
  const assignment = await getAssignmentById(assignmentId);

  if (
    !assignment ||
    (assignment.userId !== user.id && user.role !== "ADMIN") ||
    assignment.status !== "COMPLETED"
  ) {
    notFound();
  }

  const [assignee, training] = await Promise.all([
    getUserById(assignment.userId),
    getTrainingById(assignment.trainingId),
  ]);

  if (!assignee || !training) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3 no-print">
        <Link
          href={user.role === "ADMIN" ? "/admin/reports" : "/dashboard"}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Back</span>
        </Link>
        <PrintButton />
      </div>

      <div className="rounded-2xl border border-slate-900/15 bg-white p-6 sm:p-12 text-center shadow-xs">
        <div className="rounded-xl border border-slate-900/10 p-6 sm:p-10">
          <div className="mx-auto flex items-center justify-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ReliSource"
              className="h-9 w-auto object-contain"
            />
            <div className="h-6 w-px bg-slate-900/12" />
            <span className="text-base font-semibold text-[#111827]">
              {ORG_NAME}
            </span>
          </div>

          <p className="mt-6 text-xs font-medium text-[#0369a1]">
            Security awareness compliance record
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-medium tracking-[-0.01em] text-[#111827]">
            Certificate of completion
          </h1>

          <p className="mt-6 text-sm text-[#6b7487]">This certifies that</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-medium text-[#111827]">
            {assignee.name}
          </p>
          <p className="mt-0.5 text-xs text-[#6b7487]">
            {assignee.email}
            {assignee.department ? ` · ${assignee.department}` : ""}
          </p>

          <p className="mt-6 text-sm text-[#4b5565]">
            completed the mandatory security awareness module
          </p>
          <div className="mx-auto mt-3 max-w-xl rounded-xl border border-slate-900/8 bg-[#f5f7fa] px-5 py-4">
            <div className="text-xs font-medium text-[#0369a1]">
              {training.category}
            </div>
            <div className="mt-1 text-base sm:text-lg font-medium text-[#111827]">
              {training.title}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-900/8 pt-6 text-sm">
            <div>
              <div className="text-xs text-[#6b7487]">Completion date</div>
              <div className="mt-1 font-mono text-xs font-medium tabular-nums text-[#111827]">
                {formatDate(assignment.completedAt)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6b7487]">Assessment score</div>
              <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{assignment.bestScorePercent}% passed</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6b7487]">Certificate ID</div>
              <div className="mt-1 font-mono text-xs font-medium tabular-nums text-[#4b5565] break-all">
                {assignment.certificateCode || assignment.id}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
