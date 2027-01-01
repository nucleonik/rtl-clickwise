import type {
  AssignmentDoc,
  PhishingTargetDoc,
  PolicyAckDoc,
  PolicyDoc,
  UserDoc,
} from "./store";

export interface MonthlyTrendPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Oct '26"
  quarter: string; // e.g. "Q4"
  orgRiskScore: number; // 0-100 (lower = safer)
  phishClickRate: number; // 0-100%
  trainingCompletionRate: number; // 0-100%
  policyComplianceRate: number; // 0-100%
  phishingDelivered: number;
  phishingReported: number;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function getQuarter(monthIndex: number): string {
  return `Q${Math.floor(monthIndex / 3) + 1}`;
}

/**
 * Computes a real 6-month historical trend series across Risk Score,
 * Phishing Click Rate, Training Completion, and Policy Sign-Off compliance
 * from cumulative timestamps stored in Firestore.
 */
export function buildMonthlyTrends(params: {
  users: UserDoc[];
  assignments: AssignmentDoc[];
  phishingTargets: PhishingTargetDoc[];
  policies: PolicyDoc[];
  policyAcks: PolicyAckDoc[];
  months?: number;
}): MonthlyTrendPoint[] {
  const count = params.months ?? 6;
  const now = new Date();
  const activeEmployees = params.users.filter(
    (u) => u.role === "EMPLOYEE" && u.isActive
  );
  const publishedPolicies = params.policies.filter(
    (p) => p.status === "PUBLISHED"
  );

  const points: MonthlyTrendPoint[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const year = d.getUTCFullYear();
    const monthIdx = d.getUTCMonth();
    const endOfMonth = new Date(
      Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999)
    );
    const endIso = endOfMonth.toISOString();
    const monthStartIso = d.toISOString();

    const monthKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
    const label = `${MONTH_NAMES[monthIdx]} '${String(year).slice(-2)}`;
    const quarter = getQuarter(monthIdx);

    // 1. Cumulative training completion as of end of this month
    const assignsUpTo = params.assignments.filter(
      (a) => a.assignedAt <= endIso
    );
    const completedUpTo = assignsUpTo.filter(
      (a) => a.status === "COMPLETED" && a.completedAt && a.completedAt <= endIso
    );
    const overdueUpTo = assignsUpTo.filter((a) => {
      if (!a.dueDate || a.dueDate > endIso) return false;
      if (a.status === "COMPLETED" && a.completedAt && a.completedAt <= endIso) {
        return false;
      }
      return true;
    });
    const trainingCompletionRate =
      assignsUpTo.length > 0
        ? Math.round((completedUpTo.length / assignsUpTo.length) * 100)
        : 0;

    // 2. Phishing click rate (for targets delivered in this month; if none in this month, cumulative up to end of month)
    const deliveredInMonth = params.phishingTargets.filter(
      (t) =>
        t.deliveryStatus === "SENT" &&
        t.sentAt >= monthStartIso &&
        t.sentAt <= endIso
    );
    const deliveredUpTo = params.phishingTargets.filter(
      (t) => t.deliveryStatus === "SENT" && t.sentAt <= endIso
    );
    const phishScope =
      deliveredInMonth.length > 0 ? deliveredInMonth : deliveredUpTo;

    const clicksInScope = phishScope.filter(
      (t) => t.clickedAt && t.clickedAt <= endIso
    ).length;
    const opensOnlyInScope = phishScope.filter(
      (t) =>
        t.openedAt &&
        t.openedAt <= endIso &&
        (!t.clickedAt || t.clickedAt > endIso) &&
        (!t.reportedAt || t.reportedAt > endIso)
    ).length;
    const reportedInScope = phishScope.filter(
      (t) => t.reportedAt && t.reportedAt <= endIso
    ).length;

    const phishClickRate =
      phishScope.length > 0
        ? Math.round((clicksInScope / phishScope.length) * 100)
        : 0;

    // 3. Policy compliance rate as of end of this month
    const policiesActiveUpTo = publishedPolicies.filter(
      (p) => (p.publishedAt || p.createdAt) <= endIso
    );
    const expectedAcks = policiesActiveUpTo.length * activeEmployees.length;
    const signedUpTo = params.policyAcks.filter(
      (ack) =>
        ack.acknowledgedAt <= endIso &&
        policiesActiveUpTo.some(
          (p) => p.id === ack.policyId && p.version === ack.policyVersion
        )
    );
    const policyComplianceRate =
      expectedAcks > 0
        ? Math.min(100, Math.round((signedUpTo.length / expectedAcks) * 100))
        : 0;

    // 4. Estimated Org Risk Score at end of month (0-100)
    const empDenom = Math.max(1, activeEmployees.length);
    const clickRateComponent = Math.min(55, Math.round(phishClickRate * 0.55));
    const openRateComponent =
      phishScope.length > 0
        ? Math.min(
            15,
            Math.round((opensOnlyInScope / phishScope.length) * 15)
          )
        : 0;
    const overdueComponent = Math.min(
      25,
      Math.round((overdueUpTo.length / empDenom) * 15)
    );
    const completionCredit = Math.min(
      15,
      Math.round((trainingCompletionRate / 100) * 15)
    );
    const reportCredit =
      phishScope.length > 0
        ? Math.min(10, Math.round((reportedInScope / phishScope.length) * 10))
        : 0;

    const hasActivity =
      assignsUpTo.length > 0 || deliveredUpTo.length > 0;
    const orgRiskScore = hasActivity
      ? Math.max(
          0,
          Math.min(
            100,
            clickRateComponent +
              openRateComponent +
              overdueComponent -
              completionCredit -
              reportCredit +
              (clicksInScope > 0 ? 15 : 0)
          )
        )
      : 0;

    points.push({
      monthKey,
      label,
      quarter,
      orgRiskScore,
      phishClickRate,
      trainingCompletionRate,
      policyComplianceRate,
      phishingDelivered: deliveredInMonth.length,
      phishingReported: reportedInScope,
    });
  }

  return points;
}
