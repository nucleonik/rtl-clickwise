import { TrainingEditorForm } from "@/components/admin/TrainingEditorForm";

export default function NewTrainingPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Create Security Training Module
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Add a YouTube training video and configure multiple-choice (MCQ)
          questions to verify employee comprehension.
        </p>
      </div>
      <TrainingEditorForm />
    </div>
  );
}
