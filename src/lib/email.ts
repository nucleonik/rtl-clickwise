import nodemailer from "nodemailer";
import { createEmailLog, getSystemEmailSettings } from "./store";
import { decryptSecret } from "./crypto";

export type EmailType =
  | "INVITE"
  | "TRAINING_ASSIGNED"
  | "REMINDER"
  | "PASSWORD_RESET"
  | "TEST";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  type: EmailType;
  preview?: string;
}

export function getAppUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function getOrgName(): string {
  const raw = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
  return raw.replace(/RTL\s*ClickWise/gi, "RTL Shield");
}

export async function sendEmail(input: SendEmailInput): Promise<{
  ok: boolean;
  status: "SENT" | "FAILED" | "LOGGED_DEV";
  error?: string;
}> {
  // 1. Prefer Admin-configured System Email Settings stored in Firestore
  const savedSmtp = await getSystemEmailSettings().catch(() => null);

  if (savedSmtp) {
    const cleanFromName = savedSmtp.fromName.replace(
      /RTL\s*ClickWise/gi,
      "RTL Shield"
    );
    const from = `${cleanFromName} <${savedSmtp.email}>`;
    try {
      const pass = decryptSecret(savedSmtp.encryptedPass);
      const transporter = nodemailer.createTransport({
        host: savedSmtp.smtpHost,
        port: savedSmtp.smtpPort,
        secure: savedSmtp.smtpSecure,
        auth: { user: savedSmtp.email, pass },
        connectionTimeout: 10000,
      });

      await transporter.sendMail({
        from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      });

      await createEmailLog({
        recipient: input.to,
        subject: input.subject,
        type: input.type,
        status: "SENT",
        preview: input.preview || null,
        error: null,
      });
      return { ok: true, status: "SENT" };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown SMTP error";
      console.error(`[Email Error] Failed sending to ${input.to}:`, message);
      await createEmailLog({
        recipient: input.to,
        subject: input.subject,
        type: input.type,
        status: "FAILED",
        preview: input.preview || null,
        error: message,
      });
      return { ok: false, status: "FAILED", error: message };
    }
  }

  // 2. Fallback to environment variables
  const provider = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  const rawFrom =
    process.env.EMAIL_FROM || `${getOrgName()} <security@company.com>`;
  const from = rawFrom.replace(/RTL\s*ClickWise/gi, "RTL Shield");

  try {
    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        throw new Error("RESEND_API_KEY is missing in environment variables.");
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Resend API error (${res.status}): ${errBody}`);
      }

      await createEmailLog({
        recipient: input.to,
        subject: input.subject,
        type: input.type,
        status: "SENT",
        preview: input.preview || null,
        error: null,
      });
      return { ok: true, status: "SENT" };
    }

    if (provider === "smtp") {
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT || 587);
      const secure = process.env.SMTP_SECURE === "true";
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;

      if (!host || !user || !pass) {
        throw new Error(
          "SMTP_HOST, SMTP_USER, and SMTP_PASS must be configured for SMTP mode."
        );
      }

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });

      await transporter.sendMail({
        from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      });

      await createEmailLog({
        recipient: input.to,
        subject: input.subject,
        type: input.type,
        status: "SENT",
        preview: input.preview || null,
        error: null,
      });
      return { ok: true, status: "SENT" };
    }

    // Default: console / dev mode — prints clearly and persists to EmailLog
    console.log("\n================ [DEV EMAIL OUTBOX] ================");
    console.log(`To:      ${input.to}`);
    console.log(`Subject: ${input.subject}`);
    console.log(`Type:    ${input.type}`);
    if (input.preview) console.log(`Action:  ${input.preview}`);
    console.log(input.text);
    console.log("====================================================\n");

    await createEmailLog({
      recipient: input.to,
      subject: input.subject,
      type: input.type,
      status: "LOGGED_DEV",
      preview: input.preview || null,
      error: null,
    });
    return { ok: true, status: "LOGGED_DEV" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error(`[Email Error] Failed sending to ${input.to}:`, message);
    await createEmailLog({
      recipient: input.to,
      subject: input.subject,
      type: input.type,
      status: "FAILED",
      preview: input.preview || null,
      error: message,
    });
    return { ok: false, status: "FAILED", error: message };
  }
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  const org = getOrgName();
  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:32px 16px; color:#0f172a;">
    <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden;">
      <div style="background:#0f172a; color:#ffffff; padding:20px 28px;">
        <div style="font-size:13px; text-transform:uppercase; letter-spacing:0.08em; color:#38bdf8; font-weight:600;">${org}</div>
        <h1 style="margin:6px 0 0; font-size:20px; font-weight:700;">${title}</h1>
      </div>
      <div style="padding:28px; font-size:15px; line-height:1.6;">
        ${bodyHtml}
      </div>
      <div style="background:#f1f5f9; padding:16px 28px; font-size:12px; color:#64748b;">
        This is an automated message from ${org}. Please do not share personal access links.
      </div>
    </div>
  </div>`;
}

export async function sendInviteEmail(params: {
  to: string;
  name?: string | null;
  inviteUrl: string;
  expiresAt: Date;
}) {
  const org = getOrgName();
  const greeting = params.name ? `Hi ${params.name},` : "Hello,";
  const expiryStr = params.expiresAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const html = wrapEmailLayout(
    "You're Invited to Join Security Awareness Training",
    `
      <p>${greeting}</p>
      <p>You have been invited to create your employee account on <strong>${org}</strong>.</p>
      <p>Click the button below to complete your registration and access your security awareness dashboard:</p>
      <p style="margin:24px 0;">
        <a href="${params.inviteUrl}" style="display:inline-block; background:#2563eb; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Accept Invitation &amp; Sign Up</a>
      </p>
      <p style="font-size:13px; color:#475569;">Or copy this link into your browser:<br/><a href="${params.inviteUrl}">${params.inviteUrl}</a></p>
      <p style="font-size:13px; color:#64748b;">This invitation expires on <strong>${expiryStr}</strong>.</p>
    `
  );

  const text = `${greeting}\n\nYou have been invited to join ${org}.\nSign up here: ${params.inviteUrl}\nExpires: ${expiryStr}`;

  return sendEmail({
    to: params.to,
    subject: `Invitation: Join ${org}`,
    html,
    text,
    type: "INVITE",
    preview: params.inviteUrl,
  });
}

export async function sendTrainingAssignedEmail(params: {
  to: string;
  employeeName: string;
  trainingTitle: string;
  dueDate: Date | null;
  trainingUrl: string;
  isReminder?: boolean;
}) {
  const org = getOrgName();
  const dueText = params.dueDate
    ? params.dueDate.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "As soon as possible";

  const heading = params.isReminder
    ? `Reminder: Complete Your Security Training`
    : `New Security Training Assigned`;

  const subject = params.isReminder
    ? `[Reminder] Action Required: ${params.trainingTitle}`
    : `Action Required: New Training — ${params.trainingTitle}`;

  const html = wrapEmailLayout(
    heading,
    `
      <p>Hi ${params.employeeName},</p>
      <p>${
        params.isReminder
          ? "This is a friendly reminder to complete your assigned security awareness training:"
          : "A new mandatory security awareness training module has been published for you:"
      }</p>
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:16px; margin:16px 0;">
        <div style="font-weight:700; font-size:16px; color:#0f172a;">${params.trainingTitle}</div>
        <div style="font-size:13px; color:#475569; margin-top:4px;">Due Date: <strong>${dueText}</strong></div>
      </div>
      <p>Please watch the full video module and pass the short multiple-choice knowledge check to record your completion.</p>
      <p style="margin:24px 0;">
        <a href="${params.trainingUrl}" style="display:inline-block; background:#2563eb; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Start Training Now</a>
      </p>
    `
  );

  const text = `Hi ${params.employeeName},\n\n${heading}: ${params.trainingTitle}\nDue Date: ${dueText}\nOpen training: ${params.trainingUrl}\n\n— ${org}`;

  return sendEmail({
    to: params.to,
    subject,
    html,
    text,
    type: params.isReminder ? "REMINDER" : "TRAINING_ASSIGNED",
    preview: params.trainingUrl,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
  expiresAt: Date;
}) {
  const org = getOrgName();
  const expiryStr = params.expiresAt.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const html = wrapEmailLayout(
    "Reset Your Account Password",
    `
      <p>Hi ${params.name},</p>
      <p>Your security administrator has sent you a password reset link for your <strong>${org}</strong> account.</p>
      <p>Click the button below to choose a new password:</p>
      <p style="margin:24px 0;">
        <a href="${params.resetUrl}" style="display:inline-block; background:#2563eb; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Reset Password</a>
      </p>
      <p style="font-size:13px; color:#475569;">Or copy this link into your browser:<br/><a href="${params.resetUrl}">${params.resetUrl}</a></p>
      <p style="font-size:13px; color:#64748b;">This link is single-use and expires on <strong>${expiryStr}</strong>. If you did not ask your administrator for a password reset, please notify IT Security immediately.</p>
    `
  );

  const text = `Hi ${params.name},\n\nYour security administrator sent you a password reset link for ${org}.\nReset your password here: ${params.resetUrl}\nExpires: ${expiryStr}`;

  return sendEmail({
    to: params.to,
    subject: `Password Reset Link — ${org}`,
    html,
    text,
    type: "PASSWORD_RESET",
    preview: params.resetUrl,
  });
}
