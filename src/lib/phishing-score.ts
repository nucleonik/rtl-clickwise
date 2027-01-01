import type { PhishingTargetDoc } from "./store";

export type PhishingTargetStatus =
  | "REPORTED"
  | "SAFE"
  | "OPENED"
  | "CLICKED"
  | "SCHEDULED"
  | "FAILED";
export type ScoreTier = "STRONG" | "MODERATE" | "CRITICAL";

export function getTargetStatus(
  t: Pick<
    PhishingTargetDoc,
    "deliveryStatus" | "openedAt" | "clickedAt" | "reportedAt"
  >
): PhishingTargetStatus {
  if (t.deliveryStatus === "FAILED") return "FAILED";
  if (t.deliveryStatus === "SCHEDULED") return "SCHEDULED";
  if (t.clickedAt) return "CLICKED";
  if (t.reportedAt) return "REPORTED";
  if (t.openedAt) return "OPENED";
  return "SAFE";
}

/**
 * Individual Employee Phishing Score for a campaign (0–100, higher = safer):
 *  - Reported Phishing (Bonus):       100 (+20 bonus tracked separately)
 *  - Safe (Not Opened & Not Clicked): 100
 *  - Opened Only (Warning):            60
 *  - Clicked Link (High Risk):          0
 *  - Scheduled / Delivery Failed:    null (excluded from average)
 */
export function getTargetScore(
  t: Pick<
    PhishingTargetDoc,
    "deliveryStatus" | "openedAt" | "clickedAt" | "reportedAt"
  >
): number | null {
  const status = getTargetStatus(t);
  if (status === "FAILED" || status === "SCHEDULED") return null;
  if (status === "CLICKED") return 0;
  if (status === "REPORTED") return 100;
  if (status === "OPENED") return 60;
  return 100;
}

export function getScoreTier(score: number): ScoreTier {
  if (score >= 80) return "STRONG";
  if (score >= 50) return "MODERATE";
  return "CRITICAL";
}

export interface CampaignScoreStats {
  deliveredCount: number;
  scheduledCount: number;
  failedCount: number;
  reportedCount: number;
  safeCount: number;
  openedOnlyCount: number;
  openedTotalCount: number;
  clickedCount: number;
  submittedCount: number;
  safeRate: number;
  openRate: number;
  clickRate: number;
  reportRate: number;
  campaignScore: number; // 0–100 average across delivered targets
  scoreTier: ScoreTier;
}

export function computeCampaignStats(
  targets: Array<
    Pick<
      PhishingTargetDoc,
      "deliveryStatus" | "openedAt" | "clickedAt" | "submittedAt" | "reportedAt"
    >
  >
): CampaignScoreStats {
  const delivered = targets.filter((t) => t.deliveryStatus === "SENT");
  const scheduledCount = targets.filter(
    (t) => t.deliveryStatus === "SCHEDULED"
  ).length;
  const failedCount = targets.filter(
    (t) => t.deliveryStatus === "FAILED"
  ).length;
  const clickedCount = delivered.filter((t) => Boolean(t.clickedAt)).length;
  const submittedCount = delivered.filter((t) => Boolean(t.submittedAt)).length;
  const reportedCount = delivered.filter(
    (t) => Boolean(t.reportedAt) && !t.clickedAt
  ).length;
  const openedOnlyCount = delivered.filter(
    (t) => Boolean(t.openedAt) && !t.clickedAt && !t.reportedAt
  ).length;
  const openedTotalCount = clickedCount + openedOnlyCount;
  const safeCount = Math.max(
    0,
    delivered.length - clickedCount - openedOnlyCount
  );
  const denom = delivered.length || 1;

  const totalScore = delivered.reduce(
    (sum, t) => sum + (getTargetScore(t) ?? 0),
    0
  );
  const campaignScore =
    delivered.length > 0 ? Math.round(totalScore / delivered.length) : 100;

  return {
    deliveredCount: delivered.length,
    scheduledCount,
    failedCount,
    reportedCount,
    safeCount,
    openedOnlyCount,
    openedTotalCount,
    clickedCount,
    submittedCount,
    safeRate: delivered.length > 0 ? Math.round((safeCount / denom) * 100) : 0,
    openRate:
      delivered.length > 0 ? Math.round((openedTotalCount / denom) * 100) : 0,
    clickRate:
      delivered.length > 0 ? Math.round((clickedCount / denom) * 100) : 0,
    reportRate:
      delivered.length > 0 ? Math.round((reportedCount / denom) * 100) : 0,
    campaignScore,
    scoreTier: getScoreTier(campaignScore),
  };
}
