import { listAssignments, listTrainings } from "@/lib/store";
import { isOverdue } from "@/lib/utils";
import {
  TrainingsListClient,
  AdminTrainingRow,
} from "@/components/admin/TrainingsListClient";

export const dynamic = "force-dynamic";

export default async function AdminTrainingsPage() {
  const [trainings, allAssignments] = await Promise.all([
    listTrainings(),
    listAssignments(),
  ]);

  const byTraining = new Map<string, typeof allAssignments>();
  for (const a of allAssignments) {
    const arr = byTraining.get(a.trainingId) || [];
    arr.push(a);
    byTraining.set(a.trainingId, arr);
  }

  const rows: AdminTrainingRow[] = trainings.map((t) => {
    const assignments = byTraining.get(t.id) || [];
    const totalAssigned = assignments.length;
    const completed = assignments.filter(
      (a) => a.status === "COMPLETED"
    ).length;
    const inProgress = assignments.filter(
      (a) => a.status === "WATCHING" || a.status === "QUIZ_PENDING"
    ).length;
    const overdue = assignments.filter((a) =>
      isOverdue(a.status, a.dueDate)
    ).length;
    const scored = assignments.filter(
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
      defaultDueDate: t.defaultDueDate,
      questionCount: t.questions.length,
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
