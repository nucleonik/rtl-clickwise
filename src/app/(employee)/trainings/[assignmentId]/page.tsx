import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAssignmentById, getTrainingById } from "@/lib/store";
import { formatDate } from "@/lib/utils";
import { TrainingExperience } from "@/components/employee/TrainingExperience";

export const dynamic = "force-dynamic";

export default async function TrainingDetailPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { assignmentId } = await params;

  const assignment = await getAssignmentById(assignmentId);
  if (!assignment || assignment.userId !== user.id) {
    notFound();
  }

  const training = await getTrainingById(assignment.trainingId);
  if (!training) {
    notFound();
  }

  return (
    <TrainingExperience
      assignmentId={assignment.id}
      title={training.title}
      description={training.description}
      category={training.category}
      youtubeVideoId={training.youtubeVideoId}
      durationSeconds={
        assignment.detectedDurationSec || training.durationSeconds
      }
      maxWatchedSecond={assignment.maxWatchedSecond}
      initialVideoCompleted={Boolean(assignment.videoCompletedAt)}
      initialPassed={assignment.status === "COMPLETED"}
      pauseOnTabBlur={training.pauseOnTabBlur}
      allowRewind={training.allowRewind}
      dueDateLabel={formatDate(assignment.dueDate)}
    />
  );
}
