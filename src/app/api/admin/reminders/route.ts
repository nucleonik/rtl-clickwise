import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getAppUrl, sendTrainingAssignedEmail } from "@/lib/email";

const reminderSchema = z.object({
  trainingId: z.string().optional(),
  assignmentId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = reminderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const assignments = await prisma.trainingAssignment.findMany({
      where: {
        status: { not: "COMPLETED" },
        user: { isActive: true },
        ...(parsed.data.trainingId ? { trainingId: parsed.data.trainingId } : {}),
        ...(parsed.data.assignmentId ? { id: parsed.data.assignmentId } : {}),
      },
      include: {
        user: { select: { name: true, email: true } },
        training: { select: { title: true } },
      },
    });

    const appUrl = getAppUrl();
    let sent = 0;

    for (const a of assignments) {
      const res = await sendTrainingAssignedEmail({
        to: a.user.email,
        employeeName: a.user.name,
        trainingTitle: a.training.title,
        dueDate: a.dueDate,
        trainingUrl: `${appUrl}/trainings/${a.id}`,
        isReminder: true,
      });
      if (res.ok) sent++;
    }

    return NextResponse.json({
      ok: true,
      targeted: assignments.length,
      sent,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("Send reminders error:", err);
    return NextResponse.json(
      { error: "Failed to send reminder emails." },
      { status: 500 }
    );
  }
}
