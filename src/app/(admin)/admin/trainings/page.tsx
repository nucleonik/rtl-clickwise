import { prisma } from "@/lib/db";
import { isOverdue } from "@/lib/utils";
import {
  TrainingsListClient,
  AdminTrainingRow,
} from "@/components/admin/TrainingsListClient";

export const dynamic = "force-dynamic";

export default async function AdminTrainingsPage() {
  const trainings = await prisma.training.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { questions: true } },
      assignments: {
        select: { status: true, dueDate: true, bestScorePercent: true },
      },
    },
  });

  const rows: AdminTrainingRow[] = trainings.map((t) => {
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
            scored.reduce((s, a) => s + (a.bestScorePercent || 0), 0) /
              scored.length
          )
        : null;

    return {
      id: t.id,
      title: t.title,
      description: t.description,
      category: t.category,
      youtubeVideoId: t.youtubeVideoId,
      durationSeconds: t.durationSeconds,
      passingScorePercent: t.passingScorePercent,
      status: t.status,
      defaultDueDate: t.defaultDueDate ? t.defaultDueDate.toISOString() : null,
      questionCount: t._count.questions,
      stats: {
        totalAssigned,
        completed,
        inProgress,
        notStarted: totalAssigned - completed - inProgress,
        overdue,
        completionRate:
          totalAssigned > 0 ? Math.round((completed / totalAssigned) * 100) : 0,
        avgScore,
      },
    };
  });

  return <TrainingsListClient initialTrainings={rows} />;
}
