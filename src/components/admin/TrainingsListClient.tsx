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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium tracking-[-0.01em] text-[#111827] leading-tight">
            Training modules and MCQs
          </h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Manage YouTube video modules, edit assessments, assign cohorts, and send reminders
          </p>
        </div>

        <Link
          href="/admin/trainings/new"
          className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] shrink-0"
        >
          <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
          <span>New module</span>
        </Link>
      </div>

      {banner && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" strokeWidth={1.5} />
            <span>{banner}</span>
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="self-end sm:self-auto text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {trainings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-900/15 bg-white p-10 text-center">
          <p className="text-base font-medium text-[#111827]">
            No training modules yet
          </p>
          <p className="mt-1 text-sm text-[#6b7487]">
            Create your first security awareness module with a YouTube link and MCQ assessment
          </p>
          <Link
            href="/admin/trainings/new"
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985]"
          >
            <PlusCircle className="h-4 w-4" strokeWidth={1.5} />
            <span>New module</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {trainings.map((t) => {
            const pendingCount = t.stats.totalAssigned - t.stats.completed;
            const statusDot =
              t.status === "PUBLISHED"
                ? "bg-emerald-600"
                : t.status === "ARCHIVED"
                ? "bg-[#6b7487]"
                : "bg-amber-600";
            const statusText =
              t.status === "PUBLISHED"
                ? "text-emerald-700"
                : t.status === "ARCHIVED"
                ? "text-[#6b7487]"
                : "text-amber-700";

            return (
              <div
                key={t.id}
                className="flex flex-col lg:flex-row gap-4 lg:gap-5 rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 shadow-2xs"
              >
                {/* Thumbnail */}
                <div className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getYouTubeThumbnailUrl(t.youtubeVideoId)}
                    alt={t.title}
                    className="aspect-video w-full lg:h-32 lg:w-52 rounded-lg object-cover border border-slate-900/8"
                  />
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${statusText}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                        {t.status.charAt(0) + t.status.slice(1).toLowerCase()}
                      </span>
                      <span className="rounded bg-[#eceff4] px-2 py-0.5 font-medium text-[#4b5565]">
                        {t.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#6b7487] tabular-nums">
                        <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {formatDuration(t.durationSeconds)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#6b7487] tabular-nums">
                        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {t.questionCount} MCQs · {t.passingScorePercent}% pass
                      </span>
                      {t.defaultDueDate && (
                        <span className="text-[#6b7487] tabular-nums">
                          Due {formatDate(t.defaultDueDate)}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2 text-base sm:text-lg font-medium text-[#111827]">
                      {t.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#4b5565] line-clamp-2">
                      {t.description}
                    </p>
                  </div>

                  {/* Completion bar */}
                  <div className="mt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b5565] mb-1.5">
                      <span className="font-mono tabular-nums">
                        {t.stats.completed}/{t.stats.totalAssigned} completed (
                        {t.stats.completionRate}%)
                        {t.stats.avgScore !== null &&
                          ` · Avg ${t.stats.avgScore}%`}
                      </span>
                      {t.stats.overdue > 0 && (
                        <span className="font-mono font-medium tabular-nums text-red-700">
                          {t.stats.overdue} overdue
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eceff4]">
                      <div
                        className="h-full rounded-full bg-[#0369a1]"
                        style={{ width: `${t.stats.completionRate}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions: clean 2-col grid on mobile, vertical column on desktop */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-col lg:w-40 justify-end gap-2 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-900/8 pt-3 lg:pt-0 lg:pl-5">
                  <button
                    type="button"
                    onClick={() => setPublishTarget(t)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-3 text-xs font-medium text-white hover:bg-[#075985] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>
                      {t.status === "PUBLISHED" ? "Assign" : "Publish"}
                    </span>
                  </button>

                  <Link
                    href={`/admin/trainings/${t.id}/edit`}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#4b5565]" strokeWidth={1.5} />
                    <span>Edit module</span>
                  </Link>

                  {pendingCount > 0 && (
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleRemind(t)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === t.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                      ) : (
                        <BellRing className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )}
                      <span>
                        {busyId === t.id ? "Sending" : `Remind (${pendingCount})`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => handleDelete(t)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === t.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                    <span>Archive</span>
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
