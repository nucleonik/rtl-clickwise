import nodemailer from "nodemailer";
import {
  createEmailLog,
  getAutomationSettings,
  getPhishingCampaignById,
  getPhishingSenderById,
  listAssignments,
  listPhishingTargets,
  listTrainings,
  listUsers,
  saveAutomationSettings,
  updateAssignment,
  updatePhishingCampaign,
  updatePhishingTarget,
} from "./store";
import { decryptSecret } from "./crypto";
import { getAppUrl, sendTrainingAssignedEmail } from "./email";
import { renderSimulatedEmail } from "./email-html";

export interface ReminderRunSummary {
  enabled: boolean;
  checked: number;
  sent: number;
  skipped: number;
  milestonesTriggered: Array<{
    assignmentId: string;
    email: string;
    trainingTitle: string;
    milestoneDays: number;
  }>;
}

export interface DripRunSummary {
  checked: number;
  sent: number;
  failed: number;
  remainingScheduled: number;
}

/**
 * Checks all incomplete training assignments with a due date and sends
 * automatic reminder emails at configured milestones (default: 30, 15, 7, 3 days before due).
 * Strictly idempotent via `assignment.remindersSent`.
 */
export async function runDueTrainingReminders(): Promise<ReminderRunSummary> {
  const settings = await getAutomationSettings();
  if (!settings.autoRemindersEnabled) {
    return {
      enabled: false,
      checked: 0,
      sent: 0,
      skipped: 0,
      milestonesTriggered: [],
    };
  }

  // Sort thresholds ascending (e.g. [3, 7, 15, 30]) so we match the tightest applicable bucket
  const sortedThresholds = [...settings.reminderDays]
    .filter((d) => Number.isFinite(d) && d > 0)
    .sort((a, b) => a - b);

  if (sortedThresholds.length === 0) {
    return {
      enabled: true,
      checked: 0,
      sent: 0,
      skipped: 0,
      milestonesTriggered: [],
    };
  }

  const [assignments, users, trainings] = await Promise.all([
    listAssignments(),
    listUsers(),
    listTrainings(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const trainingMap = new Map(trainings.map((t) => [t.id, t]));
  const nowMs = Date.now();
  const appUrl = getAppUrl();

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  const milestonesTriggered: ReminderRunSummary["milestonesTriggered"] = [];

  for (const a of assignments) {
    if (a.status === "COMPLETED" || !a.dueDate) continue;
    const user = userMap.get(a.userId);
    const training = trainingMap.get(a.trainingId);
    if (!user || !user.isActive || !training) continue;

    checked++;
    const dueMs = Date.parse(a.dueDate);
    if (!Number.isFinite(dueMs)) continue;

    const daysUntilDue = Math.ceil((dueMs - nowMs) / 86_400_000);
    // Only send upcoming due-in-N-days reminders (0..maxThreshold)
    if (daysUntilDue < 0) {
      skipped++;
      continue;
    }

    // Find the smallest threshold >= daysUntilDue (e.g. due in 2 days -> 3-day milestone; due in 6 days -> 7-day milestone)
    const matchedThreshold = sortedThresholds.find((t) => daysUntilDue <= t);
    if (!matchedThreshold) {
      skipped++;
      continue;
    }

    const alreadySent = Array.isArray(a.remindersSent) ? a.remindersSent : [];
    if (alreadySent.includes(matchedThreshold)) {
      skipped++;
      continue;
    }

    const res = await sendTrainingAssignedEmail({
      to: user.email,
      employeeName: user.name,
      trainingTitle: training.title,
      dueDate: new Date(a.dueDate),
      trainingUrl: `${appUrl}/trainings/${a.id}`,
      isReminder: true,
    });

    if (res.ok) {
      const nextSent = Array.from(
        new Set([...alreadySent, matchedThreshold])
      ).sort((x, y) => y - x);
      await updateAssignment(a.id, { remindersSent: nextSent });
      sent++;
      milestonesTriggered.push({
        assignmentId: a.id,
        email: user.email,
        trainingTitle: training.title,
        milestoneDays: matchedThreshold,
      });
    }
  }

  await saveAutomationSettings({
    lastReminderRunAt: new Date().toISOString(),
    lastReminderCount: sent,
  });

  return {
    enabled: true,
    checked,
    sent,
    skipped,
    milestonesTriggered,
  };
}

/**
 * Dispatches any scheduled drip phishing targets whose `scheduledSendAt <= now`.
 */
export async function runScheduledDripPhishing(): Promise<DripRunSummary> {
  const allTargets = await listPhishingTargets();
  const nowIso = new Date().toISOString();

  const scheduledAll = allTargets.filter(
    (t) => t.deliveryStatus === "SCHEDULED"
  );
  const dueTargets = scheduledAll.filter(
    (t) => !t.scheduledSendAt || t.scheduledSendAt <= nowIso
  );

  if (dueTargets.length === 0) {
    await saveAutomationSettings({
      lastDripRunAt: nowIso,
      lastDripSentCount: 0,
    });
    return {
      checked: scheduledAll.length,
      sent: 0,
      failed: 0,
      remainingScheduled: scheduledAll.length,
    };
  }

  const appUrl = getAppUrl();
  const byCampaign = new Map<string, typeof dueTargets>();
  for (const t of dueTargets) {
    const arr = byCampaign.get(t.campaignId) || [];
    arr.push(t);
    byCampaign.set(t.campaignId, arr);
  }

  let totalSent = 0;
  let totalFailed = 0;

  for (const [campaignId, targets] of byCampaign.entries()) {
    const campaign = await getPhishingCampaignById(campaignId);
    if (!campaign) continue;
    const sender = await getPhishingSenderById(campaign.senderId);
    if (!sender) continue;

    const smtpPass = decryptSecret(sender.encryptedPass);
    const transporter = nodemailer.createTransport({
      host: sender.smtpHost,
      port: sender.smtpPort,
      secure: sender.smtpSecure,
      auth: { user: sender.email, pass: smtpPass },
      connectionTimeout: 10000,
    });

    let campSentDelta = 0;
    let campFailDelta = 0;

    for (const target of targets) {
      const clickUrl = `${appUrl}/p/${target.id}`;
      const pixelUrl = `${appUrl}/api/p/o/${target.id}`;
      const { html, text, attachments } = renderSimulatedEmail({
        bodyText: buildSimulationBody(
          campaign.bodyText,
          campaign.simulationType,
          campaign.attachmentName
        ),
        employeeName: target.employeeName,
        clickUrl,
        linkLabel: campaign.linkLabel,
        pixelUrl,
        convertDataImagesToCid: true,
      });

      let deliveryStatus: "SENT" | "FAILED" = "SENT";
      let deliveryError: string | null = null;

      try {
        await transporter.sendMail({
          from: `${sender.fromName} <${sender.email}>`,
          to: target.employeeEmail,
          subject: campaign.subject.replace(
            /\{\{EMPLOYEE_NAME\}\}/g,
            target.employeeName
          ),
          html,
          text,
          attachments: attachments.length > 0 ? attachments : undefined,
        });
        totalSent++;
        campSentDelta++;
      } catch (err) {
        deliveryStatus = "FAILED";
        deliveryError =
          err instanceof Error ? err.message : "Failed to send scheduled email";
        totalFailed++;
        campFailDelta++;
      }

      await updatePhishingTarget(target.id, {
        deliveryStatus,
        deliveryError,
        sentAt: new Date().toISOString(),
      });

      await createEmailLog({
        recipient: target.employeeEmail,
        subject: `[Phishing Sim · Drip] ${campaign.subject}`,
        type: "PHISHING_SIM",
        status: deliveryStatus,
        preview: clickUrl,
        error: deliveryError,
      });
    }

    const prevScheduled = campaign.totalScheduled || 0;
    await updatePhishingCampaign(campaign.id, {
      totalSent: (campaign.totalSent || 0) + campSentDelta,
      totalFailed: (campaign.totalFailed || 0) + campFailDelta,
      totalScheduled: Math.max(0, prevScheduled - (campSentDelta + campFailDelta)),
    });
  }

  const remainingScheduled = Math.max(
    0,
    scheduledAll.length - (totalSent + totalFailed)
  );

  await saveAutomationSettings({
    lastDripRunAt: new Date().toISOString(),
    lastDripSentCount: totalSent,
  });

  return {
    checked: scheduledAll.length,
    sent: totalSent,
    failed: totalFailed,
    remainingScheduled,
  };
}

/**
 * Helper to inject a harmless simulated document card for ATTACHMENT simulations
 * without attaching any risky binaries or scripts.
 */
export function buildSimulationBody(
  bodyText: string,
  simulationType?: string,
  attachmentName?: string | null
): string {
  if (simulationType !== "ATTACHMENT") return bodyText;
  const filename = (attachmentName || "Q1_Confidential_Review.pdf").trim();
  const safeName = filename.replace(/[<>&"]/g, "");
  const card = `<div style="margin:16px 0;padding:12px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;"><div style="font-size:12px;color:#64748b;">Attached Document Preview</div><div style="font-size:14px;font-weight:600;color:#0f172a;margin-top:2px;">${safeName}</div><div style="margin-top:8px;">{{PHISHING_LINK}}</div></div>`;
  if (bodyText.includes("{{PHISHING_LINK}}")) {
    return bodyText.replace("{{PHISHING_LINK}}", card);
  }
  return `${bodyText}${card}`;
}
