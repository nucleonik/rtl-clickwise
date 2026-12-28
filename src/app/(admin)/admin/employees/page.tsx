import { prisma } from "@/lib/db";
import { isOverdue } from "@/lib/utils";
import {
  EmployeesManagerClient,
  EmployeeSummaryRow,
  InvitationRow,
} from "@/components/admin/EmployeesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminEmployeesPage() {
  const now = new Date();
  const [users, invitations] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
        assignments: {
          select: { status: true, dueDate: true, bestScorePercent: true },
        },
      },
    }),
    prisma.invitation.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        email: true,
        name: true,
        department: true,
        role: true,
        status: true,
        inviteUrl: true,
        expiresAt: true,
        createdAt: true,
      },
    }),
  ]);

  const userRows: EmployeeSummaryRow[] = users.map((u) => {
    const assigned = u.assignments.length;
    const completed = u.assignments.filter(
      (a) => a.status === "COMPLETED"
    ).length;
    const overdue = u.assignments.filter((a) =>
      isOverdue(a.status, a.dueDate)
    ).length;
    const scored = u.assignments.filter(
      (a) => typeof a.bestScorePercent === "number"
    );
    const avgScore =
      scored.length > 0
        ? Math.round(
            scored.reduce((s, a) => s + (a.bestScorePercent || 0), 0) /
              scored.length
          )
        : null;

    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      department: u.department || "Unassigned",
      isActive: u.isActive,
      createdAt: u.createdAt.toISOString(),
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
    status: i.status === "PENDING" && i.expiresAt < now ? "EXPIRED" : i.status,
    inviteUrl: i.inviteUrl,
    expiresAt: i.expiresAt.toISOString(),
    createdAt: i.createdAt.toISOString(),
  }));

  return (
    <EmployeesManagerClient
      initialUsers={userRows}
      initialInvites={inviteRows}
    />
  );
}
