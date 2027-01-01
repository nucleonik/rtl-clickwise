import { notFound } from "next/navigation";
import {
  getPhishingCampaignById,
  listAssignments,
  listPhishingTargetsByCampaign,
} from "@/lib/store";
import {
  computeCampaignStats,
  getTargetScore,
  getTargetStatus,
} from "@/lib/phishing-score";
import {
  CampaignDetailClient,
  CampaignDepartmentBreakdown,
  CampaignTargetDetailRow,
} from "@/components/admin/CampaignDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminPhishingCampaignDetailPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;

  const campaign = await getPhishingCampaignById(campaignId);
  if (!campaign) {
    notFound();
  }

  const [rawTargets, assignments] = await Promise.all([
    listPhishingTargetsByCampaign(campaignId),
    listAssignments(),
  ]);

  const assignmentMap = new Map(assignments.map((a) => [a.id, a]));
  const stats = computeCampaignStats(rawTargets);

  const targets: CampaignTargetDetailRow[] = rawTargets
    .map((t) => {
      const status = getTargetStatus(t);
      const score = getTargetScore(t);
      const remedialAssign = t.remedialAssignmentId
        ? assignmentMap.get(t.remedialAssignmentId)
        : undefined;

      return {
        id: t.id,
        userId: t.userId,
        employeeName: t.employeeName,
        employeeEmail: t.employeeEmail,
        department: t.department,
        status,
        score,
        deliveryError: t.deliveryError,
        sentAt: t.sentAt,
        openedAt: t.openedAt,
        openCount: t.openCount,
        clickedAt: t.clickedAt,
        clickCount: t.clickCount,
        scheduledSendAt: t.scheduledSendAt || null,
        submittedAt: t.submittedAt || null,
        reportedAt: t.reportedAt || null,
        reportedBonusPoints: t.reportedBonusPoints || 0,
        remedialAssignmentId: t.remedialAssignmentId,
        remedialAssignedAt: t.remedialAssignedAt,
        remedialTrainingStatus: remedialAssign?.status || null,
      };
    })
    .sort((a, b) => {
      // Lowest score (highest risk) first
      const sa = a.score ?? 999;
      const sb = b.score ?? 999;
      return sa - sb || a.employeeName.localeCompare(b.employeeName);
    });

  // Department breakdown for this campaign
  const deptMap = new Map<
    string,
    { delivered: number; safe: number; openedOnly: number; clicked: number; scoreSum: number }
  >();
  for (const t of targets) {
    if (t.status === "FAILED" || t.status === "SCHEDULED" || t.score === null) continue;
    const entry = deptMap.get(t.department) || {
      delivered: 0,
      safe: 0,
      openedOnly: 0,
      clicked: 0,
      scoreSum: 0,
    };
    entry.delivered++;
    entry.scoreSum += t.score;
    if (t.status === "CLICKED") entry.clicked++;
    else if (t.status === "OPENED") entry.openedOnly++;
    else entry.safe++;
    deptMap.set(t.department, entry);
  }

  const departmentBreakdown: CampaignDepartmentBreakdown[] = Array.from(
    deptMap.entries()
  )
    .map(([department, d]) => ({
      department,
      delivered: d.delivered,
      safe: d.safe,
      openedOnly: d.openedOnly,
      clicked: d.clicked,
      avgScore: d.delivered > 0 ? Math.round(d.scoreSum / d.delivered) : 100,
    }))
    .sort((a, b) => a.avgScore - b.avgScore);

  return (
    <CampaignDetailClient
      campaign={{
        id: campaign.id,
        name: campaign.name,
        senderLabel: campaign.senderLabel,
        senderFromName: campaign.senderFromName,
        senderEmail: campaign.senderEmail,
        subject: campaign.subject,
        bodyText: campaign.bodyText,
        linkLabel: campaign.linkLabel,
        remedialTrainingTitle: campaign.remedialTrainingTitle,
        remedialDueDays: campaign.remedialDueDays,
        sentAt: campaign.sentAt,
        redFlags: campaign.redFlags || [],
      }}
      stats={stats}
      targets={targets}
      departmentBreakdown={departmentBreakdown}
    />
  );
}
