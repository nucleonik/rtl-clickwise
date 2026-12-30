import type { PhishingTargetDoc } from "./store";

export type PhishingTargetStatus = "SAFE" | "OPENED" | "CLICKED" | "FAILED";
export type ScoreTier = "STRONG" | "MODERATE" | "CRITICAL";

export function getTargetStatus(
  t: Pick<PhishingTargetDoc, "deliveryStatus" | "openedAt" | "clickedAt">
): PhishingTargetStatus {
  if (t.deliveryStatus === "FAILED") return "FAILED";
  if (t.clickedAt) return "CLICKED";
  if (t.openedAt) return "OPENED";
  return "SAFE";
}

/**
 * Individual Employee Phishing Score for a campaign (0–100, higher = safer):
 *  - Safe (Not Opened & Not Clicked): 100
 *  - Opened Only (Warning):           60
 *  - Clicked Link (High Risk):         0
 *  - Delivery Failed:               null (excluded from average)
 */
export function getTargetScore(
  t: Pick<PhishingTargetDoc, "deliveryStatus" | "openedAt" | "clickedAt">
): number | null {
  const status = getTargetStatus(t);
  if (status === "FAILED") return null;
  if (status === "CLICKED") return 0;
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
  failedCount: number;
  safeCount: number;
  openedOnlyCount: number;
  openedTotalCount: number;
  clickedCount: number;
  safeRate: number;
  openRate: number;
  clickRate: number;
  campaignScore: number; // 0–100 average across delivered targets
  scoreTier: ScoreTier;
}

export function computeCampaignStats(
  targets: Array<
    Pick<PhishingTargetDoc, "deliveryStatus" | "openedAt" | "clickedAt">
  >
): CampaignScoreStats {
  const delivered = targets.filter((t) => t.deliveryStatus === "SENT");
  const failedCount = targets.length - delivered.length;
  const clickedCount = delivered.filter((t) => Boolean(t.clickedAt)).length;
  const openedOnlyCount = delivered.filter(
    (t) => Boolean(t.openedAt) && !t.clickedAt
  ).length;
  const openedTotalCount = clickedCount + openedOnlyCount;
  const safeCount = Math.max(0, delivered.length - openedTotalCount);
  const denom = delivered.length || 1;

  const totalScore = delivered.reduce(
    (sum, t) => sum + (getTargetScore(t) ?? 0),
    0
  );
  const campaignScore =
    delivered.length > 0 ? Math.round(totalScore / delivered.length) : 100;

  return {
    deliveredCount: delivered.length,
    failedCount,
    safeCount,
    openedOnlyCount,
    openedTotalCount,
    clickedCount,
    safeRate: delivered.length > 0 ? Math.round((safeCount / denom) * 100) : 0,
    openRate:
      delivered.length > 0 ? Math.round((openedTotalCount / denom) * 100) : 0,
    clickRate:
      delivered.length > 0 ? Math.round((clickedCount / denom) * 100) : 0,
    campaignScore,
    scoreTier: getScoreTier(campaignScore),
  };
}
