import type { AssignmentDoc, PhishingTargetDoc, UserDoc } from "./store";
import { isOverdue } from "./utils";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface EmployeeRiskBreakdown {
  userId: string;
  name: string;
  email: string;
  department: string;
  score: number; // 0 (safest) to 100 (highest risk)
  level: RiskLevel;
  phishingClicks: number;
  phishingOpensOnly: number;
  phishingReported: number;
  bonusPoints: number;
  overdueTrainings: number;
  failedQuizAttempts: number;
  completedTrainings: number;
}

export interface DepartmentRiskSummary {
  department: string;
  employeeCount: number;
  avgRiskScore: number;
  level: RiskLevel;
  highRiskCount: number;
  phishingClicks: number;
  totalAssignments: number;
  completedAssignments: number;
  completionRate: number;
}

export function getRiskLevel(score: number): RiskLevel {
  if (score >= 55) return "HIGH";
  if (score >= 25) return "MEDIUM";
  return "LOW";
}

/**
 * Computes an executive 0-100 Security Risk Score for a single employee
 * from live phishing simulations, reported catches, overdue trainings,
 * and failed quiz attempts.
 */
export function calculateEmployeeRisk(
  user: Pick<UserDoc, "id" | "name" | "email" | "department">,
  assignments: AssignmentDoc[],
  phishingTargets: PhishingTargetDoc[]
): EmployeeRiskBreakdown {
  const sentTargets = phishingTargets.filter(
    (t) => t.deliveryStatus === "SENT"
  );
  const phishingClicks = sentTargets.filter((t) => Boolean(t.clickedAt)).length;
  const credentialSubmits = sentTargets.filter((t) =>
    Boolean(t.submittedAt)
  ).length;
  const phishingReported = sentTargets.filter(
    (t) => Boolean(t.reportedAt) && !t.clickedAt
  ).length;
  const phishingOpensOnly = sentTargets.filter(
    (t) => Boolean(t.openedAt) && !t.clickedAt && !t.reportedAt
  ).length;
  const bonusPoints = sentTargets.reduce(
    (sum, t) => sum + (t.reportedBonusPoints || 0),
    0
  );

  const overdueTrainings = assignments.filter((a) =>
    isOverdue(a.status, a.dueDate)
  ).length;

  const failedQuizAttempts = assignments.reduce(
    (sum, a) => sum + a.attempts.filter((att) => !att.passed).length,
    0
  );

  const completedTrainings = assignments.filter(
    (a) => a.status === "COMPLETED"
  ).length;

  // Weighted risk components (0-100)
  const clickRisk = Math.min(60, phishingClicks * 35);
  const submitRisk = Math.min(20, credentialSubmits * 10);
  const openRisk = Math.min(20, phishingOpensOnly * 8);
  const overdueRisk = Math.min(30, overdueTrainings * 15);
  const quizFailRisk = Math.min(20, failedQuizAttempts * 7);

  // Protective credits for completed trainings and reporting simulated phishing
  const completionCredit = Math.min(15, completedTrainings * 5);
  const reportingCredit = Math.min(20, phishingReported * 8);

  let rawScore =
    clickRisk +
    submitRisk +
    openRisk +
    overdueRisk +
    quizFailRisk -
    completionCredit -
    reportingCredit;

  if (phishingClicks > 0 && rawScore < 25) {
    rawScore = 25;
  }

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    department: user.department || "Unassigned",
    score,
    level: getRiskLevel(score),
    phishingClicks,
    phishingOpensOnly,
    phishingReported,
    bonusPoints,
    overdueTrainings,
    failedQuizAttempts,
    completedTrainings,
  };
}

export function calculateOrganizationRisk(params: {
  users: UserDoc[];
  assignments: AssignmentDoc[];
  phishingTargets: PhishingTargetDoc[];
}): {
  orgRiskScore: number;
  orgRiskLevel: RiskLevel;
  highRiskCount: number;
  employeeRisks: EmployeeRiskBreakdown[];
  departmentRisks: DepartmentRiskSummary[];
} {
  const activeEmployees = params.users.filter(
    (u) => u.role === "EMPLOYEE" && u.isActive
  );

  const assignmentsByUser = new Map<string, AssignmentDoc[]>();
  for (const a of params.assignments) {
    const arr = assignmentsByUser.get(a.userId) || [];
    arr.push(a);
    assignmentsByUser.set(a.userId, arr);
  }

  const phishingByUser = new Map<string, PhishingTargetDoc[]>();
  for (const t of params.phishingTargets) {
    const arr = phishingByUser.get(t.userId) || [];
    arr.push(t);
    phishingByUser.set(t.userId, arr);
  }

  const employeeRisks = activeEmployees
    .map((u) =>
      calculateEmployeeRisk(
        u,
        assignmentsByUser.get(u.id) || [],
        phishingByUser.get(u.id) || []
      )
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.phishingClicks - a.phishingClicks ||
        a.name.localeCompare(b.name)
    );

  const orgRiskScore =
    employeeRisks.length > 0
      ? Math.round(
          employeeRisks.reduce((sum, e) => sum + e.score, 0) /
            employeeRisks.length
        )
      : 0;

  const highRiskCount = employeeRisks.filter((e) => e.level === "HIGH").length;

  const deptMap = new Map<
    string,
    {
      employees: EmployeeRiskBreakdown[];
      totalAssignments: number;
      completedAssignments: number;
    }
  >();

  for (const emp of employeeRisks) {
    const entry = deptMap.get(emp.department) || {
      employees: [],
      totalAssignments: 0,
      completedAssignments: 0,
    };
    entry.employees.push(emp);
    const userAssigns = assignmentsByUser.get(emp.userId) || [];
    entry.totalAssignments += userAssigns.length;
    entry.completedAssignments += userAssigns.filter(
      (a) => a.status === "COMPLETED"
    ).length;
    deptMap.set(emp.department, entry);
  }

  const departmentRisks: DepartmentRiskSummary[] = Array.from(deptMap.entries())
    .map(([department, val]) => {
      const avgRiskScore =
        val.employees.length > 0
          ? Math.round(
              val.employees.reduce((s, e) => s + e.score, 0) /
                val.employees.length
            )
          : 0;
      const highRiskInDept = val.employees.filter(
        (e) => e.level === "HIGH"
      ).length;
      const phishingClicks = val.employees.reduce(
        (s, e) => s + e.phishingClicks,
        0
      );
      const completionRate =
        val.totalAssignments > 0
          ? Math.round((val.completedAssignments / val.totalAssignments) * 100)
          : 0;

      return {
        department,
        employeeCount: val.employees.length,
        avgRiskScore,
        level: getRiskLevel(avgRiskScore),
        highRiskCount: highRiskInDept,
        phishingClicks,
        totalAssignments: val.totalAssignments,
        completedAssignments: val.completedAssignments,
        completionRate,
      };
    })
    .sort((a, b) => b.avgRiskScore - a.avgRiskScore);

  return {
    orgRiskScore,
    orgRiskLevel: getRiskLevel(orgRiskScore),
    highRiskCount,
    employeeRisks,
    departmentRisks,
  };
}
