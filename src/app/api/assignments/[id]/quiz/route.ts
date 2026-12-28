import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const assignment = await prisma.trainingAssignment.findUnique({
      where: { id },
      include: {
        training: {
          include: {
            questions: {
              orderBy: { orderIndex: "asc" },
              include: {
                options: {
                  orderBy: { orderIndex: "asc" },
                  select: {
                    id: true,
                    text: true,
                    orderIndex: true,
                    // Intentionally omit `isCorrect` so answer keys never reach the client!
                  },
                },
              },
            },
          },
        },
        attempts: {
          orderBy: { attemptNumber: "desc" },
          select: {
            id: true,
            attemptNumber: true,
            scorePercent: true,
            correctCount: true,
            totalQuestions: true,
            passed: true,
            submittedAt: true,
          },
        },
      },
    });

    if (!assignment || assignment.userId !== user.id) {
      return NextResponse.json(
        { error: "Training assignment not found." },
        { status: 404 }
      );
    }

    if (!assignment.videoCompletedAt) {
      return NextResponse.json(
        {
          error:
            "Please watch the complete training video first to unlock the knowledge check.",
        },
        { status: 403 }
      );
    }

    let questions = assignment.training.questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: assignment.training.shuffleQuestions
        ? shuffleArray(q.options)
        : q.options,
    }));

    if (assignment.training.shuffleQuestions) {
      questions = shuffleArray(questions);
    }

    return NextResponse.json({
      passingScorePercent: assignment.training.passingScorePercent,
      maxAttempts: assignment.training.maxAttempts,
      attemptsUsed: assignment.attempts.length,
      attempts: assignment.attempts,
      completed: assignment.status === "COMPLETED",
      certificateCode: assignment.certificateCode,
      questions,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("GET quiz error:", err);
    return NextResponse.json(
      { error: "Failed to load quiz." },
      { status: 500 }
    );
  }
}
