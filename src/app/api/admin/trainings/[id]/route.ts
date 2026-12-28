import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { extractYouTubeVideoId } from "@/lib/youtube";
import { trainingPayloadSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;

    const training = await prisma.training.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { orderIndex: "asc" },
          include: {
            options: { orderBy: { orderIndex: "asc" } },
          },
        },
        assignments: {
          orderBy: { assignedAt: "desc" },
          include: {
            user: {
              select: { id: true, name: true, email: true, department: true },
            },
            _count: { select: { attempts: true } },
          },
        },
      },
    });

    if (!training) {
      return NextResponse.json(
        { error: "Training not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ training });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/admin/trainings/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load training." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.training.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Training not found." },
        { status: 404 }
      );
    }

    const parsed = trainingPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid training data." },
        { status: 400 }
      );
    }

    const videoId = extractYouTubeVideoId(parsed.data.youtubeUrl);
    if (!videoId) {
      return NextResponse.json(
        { error: "Invalid YouTube URL." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.question.deleteMany({ where: { trainingId: id } });

      return tx.training.update({
        where: { id },
        data: {
          title: parsed.data.title,
          description: parsed.data.description,
          category: parsed.data.category,
          youtubeUrl: parsed.data.youtubeUrl,
          youtubeVideoId: videoId,
          durationSeconds: parsed.data.durationSeconds,
          passingScorePercent: parsed.data.passingScorePercent,
          maxAttempts: parsed.data.maxAttempts,
          pauseOnTabBlur: parsed.data.pauseOnTabBlur,
          allowRewind: parsed.data.allowRewind,
          shuffleQuestions: parsed.data.shuffleQuestions,
          defaultDueDate: parsed.data.defaultDueDate,
          questions: {
            create: parsed.data.questions.map((q, qIdx) => ({
              orderIndex: qIdx,
              prompt: q.prompt,
              explanation: q.explanation || null,
              options: {
                create: q.options.map((o, oIdx) => ({
                  orderIndex: oIdx,
                  text: o.text,
                  isCorrect: o.isCorrect,
                })),
              },
            })),
          },
        },
        include: {
          questions: {
            orderBy: { orderIndex: "asc" },
            include: { options: { orderBy: { orderIndex: "asc" } } },
          },
        },
      });
    });

    return NextResponse.json({ training: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("PATCH /api/admin/trainings/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update training." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;

    const existing = await prisma.training.findUnique({
      where: { id },
      include: { _count: { select: { assignments: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Training not found." },
        { status: 404 }
      );
    }

    if (existing._count.assignments > 0) {
      await prisma.training.update({
        where: { id },
        data: { status: "ARCHIVED" },
      });
      return NextResponse.json({ ok: true, archived: true });
    }

    await prisma.training.delete({ where: { id } });
    return NextResponse.json({ ok: true, deleted: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: "Failed to delete training." },
      { status: 500 }
    );
  }
}
