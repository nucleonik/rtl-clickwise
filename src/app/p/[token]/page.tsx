import Link from "next/link";
import { headers } from "next/headers";
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import {
  createAssignment,
  getAssignmentById,
  getPhishingCampaignById,
  getPhishingTargetByToken,
  getTrainingById,
  makeAssignmentId,
  updateAssignment,
  updatePhishingTarget,
} from "@/lib/store";
import { getAppUrl, sendTrainingAssignedEmail } from "@/lib/email";
import { formatDate } from "@/lib/utils";
import { SafeCredentialPrompt } from "@/components/phishing/SafeCredentialPrompt";

export const dynamic = "force-dynamic";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

export default async function PhishingTeachableMomentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const target = await getPhishingTargetByToken(token);

  if (!target) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fa] px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-900/10 bg-white p-6 sm:p-8 text-center shadow-xs">
          <ShieldAlert className="mx-auto h-8 w-8 text-amber-600" strokeWidth={1.5} />
          <h1 className="mt-3 text-lg font-medium text-[#111827]">
            Link expired or invalid
          </h1>
          <p className="mt-2 text-sm text-[#4b5565]">
            This security awareness link is no longer active.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985]"
          >
            Go to {ORG_NAME}
          </Link>
        </div>
      </div>
    );
  }

  const campaign = await getPhishingCampaignById(target.campaignId);
  const reqHeaders = await headers();
  const userAgent = reqHeaders.get("user-agent") || null;
  const now = new Date();
  const nowIso = now.toISOString();

  let remedialAssignmentId = target.remedialAssignmentId;
  let remedialDueDateStr: string | null = null;
  let remedialTrainingTitle = campaign?.remedialTrainingTitle || null;

  if (campaign?.remedialTrainingId) {
    const training = await getTrainingById(campaign.remedialTrainingId);
    if (training) {
      remedialTrainingTitle = training.title;
      const assignmentId = makeAssignmentId(target.userId, training.id);
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (campaign.remedialDueDays || 7));
      const dueIso = dueDate.toISOString();
      remedialDueDateStr = dueIso;

      if (!target.remedialAssignedAt) {
        const existing = await getAssignmentById(assignmentId);
        if (!existing) {
          await createAssignment({
            userId: target.userId,
            trainingId: training.id,
            dueDate: dueIso,
          });
        } else if (existing.status === "COMPLETED") {
          await updateAssignment(existing.id, {
            status: "NOT_STARTED",
            dueDate: dueIso,
            maxWatchedSecond: 0,
            verifiedWatchedSeconds: 0,
            videoCompletedAt: null,
            completedAt: null,
          });
        } else if (!existing.dueDate) {
          await updateAssignment(existing.id, { dueDate: dueIso });
        }

        remedialAssignmentId = assignmentId;

        if (campaign.sendRemedialEmail) {
          await sendTrainingAssignedEmail({
            to: target.employeeEmail,
            employeeName: target.employeeName,
            trainingTitle: training.title,
            dueDate,
            trainingUrl: `${getAppUrl()}/trainings/${assignmentId}`,
            isReminder: false,
          });
        }
      } else {
        const existing = await getAssignmentById(assignmentId);
        remedialDueDateStr = existing?.dueDate || dueIso;
        remedialAssignmentId = assignmentId;
      }
    }
  }

  await updatePhishingTarget(target.id, {
    openedAt: target.openedAt || nowIso,
    openCount: target.openedAt ? target.openCount : target.openCount + 1,
    clickedAt: target.clickedAt || nowIso,
    clickCount: (target.clickCount || 0) + 1,
    lastUserAgent: userAgent || target.lastUserAgent,
    ...(remedialAssignmentId && !target.remedialAssignedAt
      ? {
          remedialAssignmentId,
          remedialAssignedAt: nowIso,
        }
      : {}),
  });

  const redFlags =
    campaign?.redFlags && campaign.redFlags.length > 0
      ? campaign.redFlags
      : [
          "Verify the exact sender email address before trusting urgent requests.",
          "Hover over links or buttons to inspect the real destination domain.",
          "Never enter corporate passwords after following an unexpected email link.",
        ];

  const cleanTitle = (
    campaign?.teachableTitle || "This was a simulated phishing test"
  ).replace(/!/g, "");

  const teachableMomentView = (
    <div className="min-h-screen bg-[#f5f7fa] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        {/* Brand header */}
        <div className="mb-6 flex items-center justify-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="ReliSource"
            className="h-7 w-auto object-contain"
          />
          <div className="h-5 w-px bg-slate-900/12" />
          <span className="text-base font-semibold text-[#111827]">
            {ORG_NAME}
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-900/10 bg-white shadow-xs">
          {/* Notice header */}
          <div className="border-b border-amber-200/80 bg-amber-50/70 px-5 sm:px-8 py-6">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  Simulated phishing awareness test
                </div>
                <h1 className="mt-1.5 text-xl sm:text-2xl font-medium text-[#111827]">
                  {cleanTitle}
                </h1>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="px-5 sm:px-8 py-6 space-y-6">
            <p className="text-sm leading-relaxed text-[#4b5565]">
              Hi <strong className="font-medium text-[#111827]">{target.employeeName}</strong>,{" "}
              {campaign?.teachableMessage ||
                "no harm was done and no personal data was collected. This link was part of an authorized security awareness exercise from your organization."}
            </p>

            {/* Red flags checklist */}
            <div className="rounded-xl border border-slate-900/8 bg-[#f5f7fa] p-4 sm:p-5">
              <h2 className="text-sm font-medium text-[#111827]">
                Signs to check next time
              </h2>
              <ul className="mt-3 space-y-2.5">
                {redFlags.map((flag, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-[#4b5565]"
                  >
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 mt-0.5 text-[#0369a1]"
                      strokeWidth={1.5}
                    />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Remedial training card */}
            {remedialAssignmentId && remedialTrainingTitle ? (
              <div className="rounded-xl border border-[#0369a1]/20 bg-[#0369a1]/[0.04] p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0369a1] text-white">
                    <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-[#0369a1]">
                      Refresher module assigned
                    </div>
                    <h3 className="mt-1 text-base font-medium text-[#111827]">
                      {remedialTrainingTitle}
                    </h3>
                    <p className="mt-1 text-xs text-[#4b5565]">
                      Complete this short video and knowledge check
                      {remedialDueDateStr
                        ? ` by ${formatDate(remedialDueDateStr)}`
                        : " when convenient"}
                      .
                    </p>
                    <Link
                      href={`/trainings/${remedialAssignmentId}`}
                      className="mt-4 inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985]"
                    >
                      Start required training
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#111827] px-4 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Open {ORG_NAME} dashboard
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (
    campaign?.simulationType === "CREDENTIAL_CHECK" &&
    !target.submittedAt
  ) {
    return (
      <SafeCredentialPrompt
        token={target.id}
        employeeEmail={target.employeeEmail}
        orgName={ORG_NAME}
      >
        {teachableMomentView}
      </SafeCredentialPrompt>
    );
  }

  return teachableMomentView;
}
