import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { TrainingEditorForm } from "@/components/admin/TrainingEditorForm";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function EditTrainingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const training = await prisma.training.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { orderIndex: "asc" },
        include: { options: { orderBy: { orderIndex: "asc" } } },
      },
      assignments: {
        orderBy: { assignedAt: "desc" },
        include: {
          user: { select: { name: true, email: true, department: true } },
        },
      },
    },
  });

  if (!training) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Edit Training &amp; MCQ Module
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Modify video settings, edit or add MCQ questions, and publish or
          assign to additional employees.
        </p>
      </div>

      <TrainingEditorForm
        initialData={{
          id: training.id,
          title: training.title,
          description: training.description,
          category: training.category,
          youtubeUrl: training.youtubeUrl,
          durationSeconds: training.durationSeconds,
          passingScorePercent: training.passingScorePercent,
          maxAttempts: training.maxAttempts,
          pauseOnTabBlur: training.pauseOnTabBlur,
          allowRewind: training.allowRewind,
          shuffleQuestions: training.shuffleQuestions,
          status: training.status,
          defaultDueDate: training.defaultDueDate
            ? training.defaultDueDate.toISOString()
            : null,
          questions: training.questions.map((q) => ({
            prompt: q.prompt,
            explanation: q.explanation || "",
            options: q.options.map((o) => ({
              text: o.text,
              isCorrect: o.isCorrect,
            })),
          })),
        }}
      />

      {/* Per-Training Assigned Employee Status */}
      {training.assignments.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            Assigned Employee Progress ({training.assignments.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="pb-2.5 font-semibold">Employee</th>
                  <th className="pb-2.5 font-semibold">Department</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Best Score</th>
                  <th className="pb-2.5 font-semibold text-right">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {training.assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 font-medium text-slate-900">
                      {a.user.name}
                      <div className="text-xs font-normal text-slate-500">
                        {a.user.email}
                      </div>
                    </td>
                    <td className="py-2.5 text-slate-600">
                      {a.user.department || "Unassigned"}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          a.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : a.status === "QUIZ_PENDING"
                            ? "bg-indigo-100 text-indigo-800"
                            : a.status === "WATCHING"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {a.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-700">
                      {a.bestScorePercent !== null
                        ? `${a.bestScorePercent}%`
                        : "—"}
                    </td>
                    <td className="py-2.5 text-right text-xs text-slate-500">
                      {formatDate(a.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
