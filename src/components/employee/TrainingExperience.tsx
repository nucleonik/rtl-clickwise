"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Video,
  ClipboardCheck,
  Award,
} from "lucide-react";
import { LockedYouTubePlayer } from "@/components/video/LockedYouTubePlayer";
import { QuizRunner } from "@/components/employee/QuizRunner";

interface TrainingExperienceProps {
  assignmentId: string;
  title: string;
  description: string;
  category: string;
  youtubeVideoId: string;
  durationSeconds: number;
  maxWatchedSecond: number;
  initialVideoCompleted: boolean;
  initialPassed: boolean;
  pauseOnTabBlur: boolean;
  allowRewind: boolean;
  dueDateLabel: string;
}

export function TrainingExperience({
  assignmentId,
  title,
  description,
  category,
  youtubeVideoId,
  durationSeconds,
  maxWatchedSecond,
  initialVideoCompleted,
  initialPassed,
  pauseOnTabBlur,
  allowRewind,
  dueDateLabel,
}: TrainingExperienceProps) {
  const [videoCompleted, setVideoCompleted] = useState(initialVideoCompleted);
  const [passed, setPassed] = useState(initialPassed);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>My training</span>
        </Link>
        <span className="font-mono text-xs text-[#6b7487] tabular-nums">
          Due {dueDateLabel}
        </span>
      </div>

      {/* Training Header */}
      <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
        <span className="rounded bg-[#eceff4] px-2 py-0.5 text-xs font-medium text-[#4b5565]">
          {category}
        </span>
        <h1 className="mt-2.5 text-xl sm:text-2xl font-medium tracking-[-0.01em] text-[#111827]">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-[#4b5565]">{description}</p>

        {/* Responsive step indicator: stacks on small phones, 3-col on sm+ */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-slate-900/8 pt-4 text-xs">
          <div
            className={`flex h-9 items-center gap-2 rounded-lg px-3 font-medium ${
              videoCompleted
                ? "bg-emerald-50 text-emerald-800"
                : "bg-[#0369a1]/[0.08] text-[#0369a1]"
            }`}
          >
            {videoCompleted ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            ) : (
              <Video className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            )}
            <span>1. Watch full video</span>
          </div>

          <div
            className={`flex h-9 items-center gap-2 rounded-lg px-3 font-medium ${
              passed
                ? "bg-emerald-50 text-emerald-800"
                : videoCompleted
                ? "bg-[#0369a1]/[0.08] text-[#0369a1]"
                : "bg-[#f5f7fa] text-[#6b7487]"
            }`}
          >
            {passed ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            ) : (
              <ClipboardCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            )}
            <span>2. Pass MCQ check</span>
          </div>

          <div
            className={`flex h-9 items-center gap-2 rounded-lg px-3 font-medium ${
              passed
                ? "bg-emerald-50 text-emerald-800"
                : "bg-[#f5f7fa] text-[#6b7487]"
            }`}
          >
            <Award className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>3. Certificate</span>
          </div>
        </div>
      </div>

      {/* Step 1: Locked Video Player */}
      <LockedYouTubePlayer
        assignmentId={assignmentId}
        youtubeVideoId={youtubeVideoId}
        initialDurationSeconds={durationSeconds}
        initialMaxWatchedSecond={maxWatchedSecond}
        initialVideoCompleted={initialVideoCompleted}
        pauseOnTabBlur={pauseOnTabBlur}
        allowRewind={allowRewind}
        onVideoCompleted={() => setVideoCompleted(true)}
      />

      {/* Step 2: MCQ Knowledge Check */}
      <QuizRunner
        assignmentId={assignmentId}
        videoCompleted={videoCompleted}
        onPassed={() => setPassed(true)}
      />
    </div>
  );
}
