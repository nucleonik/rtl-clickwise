import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "@/components/employee/PrintButton";

export const dynamic = "force-dynamic";

const ORG_NAME =
  process.env.NEXT_PUBLIC_ORG_NAME || "RTL ClickWise";

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { assignmentId } = await params;
  const assignment = await prisma.trainingAssignment.findUnique({
    where: { id: assignmentId },
    include: {
      user: { select: { id: true, name: true, email: true, department: true } },
      training: { select: { title: true, category: true } },
    },
  });

  if (
    !assignment ||
    (assignment.userId !== user.id && user.role !== "ADMIN") ||
    assignment.status !== "COMPLETED"
  ) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between no-print">
        <Link
          href={user.role === "ADMIN" ? "/admin/reports" : "/dashboard"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <PrintButton />
      </div>

      <div className="rounded-3xl border-4 border-double border-slate-300 bg-white p-10 sm:p-14 text-center shadow-xl">
        <div className="mx-auto flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="ReliSource"
            className="h-12 w-auto object-contain"
          />
        </div>

        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
          {ORG_NAME}
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          Certificate of Completion
        </h1>

        <p className="mt-6 text-sm text-slate-500">This certifies that</p>
        <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
          {assignment.user.name}
        </p>
        <p className="text-sm text-slate-500">
          {assignment.user.email}
          {assignment.user.department ? ` · ${assignment.user.department}` : ""}
        </p>

        <p className="mt-6 text-sm text-slate-600">
          has successfully completed the mandatory security awareness training
          module
        </p>
        <div className="mx-auto mt-3 max-w-xl rounded-xl bg-slate-50 border border-slate-200 px-6 py-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            {assignment.training.category}
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {assignment.training.title}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-200 pt-6 text-sm">
          <div>
            <div className="text-xs uppercase text-slate-400">
              Completion Date
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              {formatDate(assignment.completedAt)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase text-slate-400">
              Assessment Score
            </div>
            <div className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {assignment.bestScorePercent}% Passed
            </div>
          </div>
          <div>
            <div className="text-xs uppercase text-slate-400">
              Certificate ID
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-slate-700">
              {assignment.certificateCode || assignment.id}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
