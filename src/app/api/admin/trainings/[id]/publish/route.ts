import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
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

    const training = await prisma.training.findUnique({
      where: { id },
      include: {
        questions: { include: { options: true } },
      },
    });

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
      : training.defaultDueDate;

    // Mark training as published
    await prisma.training.update({
      where: { id },
      data: {
        status: "PUBLISHED",
        publishedAt: training.publishedAt || new Date(),
        defaultDueDate: dueDate,
      },
    });

    // Resolve target employees
    let targetUsers: Array<{ id: string; email: string; name: string }> = [];
    if (parsed.data.audience === "ALL_EMPLOYEES") {
      targetUsers = await prisma.user.findMany({
        where: { isActive: true, role: "EMPLOYEE" },
        select: { id: true, email: true, name: true },
      });
    } else if (
      parsed.data.audience === "DEPARTMENTS" &&
      parsed.data.departments?.length
    ) {
      targetUsers = await prisma.user.findMany({
        where: {
          isActive: true,
          role: "EMPLOYEE",
          department: { in: parsed.data.departments },
        },
        select: { id: true, email: true, name: true },
      });
    } else if (
      parsed.data.audience === "SPECIFIC_USERS" &&
      parsed.data.userIds?.length
    ) {
      targetUsers = await prisma.user.findMany({
        where: {
          isActive: true,
          id: { in: parsed.data.userIds },
        },
        select: { id: true, email: true, name: true },
      });
    }

    const appUrl = getAppUrl();
    let newlyAssigned = 0;
    let emailsSent = 0;

    for (const user of targetUsers) {
      const existing = await prisma.trainingAssignment.findUnique({
        where: { userId_trainingId: { userId: user.id, trainingId: id } },
      });

      let assignmentId: string;
      let isNew = false;

      if (!existing) {
        const created = await prisma.trainingAssignment.create({
          data: {
            userId: user.id,
            trainingId: id,
            status: "NOT_STARTED",
            dueDate,
          },
        });
        assignmentId = created.id;
        newlyAssigned++;
        isNew = true;
      } else {
        assignmentId = existing.id;
        if (dueDate && existing.status !== "COMPLETED") {
          await prisma.trainingAssignment.update({
            where: { id: existing.id },
            data: { dueDate },
          });
        }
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
