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

export const dynamic = "force-dynamic";

const ORG_NAME = process.env.NEXT_PUBLIC_ORG_NAME || "RTLShield";

export default async function PhishingTeachableMomentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const target = await getPhishingTargetByToken(token);

  if (!target) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            Link Expired or Invalid
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This security awareness link is no longer active.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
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

  // 1. Record click & open on Firestore
  let remedialAssignmentId = target.remedialAssignmentId;
  let remedialDueDateStr: string | null = null;
  let remedialTrainingTitle = campaign?.remedialTrainingTitle || null;

  // 2. Auto-assign remedial training module configured by Admin (once per click target)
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
          // Re-open as a required refresher while preserving past attempt history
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
          "Hover over links or buttons to check the real destination domain.",
          "Never enter corporate passwords after following an unexpected email link.",
        ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4 py-12">
      <div className="mx-auto max-w-2xl">
        {/* Brand Header */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="inline-flex items-center rounded-xl bg-white px-4 py-2 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ReliSource"
              className="h-8 w-auto object-contain"
            />
          </div>
          <span className="text-lg font-bold text-white tracking-tight">
            {ORG_NAME}
          </span>
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          {/* Warning Top Banner */}
          <div className="bg-amber-50 border-b border-amber-200 px-6 sm:px-8 py-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
                  Simulated Phishing Awareness Test
                </span>
                <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
                  {campaign?.teachableTitle ||
                    "Oops! That was a Simulated Phishing Test"}
                </h1>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="px-6 sm:px-8 py-6 space-y-6">
            <p className="text-sm leading-relaxed text-slate-700">
              Hi <strong>{target.employeeName}</strong>,{" "}
              {campaign?.teachableMessage ||
                "don't worry — no harm was done and no personal data was compromised. This link was part of an authorized security awareness simulation by your organization."}
            </p>

            {/* Red Flags Checklist */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                Red Flags to Watch For Next Time
              </h2>
              <ul className="mt-3 space-y-2.5">
                {redFlags.map((flag, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Auto-Assigned Remedial Training Card */}
            {remedialAssignmentId && remedialTrainingTitle ? (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-bold uppercase tracking-wide text-blue-700">
                      Refresher Training Automatically Assigned
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {remedialTrainingTitle}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Please complete this short video &amp; knowledge check
                      {remedialDueDateStr
                        ? ` by ${formatDate(remedialDueDateStr)}`
                        : " as soon as possible"}
                      .
                    </p>
                    <Link
                      href={`/trainings/${remedialAssignmentId}`}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-sm"
                    >
                      Start Required Training Now
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Open My {ORG_NAME} Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
