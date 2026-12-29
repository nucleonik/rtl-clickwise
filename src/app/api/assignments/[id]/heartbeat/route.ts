import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAssignmentById,
  getTrainingById,
  updateAssignment,
} from "@/lib/store";
import { requireUser } from "@/lib/auth";

const heartbeatSchema = z.object({
  currentSecond: z.number().min(0),
  durationSeconds: z.number().min(1).optional(),
  ended: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = heartbeatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid heartbeat payload." },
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

    const training = await getTrainingById(assignment.trainingId);
    if (!training) {
      return NextResponse.json(
        { error: "Training module not found." },
        { status: 404 }
      );
    }

    const now = new Date();
    const detectedDuration =
      parsed.data.durationSeconds && parsed.data.durationSeconds >= 10
        ? Math.round(parsed.data.durationSeconds)
        : assignment.detectedDurationSec || training.durationSeconds;

    // Server-side wall-clock anti-cheat guard:
    let allowedDelta = 15;
    if (assignment.lastHeartbeatAt) {
      const elapsedSec = Math.max(
        0,
        (now.getTime() - new Date(assignment.lastHeartbeatAt).getTime()) / 1000
      );
      allowedDelta = Math.min(25, Math.floor(elapsedSec + 4));
    }

    const requestedSecond = Math.min(
      Math.floor(parsed.data.currentSecond),
      detectedDuration
    );

    const safeMaxSecond = Math.max(
      assignment.maxWatchedSecond,
      Math.min(requestedSecond, assignment.maxWatchedSecond + allowedDelta)
    );

    const advance = Math.max(0, safeMaxSecond - assignment.maxWatchedSecond);
    const nextVerifiedSeconds = Math.min(
      detectedDuration,
      assignment.verifiedWatchedSeconds + advance
    );

    const completionThreshold = Math.max(
      1,
      Math.floor(detectedDuration * 0.92)
    );
    const isNowComplete =
      Boolean(assignment.videoCompletedAt) ||
      nextVerifiedSeconds >= completionThreshold ||
      (Boolean(parsed.data.ended) &&
        nextVerifiedSeconds >= Math.floor(detectedDuration * 0.85));

    let nextStatus = assignment.status;
    if (assignment.status !== "COMPLETED") {
      nextStatus = isNowComplete ? "QUIZ_PENDING" : "WATCHING";
    }

    const updated = await updateAssignment(assignment.id, {
      maxWatchedSecond: safeMaxSecond,
      verifiedWatchedSeconds: nextVerifiedSeconds,
      detectedDurationSec: detectedDuration,
      lastHeartbeatAt: now.toISOString(),
      status: nextStatus,
      ...(isNowComplete && !assignment.videoCompletedAt
        ? { videoCompletedAt: now.toISOString() }
        : {}),
    });

    return NextResponse.json({
      maxWatchedSecond: updated.maxWatchedSecond,
      verifiedWatchedSeconds: updated.verifiedWatchedSeconds,
      effectiveDuration: detectedDuration,
      videoCompleted: Boolean(updated.videoCompletedAt),
      status: updated.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("Heartbeat error:", err);
    return NextResponse.json(
      { error: "Failed to save video progress." },
      { status: 500 }
    );
  }
}
