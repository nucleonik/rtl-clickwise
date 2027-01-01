import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  createPhishingReport,
  getPhishingCampaignById,
  listPhishingReportsByUser,
  listPhishingTargetsByUser,
  updatePhishingTarget,
} from "@/lib/store";

const reportPhishingSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(2, "Enter the subject line of the suspicious email.")
    .max(250),
  senderInfo: z.string().trim().max(200).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
});

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/^(re|fwd|fw):\s*/gi, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET() {
  try {
    const user = await requireUser();
    const reports = await listPhishingReportsByUser(user.id);
    const totalBonusPoints = reports.reduce(
      (sum, r) => sum + (r.bonusPointsAwarded || 0),
      0
    );
    return NextResponse.json({ reports, totalBonusPoints });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json(
      { error: "Failed to load reports." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = reportPhishingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid report details." },
        { status: 400 }
      );
    }

    const normSubject = normalizeText(parsed.data.subject);
    const normSender = parsed.data.senderInfo.trim().toLowerCase();

    // Check if this matches a recent delivered phishing simulation sent to this employee
    const targets = await listPhishingTargetsByUser(user.id);
    const thirtyDaysAgoIso = new Date(
      Date.now() - 30 * 86_400_000
    ).toISOString();
    const recentSent = targets.filter(
      (t) => t.deliveryStatus === "SENT" && t.sentAt >= thirtyDaysAgoIso
    );

    let matchedTarget: (typeof recentSent)[number] | null = null;
    let matchedCampaignName: string | null = null;

    for (const target of recentSent) {
      const campaign = await getPhishingCampaignById(target.campaignId);
      if (!campaign) continue;

      const campSubj = normalizeText(
        campaign.subject.replace(/\{\{EMPLOYEE_NAME\}\}/g, user.name)
      );
      const campEmail = campaign.senderEmail.toLowerCase();
      const campName = campaign.senderFromName.toLowerCase();

      const subjectMatch =
        campSubj === normSubject ||
        (normSubject.length >= 6 && campSubj.includes(normSubject)) ||
        (campSubj.length >= 6 && normSubject.includes(campSubj));

      const senderMatch =
        normSender.length >= 4 &&
        (campEmail.includes(normSender) ||
          normSender.includes(campEmail) ||
          campName.includes(normSender));

      if (subjectMatch || senderMatch) {
        matchedTarget = target;
        matchedCampaignName = campaign.name;
        break;
      }
    }

    let bonusPointsAwarded = 0;
    const isSimulatedMatch = Boolean(matchedTarget);

    if (matchedTarget) {
      // Award +20 bonus points only if not already reported and not clicked
      if (!matchedTarget.reportedAt) {
        bonusPointsAwarded = matchedTarget.clickedAt ? 5 : 20;
        await updatePhishingTarget(matchedTarget.id, {
          reportedAt: new Date().toISOString(),
          reportedBonusPoints: bonusPointsAwarded,
        });
      }
    }

    const report = await createPhishingReport({
      userId: user.id,
      employeeName: user.name,
      employeeEmail: user.email,
      department: user.department || "Unassigned",
      subject: parsed.data.subject,
      senderInfo: parsed.data.senderInfo,
      notes: parsed.data.notes,
      matchedCampaignId: matchedTarget?.campaignId || null,
      matchedCampaignName,
      matchedTargetToken: matchedTarget?.id || null,
      isSimulatedMatch,
      bonusPointsAwarded,
    });

    const message = isSimulatedMatch
      ? bonusPointsAwarded > 0
        ? `Good catch — that was a simulated phishing test (${matchedCampaignName}). You earned +${bonusPointsAwarded} bonus resilience points.`
        : `You already reported this simulated phishing test (${matchedCampaignName}). Thank you for staying alert.`
      : "Thank you for reporting this suspicious email. Your security team has been notified to review it.";

    return NextResponse.json(
      {
        ok: true,
        report,
        isSimulatedMatch,
        bonusPointsAwarded,
        message,
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("POST /api/employee/report-phishing error:", err);
    return NextResponse.json(
      { error: "Failed to submit phishing report." },
      { status: 500 }
    );
  }
}
