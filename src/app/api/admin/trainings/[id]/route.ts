import { NextRequest, NextResponse } from "next/server";
import {
  deleteTraining,
  getTrainingById,
  listAssignmentsByTraining,
  listUsers,
  newId,
  updateTraining,
} from "@/lib/store";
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

    const training = await getTrainingById(id);
    if (!training) {
      return NextResponse.json(
        { error: "Training not found." },
        { status: 404 }
      );
    }

    const [assignments, users] = await Promise.all([
      listAssignmentsByTraining(id),
      listUsers(),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));

    const hydratedAssignments = assignments.map((a) => {
      const u = userMap.get(a.userId);
      return {
        ...a,
        user: u
          ? {
              id: u.id,
              name: u.name,
              email: u.email,
              department: u.department,
            }
          : null,
        _count: { attempts: a.attempts.length },
      };
    });

    return NextResponse.json({
      training: { ...training, assignments: hydratedAssignments },
    });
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

    const existing = await getTrainingById(id);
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

    const updated = await updateTraining(id, {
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
      defaultDueDate: parsed.data.defaultDueDate
        ? parsed.data.defaultDueDate.toISOString()
        : null,
      questions: parsed.data.questions.map((q, qIdx) => ({
        id: newId(),
        orderIndex: qIdx,
        prompt: q.prompt,
        explanation: q.explanation || null,
        options: q.options.map((o, oIdx) => ({
          id: newId(),
          orderIndex: oIdx,
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      })),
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

    const existing = await getTrainingById(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Training not found." },
        { status: 404 }
      );
    }

    const assignments = await listAssignmentsByTraining(id);
    if (assignments.length > 0) {
      await updateTraining(id, { status: "ARCHIVED" });
      return NextResponse.json({ ok: true, archived: true });
    }

    await deleteTraining(id);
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
