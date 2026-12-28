"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PlusCircle,
  Pencil,
  Send,
  BellRing,
  Trash2,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
} from "lucide-react";
import { PublishTrainingModal } from "./PublishTrainingModal";
import { formatDuration, getYouTubeThumbnailUrl } from "@/lib/youtube";
import { formatDate } from "@/lib/utils";

export interface AdminTrainingRow {
  id: string;
  title: string;
  description: string;
  category: string;
  youtubeVideoId: string;
  durationSeconds: number;
  passingScorePercent: number;
  status: string;
  defaultDueDate: string | null;
  questionCount: number;
  stats: {
    totalAssigned: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    overdue: number;
    completionRate: number;
    avgScore: number | null;
  };
}

export function TrainingsListClient({
  initialTrainings,
}: {
  initialTrainings: AdminTrainingRow[];
}) {
  const router = useRouter();
  const [trainings, setTrainings] = useState(initialTrainings);
  const [publishTarget, setPublishTarget] = useState<AdminTrainingRow | null>(
    null
  );
  const [banner, setBanner] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refreshList() {
    const res = await fetch("/api/admin/trainings");
    if (res.ok) {
      const data = await res.json();
      setTrainings(data.trainings);
    }
    router.refresh();
  }

  async function handleRemind(training: AdminTrainingRow) {
    setBusyId(training.id);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trainingId: training.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setBanner(
          `Reminder emails sent to ${data.sent} of ${data.targeted} incomplete employee(s) for "${training.title}".`
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(training: AdminTrainingRow) {
    const ok = window.confirm(
      `Archive or delete "${training.title}"? (Modules with employee assignments are archived to preserve compliance records.)`
    );
    if (!ok) return;
    setBusyId(training.id);
    try {
      const res = await fetch(`/api/admin/trainings/${training.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await refreshList();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Training Modules &amp; MCQ Assessments
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add YouTube training links, edit multiple-choice questions, publish
            to employees, and trigger reminders.
          </p>
        </div>

        <Link
          href="/admin/trainings/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <PlusCircle className="h-4 w-4" />
          Create Training Module
        </Link>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {trainings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            No training modules yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Create your first security awareness module with a YouTube link and
            MCQ quiz.
          </p>
          <Link
            href="/admin/trainings/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <PlusCircle className="h-4 w-4" />
            New Training
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {trainings.map((t) => {
            const pendingCount = t.stats.totalAssigned - t.stats.completed;
            return (
              <div
                key={t.id}
                className="flex flex-col lg:flex-row gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                {/* Thumbnail */}
                <div className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getYouTubeThumbnailUrl(t.youtubeVideoId)}
                    alt={t.title}
                    className="h-32 w-full lg:w-52 rounded-xl object-cover border border-slate-200"
                  />
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          t.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : t.status === "ARCHIVED"
                            ? "bg-slate-200 text-slate-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {t.status}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                        {t.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDuration(t.durationSeconds)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <HelpCircle className="h-3.5 w-3.5" />
                        {t.questionCount} MCQs (Pass {t.passingScorePercent}%)
                      </span>
                      {t.defaultDueDate && (
                        <span className="text-xs text-slate-500">
                          · Due {formatDate(t.defaultDueDate)}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2 text-lg font-bold text-slate-900">
                      {t.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                      {t.description}
                    </p>
                  </div>

                  {/* Completion bar */}
                  <div className="mt-4">
                    <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 mb-1">
                      <span>
                        Completed:{" "}
                        <strong>
                          {t.stats.completed}/{t.stats.totalAssigned}
                        </strong>{" "}
                        ({t.stats.completionRate}%)
                        {t.stats.avgScore !== null &&
                          ` · Avg Score: ${t.stats.avgScore}%`}
                        {t.stats.overdue > 0 && (
                          <span className="ml-2 font-semibold text-red-600">
                            · {t.stats.overdue} overdue
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${t.stats.completionRate}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex lg:flex-col justify-end gap-2 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-100 pt-3 lg:pt-0 lg:pl-5">
                  <Link
                    href={`/admin/trainings/${t.id}/edit`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit / MCQs
                  </Link>

                  <button
                    type="button"
                    onClick={() => setPublishTarget(t)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {t.status === "PUBLISHED" ? "Assign / Notify" : "Publish"}
                  </button>

                  {pendingCount > 0 && (
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleRemind(t)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === t.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BellRing className="h-3.5 w-3.5" />
                      )}
                      {busyId === t.id ? "Sending..." : `Remind (${pendingCount})`}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => handleDelete(t)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === t.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Archive
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {publishTarget && (
        <PublishTrainingModal
          trainingId={publishTarget.id}
          trainingTitle={publishTarget.title}
          defaultDueDate={publishTarget.defaultDueDate}
          onClose={() => setPublishTarget(null)}
          onPublished={refreshList}
        />
      )}
    </div>
  );
}
