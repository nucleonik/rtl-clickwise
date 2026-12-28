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
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <span className="text-xs font-medium text-slate-500">
          Due: {dueDateLabel}
        </span>
      </div>

      {/* Training Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
          {category}
        </span>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1.5 text-sm text-slate-600">{description}</p>

        {/* Step Indicator */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-xs">
          <div
            className={`flex items-center gap-2 rounded-lg px-3 py-2 font-medium ${
              videoCompleted
                ? "bg-emerald-50 text-emerald-800"
                : "bg-blue-50 text-blue-800"
            }`}
          >
            {videoCompleted ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <Video className="h-4 w-4 shrink-0" />
            )}
            <span>1. Watch Full Video</span>
          </div>

          <div
            className={`flex items-center gap-2 rounded-lg px-3 py-2 font-medium ${
              passed
                ? "bg-emerald-50 text-emerald-800"
                : videoCompleted
                ? "bg-blue-50 text-blue-800"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {passed ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ClipboardCheck className="h-4 w-4 shrink-0" />
            )}
            <span>2. Pass MCQ Check</span>
          </div>

          <div
            className={`flex items-center gap-2 rounded-lg px-3 py-2 font-medium ${
              passed
                ? "bg-emerald-50 text-emerald-800"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <Award className="h-4 w-4 shrink-0" />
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
