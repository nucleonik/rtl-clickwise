import { listPolicies, listPolicyAcks, listUsers } from "@/lib/store";
import {
  PoliciesManagerClient,
  type PolicySummaryView,
} from "@/components/admin/PoliciesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminPoliciesPage() {
  const [policies, acks, users] = await Promise.all([
    listPolicies(),
    listPolicyAcks(),
    listUsers(),
  ]);

  const activeEmployeeCount = users.filter(
    (u) => u.role === "EMPLOYEE" && u.isActive
  ).length;

  const summaries: PolicySummaryView[] = policies.map((p) => {
    const currentAcks = acks
      .filter((a) => a.policyId === p.id && a.policyVersion === p.version)
      .map((a) => ({
        id: a.id,
        userId: a.userId,
        employeeName: a.employeeName,
        employeeEmail: a.employeeEmail,
        department: a.department,
        policyVersion: a.policyVersion,
        signatureName: a.signatureName,
        acknowledgedAt: a.acknowledgedAt,
        ipAddress: a.ipAddress,
      }));

    const rate =
      activeEmployeeCount > 0
        ? Math.min(
            100,
            Math.round((currentAcks.length / activeEmployeeCount) * 100)
          )
        : 0;

    return {
      id: p.id,
      title: p.title,
      category: p.category,
      version: p.version,
      summary: p.summary,
      content: p.content,
      status: p.status,
      dueDate: p.dueDate,
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt,
      signedCount: currentAcks.length,
      totalEmployees: activeEmployeeCount,
      complianceRate: rate,
      acknowledgments: currentAcks,
    };
  });

  return (
    <PoliciesManagerClient
      initialPolicies={summaries}
      totalEmployees={activeEmployeeCount}
    />
  );
}
