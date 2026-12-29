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
  listPhishingTargets,
  listUsers,
  updatePhishingCampaign,
} from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { getAppUrl } from "@/lib/email";

const launchCampaignSchema = z.object({
  name: z.string().trim().min(2, "Campaign name is required.").max(150),
  senderId: z.string().min(1, "Please select a demo sender account."),
  subject: z.string().trim().min(2, "Email subject is required.").max(250),
  bodyText: z.string().trim().min(10, "Email body is required.").max(10000),
  linkLabel: z.string().trim().min(2).max(120).default("Review & Verify Now"),
  teachableTitle: z
    .string()
    .trim()
    .min(3)
    .max(200)
    .default("Oops! That was a Simulated Phishing Test"),
  teachableMessage: z
    .string()
    .trim()
    .min(10)
    .max(2000)
    .default(
      "Don't worry — no harm was done and no personal data was collected. This test was sent by your organization's security team via RTLShield to help everyone spot real phishing attacks."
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSimulatedEmailHtml(params: {
  bodyText: string;
  employeeName: string;
  clickUrl: string;
  linkLabel: string;
  pixelUrl: string;
}): { html: string; text: string } {
  const hasPlaceholder = params.bodyText.includes("{{PHISHING_LINK}}");
  const normalizedBody = hasPlaceholder
    ? params.bodyText
    : `${params.bodyText}\n\n{{PHISHING_LINK}}`;

  const buttonHtml = `<div style="margin:20px 0;"><a href="${params.clickUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:6px;font-weight:600;font-size:14px;">${escapeHtml(
    params.linkLabel
  )}</a></div>`;

  const paragraphs = normalizedBody
    .split(/\n{2,}/)
    .map((block) => {
      const withName = block.replace(
        /\{\{EMPLOYEE_NAME\}\}/g,
        params.employeeName
      );
      if (withName.trim() === "{{PHISHING_LINK}}") {
        return buttonHtml;
      }
      const escaped = escapeHtml(withName)
        .replace(/\n/g, "<br/>")
        .replace(
          /\{\{PHISHING_LINK\}\}/g,
          `<a href="${params.clickUrl}" style="color:#2563eb;text-decoration:underline;font-weight:600;">${escapeHtml(
            params.linkLabel
          )}</a>`
        );
      return `<p style="margin:0 0 14px;line-height:1.6;">${escaped}</p>`;
    })
    .join("");

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;color:#1e293b;max-width:600px;padding:16px;">
    ${paragraphs}
    <img src="${params.pixelUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;opacity:0;" />
  </div>`;

  const text = normalizedBody
    .replace(/\{\{EMPLOYEE_NAME\}\}/g, params.employeeName)
    .replace(/\{\{PHISHING_LINK\}\}/g, `${params.linkLabel}: ${params.clickUrl}`);

  return { html, text };
}

export async function GET() {
  try {
    await requireAdmin();
    const [campaigns, targets] = await Promise.all([
      listPhishingCampaigns(),
      listPhishingTargets(),
    ]);

    const targetsByCampaign = new Map<string, typeof targets>();
    for (const t of targets) {
      const arr = targetsByCampaign.get(t.campaignId) || [];
      arr.push(t);
      targetsByCampaign.set(t.campaignId, arr);
    }

    const formatted = campaigns.map((c) => {
      const cTargets = targetsByCampaign.get(c.id) || [];
      const delivered = cTargets.filter((t) => t.deliveryStatus === "SENT");
      const clickedCount = delivered.filter((t) => Boolean(t.clickedAt)).length;
      const openedCount = delivered.filter(
        (t) => Boolean(t.openedAt) || Boolean(t.clickedAt)
      ).length;
      const safeCount = Math.max(0, delivered.length - openedCount);
      const denom = delivered.length || 1;

      return {
        ...c,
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
        targets: cTargets.sort((a, b) => {
          const rank = (t: typeof a) =>
            t.clickedAt ? 0 : t.openedAt ? 1 : 2;
          return rank(a) - rank(b) || a.employeeName.localeCompare(b.employeeName);
        }),
      };
    });

    return NextResponse.json({ campaigns: formatted });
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

    const sentAtIso = new Date().toISOString();
    const campaign = await createPhishingCampaign({
      name: parsed.data.name,
      senderId: sender.id,
      senderLabel: sender.label,
      senderEmail: sender.email,
      senderFromName: sender.fromName,
      subject: parsed.data.subject,
      bodyText: parsed.data.bodyText,
      linkLabel: parsed.data.linkLabel,
      teachableTitle: parsed.data.teachableTitle,
      teachableMessage: parsed.data.teachableMessage,
      redFlags: parsed.data.redFlags.filter((r) => r.trim().length > 0),
      remedialTrainingId,
      remedialTrainingTitle,
      remedialDueDays: parsed.data.remedialDueDays,
      sendRemedialEmail: parsed.data.sendRemedialEmail,
      totalTargeted: targetUsers.length,
      totalSent: 0,
      totalFailed: 0,
      createdById: admin.id,
      sentAt: sentAtIso,
    });

    const appUrl = getAppUrl();
    let totalSent = 0;
    let totalFailed = 0;

    for (const emp of targetUsers) {
      const token = crypto.randomBytes(16).toString("hex");
      const clickUrl = `${appUrl}/p/${token}`;
      const pixelUrl = `${appUrl}/api/p/o/${token}`;
      const { html, text } = renderSimulatedEmailHtml({
        bodyText: parsed.data.bodyText,
        employeeName: emp.name,
        clickUrl,
        linkLabel: parsed.data.linkLabel,
        pixelUrl,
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
        sentAt: new Date().toISOString(),
        openedAt: null,
        openCount: 0,
        clickedAt: null,
        clickCount: 0,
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

    await updatePhishingCampaign(campaign.id, { totalSent, totalFailed });

    return NextResponse.json(
      {
        ok: true,
        campaignId: campaign.id,
        totalTargeted: targetUsers.length,
        totalSent,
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
