import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAssignmentById,
  getTrainingById,
  newId,
  updateAssignment,
} from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { generateCertificateCode } from "@/lib/utils";

const submitSchema = z.object({
  answers: z.record(z.string(), z.string()),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = submitSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please select an answer for each question." },
        { status: 400 }
      );
    }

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
            "You must finish watching the video before submitting the quiz.",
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

    const maxAttempts = training.maxAttempts;
    if (
      maxAttempts !== null &&
      assignment.attempts.length >= maxAttempts &&
      assignment.status !== "COMPLETED"
    ) {
      return NextResponse.json(
        {
          error: `Maximum attempts (${maxAttempts}) reached. Please contact your security administrator.`,
        },
        { status: 403 }
      );
    }

    const questions = training.questions;
    if (questions.length === 0) {
      return NextResponse.json(
        { error: "This training has no quiz questions configured." },
        { status: 400 }
      );
    }

    for (const q of questions) {
      if (!parsed.data.answers[q.id]) {
        return NextResponse.json(
          { error: "Please answer all questions before submitting." },
          { status: 400 }
        );
      }
    }

    let correctCount = 0;
    const gradedDetails = questions.map((q) => {
      const selectedOptionId = parsed.data.answers[q.id];
      const selectedOption = q.options.find((o) => o.id === selectedOptionId);
      const correctOption = q.options.find((o) => o.isCorrect);
      const isCorrect = Boolean(selectedOption?.isCorrect);
      if (isCorrect) correctCount++;

      return {
        questionId: q.id,
        prompt: q.prompt,
        selectedOptionId,
        selectedText: selectedOption?.text || "",
        correctText: correctOption?.text || "",
        isCorrect,
        explanation: q.explanation || null,
      };
    });

    const totalQuestions = questions.length;
    const scorePercent = Math.round((correctCount / totalQuestions) * 100);
    const passed = scorePercent >= training.passingScorePercent;
    const attemptNumber = assignment.attempts.length + 1;

    const certificateCode =
      passed && !assignment.certificateCode
        ? generateCertificateCode()
        : assignment.certificateCode;

    const bestScore =
      assignment.bestScorePercent === null
        ? scorePercent
        : Math.max(assignment.bestScorePercent, scorePercent);

    const newAttempt = {
      id: newId(),
      attemptNumber,
      scorePercent,
      correctCount,
      totalQuestions,
      passed,
      answersJson: JSON.stringify(gradedDetails),
      submittedAt: new Date().toISOString(),
    };

    await updateAssignment(assignment.id, {
      bestScorePercent: bestScore,
      attempts: [...assignment.attempts, newAttempt],
      ...(passed
        ? {
            status: "COMPLETED",
            completedAt: assignment.completedAt || new Date().toISOString(),
            certificateCode,
          }
        : {}),
    });

    const canRevealExplanations =
      passed || (maxAttempts !== null && attemptNumber >= maxAttempts);

    return NextResponse.json({
      attemptNumber,
      scorePercent,
      correctCount,
      totalQuestions,
      passingScorePercent: training.passingScorePercent,
      passed,
      certificateCode,
      attemptsRemaining:
        maxAttempts === null ? null : Math.max(0, maxAttempts - attemptNumber),
      review: gradedDetails.map((d) => ({
        questionId: d.questionId,
        prompt: d.prompt,
        selectedText: d.selectedText,
        isCorrect: d.isCorrect,
        explanation: canRevealExplanations ? d.explanation : null,
      })),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("Submit quiz error:", err);
    return NextResponse.json(
      { error: "Failed to grade quiz submission." },
      { status: 500 }
    );
  }
}
