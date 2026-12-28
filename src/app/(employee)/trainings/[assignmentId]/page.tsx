import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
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

  const assignment = await prisma.trainingAssignment.findUnique({
    where: { id: assignmentId },
    include: { training: true },
  });

  if (!assignment || assignment.userId !== user.id) {
    notFound();
  }

  return (
    <TrainingExperience
      assignmentId={assignment.id}
      title={assignment.training.title}
      description={assignment.training.description}
      category={assignment.training.category}
      youtubeVideoId={assignment.training.youtubeVideoId}
      durationSeconds={
        assignment.detectedDurationSec || assignment.training.durationSeconds
      }
      maxWatchedSecond={assignment.maxWatchedSecond}
      initialVideoCompleted={Boolean(assignment.videoCompletedAt)}
      initialPassed={assignment.status === "COMPLETED"}
      pauseOnTabBlur={assignment.training.pauseOnTabBlur}
      allowRewind={assignment.training.allowRewind}
      dueDateLabel={formatDate(assignment.dueDate)}
    />
  );
}
