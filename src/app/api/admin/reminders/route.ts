import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAssignmentById,
  listAssignments,
  listTrainings,
  listUsers,
} from "@/lib/store";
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

    const [allAssignments, users, trainings] = await Promise.all([
      parsed.data.assignmentId
        ? getAssignmentById(parsed.data.assignmentId).then((a) =>
            a ? [a] : []
          )
        : listAssignments(),
      listUsers(),
      listTrainings(),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const trainingMap = new Map(trainings.map((t) => [t.id, t]));

    const targeted = allAssignments.filter((a) => {
      if (a.status === "COMPLETED") return false;
      if (parsed.data.trainingId && a.trainingId !== parsed.data.trainingId) {
        return false;
      }
      const user = userMap.get(a.userId);
      const training = trainingMap.get(a.trainingId);
      return Boolean(user?.isActive && training);
    });

    const appUrl = getAppUrl();
    let sent = 0;

    for (const a of targeted) {
      const user = userMap.get(a.userId)!;
      const training = trainingMap.get(a.trainingId)!;
      const res = await sendTrainingAssignedEmail({
        to: user.email,
        employeeName: user.name,
        trainingTitle: training.title,
        dueDate: a.dueDate ? new Date(a.dueDate) : null,
        trainingUrl: `${appUrl}/trainings/${a.id}`,
        isReminder: true,
      });
      if (res.ok) sent++;
    }

    return NextResponse.json({
      ok: true,
      targeted: targeted.length,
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
