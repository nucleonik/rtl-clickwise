import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { extractYouTubeVideoId } from "@/lib/youtube";
import { isOverdue } from "@/lib/utils";
import { trainingPayloadSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAdmin();

    const trainings = await prisma.training.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { questions: true } },
        assignments: {
          select: {
            id: true,
            status: true,
            dueDate: true,
            bestScorePercent: true,
          },
        },
      },
    });

    const formatted = trainings.map((t) => {
      const totalAssigned = t.assignments.length;
      const completed = t.assignments.filter(
        (a) => a.status === "COMPLETED"
      ).length;
      const inProgress = t.assignments.filter(
        (a) => a.status === "WATCHING" || a.status === "QUIZ_PENDING"
      ).length;
      const overdue = t.assignments.filter((a) =>
        isOverdue(a.status, a.dueDate)
      ).length;
      const scored = t.assignments.filter(
        (a) => typeof a.bestScorePercent === "number"
      );
      const avgScore =
        scored.length > 0
          ? Math.round(
              scored.reduce((sum, a) => sum + (a.bestScorePercent || 0), 0) /
                scored.length
            )
          : null;

      return {
        id: t.id,
        title: t.title,
        description: t.description,
        category: t.category,
        youtubeUrl: t.youtubeUrl,
        youtubeVideoId: t.youtubeVideoId,
        durationSeconds: t.durationSeconds,
        passingScorePercent: t.passingScorePercent,
        maxAttempts: t.maxAttempts,
        status: t.status,
        publishedAt: t.publishedAt,
        defaultDueDate: t.defaultDueDate,
        createdAt: t.createdAt,
        questionCount: t._count.questions,
        stats: {
          totalAssigned,
          completed,
          inProgress,
          notStarted: totalAssigned - completed - inProgress,
          overdue,
          completionRate:
            totalAssigned > 0
              ? Math.round((completed / totalAssigned) * 100)
              : 0,
          avgScore,
        },
      };
    });

    return NextResponse.json({ trainings: formatted });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("GET /api/admin/trainings error:", err);
    return NextResponse.json(
      { error: "Failed to load trainings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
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
        {
          error:
            "Please enter a valid YouTube link (e.g., https://www.youtube.com/watch?v=... or https://youtu.be/...).",
        },
        { status: 400 }
      );
    }

    const created = await prisma.training.create({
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
        status: "DRAFT",
        createdById: admin.id,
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

    return NextResponse.json({ training: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    console.error("POST /api/admin/trainings error:", err);
    return NextResponse.json(
      { error: "Failed to create training." },
      { status: 500 }
    );
  }
}
