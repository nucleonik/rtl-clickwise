import {
  listPhishingCampaigns,
  listPhishingReports,
  listPhishingSenders,
  listPhishingTargets,
  listTrainings,
  listUsers,
} from "@/lib/store";
import { computeCampaignStats } from "@/lib/phishing-score";
import {
  PhishingManagerClient,
  PhishingCampaignSummary,
  PhishingSenderView,
} from "@/components/admin/PhishingManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminPhishingPage() {
  const [senders, campaigns, targets, trainings, users, reports] =
    await Promise.all([
      listPhishingSenders(),
      listPhishingCampaigns(),
      listPhishingTargets(),
      listTrainings(),
      listUsers(),
      listPhishingReports(100),
    ]);

  const overallStats = computeCampaignStats(targets);

  const targetsByCampaign = new Map<string, typeof targets>();
  for (const t of targets) {
    const arr = targetsByCampaign.get(t.campaignId) || [];
    arr.push(t);
    targetsByCampaign.set(t.campaignId, arr);
  }

  const campaignSummaries: PhishingCampaignSummary[] = campaigns.map((c) => {
    const cTargets = targetsByCampaign.get(c.id) || [];
    const stats = computeCampaignStats(cTargets);

    return {
      id: c.id,
      name: c.name,
      senderLabel: c.senderLabel,
      senderEmail: c.senderEmail,
      senderFromName: c.senderFromName,
      subject: c.subject,
      simulationType: c.simulationType || "LINK",
      attachmentName: c.attachmentName || null,
      dripDays: c.dripDays || 0,
      remedialTrainingId: c.remedialTrainingId,
      remedialTrainingTitle: c.remedialTrainingTitle,
      remedialDueDays: c.remedialDueDays,
      totalTargeted: c.totalTargeted,
      totalSent: c.totalSent,
      totalFailed: c.totalFailed,
      sentAt: c.sentAt,
      stats,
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
      initialCampaigns={campaignSummaries}
      initialOverallStats={overallStats}
      initialReports={reports}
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
