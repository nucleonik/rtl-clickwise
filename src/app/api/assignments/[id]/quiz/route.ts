import { NextRequest, NextResponse } from "next/server";
import { getAssignmentById, getTrainingById } from "@/lib/store";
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

    const assignment = await getAssignmentById(id);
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

    const training = await getTrainingById(assignment.trainingId);
    if (!training) {
      return NextResponse.json(
        { error: "Training module not found." },
        { status: 404 }
      );
    }

    let questions = training.questions.map((q) => {
      // Intentionally omit `isCorrect` so answer keys never reach the client!
      const safeOptions = [...q.options]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((o) => ({
          id: o.id,
          text: o.text,
          orderIndex: o.orderIndex,
        }));
      return {
        id: q.id,
        prompt: q.prompt,
        options: training.shuffleQuestions
          ? shuffleArray(safeOptions)
          : safeOptions,
      };
    });

    if (training.shuffleQuestions) {
      questions = shuffleArray(questions);
    }

    const attempts = [...assignment.attempts]
      .sort((a, b) => b.attemptNumber - a.attemptNumber)
      .map((a) => ({
        id: a.id,
        attemptNumber: a.attemptNumber,
        scorePercent: a.scorePercent,
        correctCount: a.correctCount,
        totalQuestions: a.totalQuestions,
        passed: a.passed,
        submittedAt: a.submittedAt,
      }));

    return NextResponse.json({
      passingScorePercent: training.passingScorePercent,
      maxAttempts: training.maxAttempts,
      attemptsUsed: attempts.length,
      attempts,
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
