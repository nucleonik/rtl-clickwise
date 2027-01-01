import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";
import {
  createEmailLog,
  createPhishingCampaign,
  createPhishingTarget,
  getPhishingSenderById,
  getTrainingById,
  listPhishingCampaigns,
  listPhishingReports,
  listPhishingTargets,
  listUsers,
  updatePhishingCampaign,
} from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { getAppUrl } from "@/lib/email";
import { computeCampaignStats } from "@/lib/phishing-score";
import {
  isHtmlContent,
  renderSimulatedEmail,
  sanitizeEmailHtml,
  stripHtmlToPlainText,
} from "@/lib/email-html";
import { buildSimulationBody } from "@/lib/automation";

const launchCampaignSchema = z.object({
  name: z.string().trim().min(2, "Campaign name is required.").max(150),
  senderId: z.string().min(1, "Please select a demo sender account."),
  subject: z.string().trim().min(2, "Email subject is required.").max(250),
  bodyText: z
    .string()
    .trim()
    .max(500000, "Email body (including embedded images) is too large.")
    .refine(
      (val) => stripHtmlToPlainText(val).length >= 10,
      "Email body must contain at least 10 characters of text."
    ),
  linkLabel: z.string().trim().min(2).max(120).default("Review & Verify Now"),
  simulationType: z
    .enum(["LINK", "CREDENTIAL_CHECK", "ATTACHMENT"])
    .default("LINK"),
  attachmentName: z.string().trim().max(120).optional().nullable(),
  dripDays: z.coerce.number().int().min(0).max(14).default(0),
  teachableTitle: z
    .string()
    .trim()
    .min(3)
    .max(200)
    .default("This was a simulated phishing test"),
  teachableMessage: z
    .string()
    .trim()
    .min(10)
    .max(2000)
    .default(
      "No harm was done and no personal data was collected. This test was sent by your organization's security team via RTL Shield to help everyone spot real phishing attacks."
    ),
  redFlags: z
    .array(z.string().trim().min(2).max(300))
    .default([
      "Check the actual sender email address — external or unfamiliar domains are a major red flag.",
      "Be cautious of urgent deadlines, threats of account lockout, or unexpected requests.",
      "Hover over links before clicking to inspect the real destination domain.",
    ]),
  audience: z
    .enum(["ALL_EMPLOYEES", "DEPARTMENTS", "SPECIFIC_USERS"])
    .default("ALL_EMPLOYEES"),
  departments: z.array(z.string()).optional(),
  userIds: z.array(z.string()).optional(),
  remedialTrainingId: z.string().optional().nullable(),
  remedialDueDays: z.coerce.number().int().min(1).max(90).default(7),
  sendRemedialEmail: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();
    const [campaigns, targets, reports] = await Promise.all([
      listPhishingCampaigns(),
      listPhishingTargets(),
      listPhishingReports(100),
    ]);

    const targetsByCampaign = new Map<string, typeof targets>();
    for (const t of targets) {
      const arr = targetsByCampaign.get(t.campaignId) || [];
      arr.push(t);
      targetsByCampaign.set(t.campaignId, arr);
    }

    const formatted = campaigns.map((c) => {
      const cTargets = targetsByCampaign.get(c.id) || [];
      const stats = computeCampaignStats(cTargets);

      return {
        ...c,
        stats,
      };
    });

    return NextResponse.json({ campaigns: formatted, reports });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/admin/phishing/campaigns error:", err);
    return NextResponse.json(
      { error: "Failed to load phishing campaigns." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = launchCampaignSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid campaign details." },
        { status: 400 }
      );
    }

    const sender = await getPhishingSenderById(parsed.data.senderId);
    if (!sender) {
      return NextResponse.json(
        { error: "Selected demo sender account was not found." },
        { status: 404 }
      );
    }

    let remedialTrainingTitle: string | null = null;
    const remedialTrainingId = parsed.data.remedialTrainingId || null;
    if (remedialTrainingId) {
      const training = await getTrainingById(remedialTrainingId);
      if (!training) {
        return NextResponse.json(
          { error: "Selected remedial training module was not found." },
          { status: 404 }
        );
      }
      remedialTrainingTitle = training.title;
    }

    // Resolve target active registered employees ONLY (strict internal safety scope)
    const allUsers = await listUsers();
    const activeUsers = allUsers.filter((u) => u.isActive);
    let targetUsers = activeUsers;

    if (parsed.data.audience === "ALL_EMPLOYEES") {
      targetUsers = activeUsers.filter((u) => u.role === "EMPLOYEE");
    } else if (
      parsed.data.audience === "DEPARTMENTS" &&
      parsed.data.departments?.length
    ) {
      const deptSet = new Set(parsed.data.departments);
      targetUsers = activeUsers.filter(
        (u) => u.role === "EMPLOYEE" && u.department && deptSet.has(u.department)
      );
    } else if (
      parsed.data.audience === "SPECIFIC_USERS" &&
      parsed.data.userIds?.length
    ) {
      const idSet = new Set(parsed.data.userIds);
      targetUsers = activeUsers.filter((u) => idSet.has(u.id));
    } else {
      targetUsers = [];
    }

    if (targetUsers.length === 0) {
      return NextResponse.json(
        {
          error:
            "No active target employees matched your audience selection. Invite or select at least one employee.",
        },
        { status: 400 }
      );
    }

    const smtpPass = decryptSecret(sender.encryptedPass);
    const transporter = nodemailer.createTransport({
      host: sender.smtpHost,
      port: sender.smtpPort,
      secure: sender.smtpSecure,
      auth: { user: sender.email, pass: smtpPass },
      connectionTimeout: 10000,
    });

    const sanitizedBodyText = isHtmlContent(parsed.data.bodyText)
      ? sanitizeEmailHtml(parsed.data.bodyText)
      : parsed.data.bodyText;

    const dripDays = parsed.data.dripDays || 0;
    const simulationType = parsed.data.simulationType || "LINK";
    const attachmentName =
      simulationType === "ATTACHMENT"
        ? parsed.data.attachmentName?.trim() || "Q1_Confidential_Review.pdf"
        : null;

    const sentAtIso = new Date().toISOString();
    const campaign = await createPhishingCampaign({
      name: parsed.data.name,
      senderId: sender.id,
      senderLabel: sender.label,
      senderEmail: sender.email,
      senderFromName: sender.fromName,
      subject: parsed.data.subject,
      bodyText: sanitizedBodyText,
      linkLabel: parsed.data.linkLabel,
      simulationType,
      attachmentName,
      dripDays,
      teachableTitle: parsed.data.teachableTitle,
      teachableMessage: parsed.data.teachableMessage,
      redFlags: parsed.data.redFlags.filter((r) => r.trim().length > 0),
      remedialTrainingId,
      remedialTrainingTitle,
      remedialDueDays: parsed.data.remedialDueDays,
      sendRemedialEmail: parsed.data.sendRemedialEmail,
      totalTargeted: targetUsers.length,
      totalSent: 0,
      totalScheduled: 0,
      totalFailed: 0,
      createdById: admin.id,
      sentAt: sentAtIso,
    });

    const appUrl = getAppUrl();
    let totalSent = 0;
    let totalScheduled = 0;
    let totalFailed = 0;
    const nowMs = Date.now();

    // Shuffle target order when drip spreading so coworkers in the same dept get staggered windows
    const orderedTargets =
      dripDays > 0
        ? [...targetUsers].sort(() => Math.random() - 0.5)
        : targetUsers;

    for (let idx = 0; idx < orderedTargets.length; idx++) {
      const emp = orderedTargets[idx];
      const token = crypto.randomBytes(16).toString("hex");
      const clickUrl = `${appUrl}/p/${token}`;
      const pixelUrl = `${appUrl}/api/p/o/${token}`;

      // When dripDays > 0, send the first target immediately (if > 1) and stagger the rest across dripDays
      const isDelayedDrip = dripDays > 0 && idx > 0;
      if (isDelayedDrip) {
        const windowMs = dripDays * 86_400_000;
        const slotFraction = idx / Math.max(1, orderedTargets.length);
        const jitterMs = Math.floor(Math.random() * Math.min(3_600_000, windowMs * 0.15));
        const scheduledMs = Math.min(
          nowMs + windowMs,
          nowMs + Math.round(slotFraction * windowMs) + jitterMs
        );
        const scheduledIso = new Date(scheduledMs).toISOString();

        await createPhishingTarget({
          id: token,
          campaignId: campaign.id,
          userId: emp.id,
          employeeName: emp.name,
          employeeEmail: emp.email,
          department: emp.department || "Unassigned",
          deliveryStatus: "SCHEDULED",
          deliveryError: null,
          scheduledSendAt: scheduledIso,
          sentAt: scheduledIso,
          openedAt: null,
          openCount: 0,
          clickedAt: null,
          clickCount: 0,
          submittedAt: null,
          reportedAt: null,
          reportedBonusPoints: 0,
          lastUserAgent: null,
          remedialAssignmentId: null,
          remedialAssignedAt: null,
        });
        totalScheduled++;
        continue;
      }

      const emailSourceBody = buildSimulationBody(
        sanitizedBodyText,
        simulationType,
        attachmentName
      );

      const { html, text, attachments } = renderSimulatedEmail({
        bodyText: emailSourceBody,
        employeeName: emp.name,
        clickUrl,
        linkLabel: parsed.data.linkLabel,
        pixelUrl,
        convertDataImagesToCid: true,
      });

      let deliveryStatus: "SENT" | "FAILED" = "SENT";
      let deliveryError: string | null = null;

      try {
        await transporter.sendMail({
          from: `${sender.fromName} <${sender.email}>`,
          to: emp.email,
          subject: parsed.data.subject.replace(
            /\{\{EMPLOYEE_NAME\}\}/g,
            emp.name
          ),
          html,
          text,
          attachments: attachments.length > 0 ? attachments : undefined,
        });
        totalSent++;
      } catch (sendErr) {
        deliveryStatus = "FAILED";
        deliveryError =
          sendErr instanceof Error ? sendErr.message : "Failed to send email";
        totalFailed++;
      }

      await createPhishingTarget({
        id: token,
        campaignId: campaign.id,
        userId: emp.id,
        employeeName: emp.name,
        employeeEmail: emp.email,
        department: emp.department || "Unassigned",
        deliveryStatus,
        deliveryError,
        scheduledSendAt: null,
        sentAt: new Date().toISOString(),
        openedAt: null,
        openCount: 0,
        clickedAt: null,
        clickCount: 0,
        submittedAt: null,
        reportedAt: null,
        reportedBonusPoints: 0,
        lastUserAgent: null,
        remedialAssignmentId: null,
        remedialAssignedAt: null,
      });

      await createEmailLog({
        recipient: emp.email,
        subject: `[Phishing Sim] ${parsed.data.subject}`,
        type: "PHISHING_SIM",
        status: deliveryStatus,
        preview: clickUrl,
        error: deliveryError,
      });
    }

    await updatePhishingCampaign(campaign.id, {
      totalSent,
      totalScheduled,
      totalFailed,
    });

    return NextResponse.json(
      {
        ok: true,
        campaignId: campaign.id,
        totalTargeted: targetUsers.length,
        totalSent,
        totalScheduled,
        totalFailed,
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/admin/phishing/campaigns error:", err);
    return NextResponse.json(
      { error: "Failed to launch phishing simulation campaign." },
      { status: 500 }
    );
  }
}
