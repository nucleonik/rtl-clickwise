import {
  listPhishingCampaigns,
  listPhishingSenders,
  listPhishingTargets,
  listTrainings,
  listUsers,
} from "@/lib/store";
import {
  PhishingManagerClient,
  PhishingCampaignView,
  PhishingSenderView,
} from "@/components/admin/PhishingManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminPhishingPage() {
  const [senders, campaigns, targets, trainings, users] = await Promise.all([
    listPhishingSenders(),
    listPhishingCampaigns(),
    listPhishingTargets(),
    listTrainings(),
    listUsers(),
  ]);

  const targetsByCampaign = new Map<string, typeof targets>();
  for (const t of targets) {
    const arr = targetsByCampaign.get(t.campaignId) || [];
    arr.push(t);
    targetsByCampaign.set(t.campaignId, arr);
  }

  const campaignViews: PhishingCampaignView[] = campaigns.map((c) => {
    const cTargets = targetsByCampaign.get(c.id) || [];
    const delivered = cTargets.filter((t) => t.deliveryStatus === "SENT");
    const clickedCount = delivered.filter((t) => Boolean(t.clickedAt)).length;
    const openedCount = delivered.filter(
      (t) => Boolean(t.openedAt) || Boolean(t.clickedAt)
    ).length;
    const safeCount = Math.max(0, delivered.length - openedCount);
    const denom = delivered.length || 1;

    return {
      id: c.id,
      name: c.name,
      senderLabel: c.senderLabel,
      senderEmail: c.senderEmail,
      senderFromName: c.senderFromName,
      subject: c.subject,
      remedialTrainingId: c.remedialTrainingId,
      remedialTrainingTitle: c.remedialTrainingTitle,
      remedialDueDays: c.remedialDueDays,
      totalTargeted: c.totalTargeted,
      totalSent: c.totalSent,
      totalFailed: c.totalFailed,
      sentAt: c.sentAt,
      stats: {
        deliveredCount: delivered.length,
        openedCount,
        clickedCount,
        safeCount,
        openRate:
          delivered.length > 0 ? Math.round((openedCount / denom) * 100) : 0,
        clickRate:
          delivered.length > 0 ? Math.round((clickedCount / denom) * 100) : 0,
        safeRate:
          delivered.length > 0 ? Math.round((safeCount / denom) * 100) : 0,
      },
      targets: cTargets
        .sort((a, b) => {
          const rank = (t: typeof a) => (t.clickedAt ? 0 : t.openedAt ? 1 : 2);
          return rank(a) - rank(b) || a.employeeName.localeCompare(b.employeeName);
        })
        .map((t) => ({
          id: t.id,
          employeeName: t.employeeName,
          employeeEmail: t.employeeEmail,
          department: t.department,
          deliveryStatus: t.deliveryStatus,
          deliveryError: t.deliveryError,
          sentAt: t.sentAt,
          openedAt: t.openedAt,
          openCount: t.openCount,
          clickedAt: t.clickedAt,
          clickCount: t.clickCount,
          remedialAssignmentId: t.remedialAssignmentId,
          remedialAssignedAt: t.remedialAssignedAt,
        })),
    };
  });

  const senderViews: PhishingSenderView[] = senders.map((s) => ({
    id: s.id,
    label: s.label,
    fromName: s.fromName,
    email: s.email,
    smtpHost: s.smtpHost,
    smtpPort: s.smtpPort,
    smtpSecure: s.smtpSecure,
    createdAt: s.createdAt,
  }));

  const activeEmployees = users
    .filter((u) => u.isActive && u.role === "EMPLOYEE")
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      department: u.department || "Unassigned",
    }));

  const departments = Array.from(
    new Set(activeEmployees.map((e) => e.department))
  ).sort();

  return (
    <PhishingManagerClient
      initialSenders={senderViews}
      initialCampaigns={campaignViews}
      trainings={trainings.map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        status: t.status,
      }))}
      employees={activeEmployees}
      departments={departments}
    />
  );
}
