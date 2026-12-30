import {
  listAssignments,
  listInvitations,
  listPhishingTargets,
  listUsers,
} from "@/lib/store";
import { calculateEmployeeRisk } from "@/lib/risk";
import { isOverdue } from "@/lib/utils";
import {
  EmployeesManagerClient,
  EmployeeSummaryRow,
  InvitationRow,
} from "@/components/admin/EmployeesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminEmployeesPage() {
  const nowIso = new Date().toISOString();
  const [users, invitations, allAssignments, phishingTargets] =
    await Promise.all([
      listUsers(),
      listInvitations(100),
      listAssignments(),
      listPhishingTargets(),
    ]);

  const byUser = new Map<string, typeof allAssignments>();
  for (const a of allAssignments) {
    const arr = byUser.get(a.userId) || [];
    arr.push(a);
    byUser.set(a.userId, arr);
  }

  const phishByUser = new Map<string, typeof phishingTargets>();
  for (const t of phishingTargets) {
    const arr = phishByUser.get(t.userId) || [];
    arr.push(t);
    phishByUser.set(t.userId, arr);
  }

  const userRows: EmployeeSummaryRow[] = users.map((u) => {
    const assignments = byUser.get(u.id) || [];
    const assigned = assignments.length;
    const completed = assignments.filter(
      (a) => a.status === "COMPLETED"
    ).length;
    const overdue = assignments.filter((a) =>
      isOverdue(a.status, a.dueDate)
    ).length;
    const scored = assignments.filter(
      (a) => typeof a.bestScorePercent === "number"
    );
    const avgScore =
      scored.length > 0
        ? Math.round(
            scored.reduce((s, a) => s + (a.bestScorePercent || 0), 0) /
              scored.length
          )
        : null;

    const risk =
      u.role === "EMPLOYEE"
        ? calculateEmployeeRisk(u, assignments, phishByUser.get(u.id) || [])
        : null;

    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      department: u.department || "Unassigned",
      isActive: u.isActive,
      createdAt: u.createdAt,
      riskScore: risk ? risk.score : null,
      riskLevel: risk ? risk.level : null,
      stats: {
        assigned,
        completed,
        pending: assigned - completed,
        overdue,
        avgScore,
      },
    };
  });

  const inviteRows: InvitationRow[] = invitations.map((i) => ({
    id: i.id,
    email: i.email,
    name: i.name,
    department: i.department,
    role: i.role,
    status: i.status === "PENDING" && i.expiresAt < nowIso ? "EXPIRED" : i.status,
    inviteUrl: i.inviteUrl,
    expiresAt: i.expiresAt,
    createdAt: i.createdAt,
  }));

  return (
    <EmployeesManagerClient
      initialUsers={userRows}
      initialInvites={inviteRows}
    />
  );
}
