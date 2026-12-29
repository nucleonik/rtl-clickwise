import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createAssignment,
  getAssignmentById,
  getTrainingById,
  listUsers,
  makeAssignmentId,
  updateAssignment,
  updateTraining,
} from "@/lib/store";
import { requireAdmin } from "@/lib/auth";
import { getAppUrl, sendTrainingAssignedEmail } from "@/lib/email";

const publishSchema = z.object({
  audience: z
    .enum(["ALL_EMPLOYEES", "DEPARTMENTS", "SPECIFIC_USERS"])
    .default("ALL_EMPLOYEES"),
  departments: z.array(z.string()).optional(),
  userIds: z.array(z.string()).optional(),
  dueDate: z.string().optional().nullable(),
  sendEmail: z.boolean().default(true),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = publishSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid publish parameters." },
        { status: 400 }
      );
    }

    const training = await getTrainingById(id);
    if (!training) {
      return NextResponse.json(
        { error: "Training not found." },
        { status: 404 }
      );
    }

    if (training.questions.length === 0) {
      return NextResponse.json(
        {
          error:
            "Add at least 1 MCQ question before publishing this training module.",
        },
        { status: 400 }
      );
    }

    const dueDate = parsed.data.dueDate
      ? new Date(parsed.data.dueDate)
      : training.defaultDueDate
      ? new Date(training.defaultDueDate)
      : null;
    const dueIso = dueDate ? dueDate.toISOString() : null;

    await updateTraining(id, {
      status: "PUBLISHED",
      publishedAt: training.publishedAt || new Date().toISOString(),
      defaultDueDate: dueIso,
    });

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

    const appUrl = getAppUrl();
    let newlyAssigned = 0;
    let emailsSent = 0;

    for (const user of targetUsers) {
      const assignmentId = makeAssignmentId(user.id, id);
      const existing = await getAssignmentById(assignmentId);
      let isNew = false;

      if (!existing) {
        await createAssignment({
          userId: user.id,
          trainingId: id,
          dueDate: dueIso,
        });
        newlyAssigned++;
        isNew = true;
      } else if (dueIso && existing.status !== "COMPLETED") {
        await updateAssignment(existing.id, { dueDate: dueIso });
      }

      if (parsed.data.sendEmail && (isNew || existing?.status !== "COMPLETED")) {
        const res = await sendTrainingAssignedEmail({
          to: user.email,
          employeeName: user.name,
          trainingTitle: training.title,
          dueDate,
          trainingUrl: `${appUrl}/trainings/${assignmentId}`,
          isReminder: !isNew,
        });
        if (res.ok) emailsSent++;
      }
    }

    return NextResponse.json({
      ok: true,
      targetCount: targetUsers.length,
      newlyAssigned,
      emailsSent,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("Publish training error:", err);
    return NextResponse.json(
      { error: "Failed to publish training." },
      { status: 500 }
    );
  }
}
