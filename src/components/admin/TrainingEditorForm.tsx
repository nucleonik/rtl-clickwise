"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Send,
  Youtube,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { extractYouTubeVideoId, getYouTubeThumbnailUrl } from "@/lib/youtube";
import { PublishTrainingModal } from "./PublishTrainingModal";

export interface McqOptionDraft {
  text: string;
  isCorrect: boolean;
}

export interface McqQuestionDraft {
  prompt: string;
  explanation: string;
  options: McqOptionDraft[];
}

export interface TrainingInitialData {
  id: string;
  title: string;
  description: string;
  category: string;
  youtubeUrl: string;
  durationSeconds: number;
  passingScorePercent: number;
  maxAttempts: number | null;
  pauseOnTabBlur: boolean;
  allowRewind: boolean;
  shuffleQuestions: boolean;
  status: string;
  defaultDueDate: string | null;
  questions: McqQuestionDraft[];
}

const CATEGORIES = [
  "Identity & Access",
  "Threat Awareness",
  "Endpoint & Network",
  "Data Protection",
  "Governance & AI",
  "Phishing Defense",
  "Password Hygiene",
  "Social Engineering",
  "Data Privacy & Compliance",
  "Device & Remote Security",
  "Incident Reporting",
  "General Security",
];

function createBlankQuestion(): McqQuestionDraft {
  return {
    prompt: "",
    explanation: "",
    options: [
      { text: "", isCorrect: true },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
    ],
  };
}

export function TrainingEditorForm({
  initialData,
}: {
  initialData?: TrainingInitialData;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialData?.id);

  const [trainingId, setTrainingId] = useState<string | null>(
    initialData?.id || null
  );
  const [status, setStatus] = useState(initialData?.status || "DRAFT");
  const [title, setTitle] = useState(initialData?.title || "");
  const [description, setDescription] = useState(
    initialData?.description || ""
  );
  const [category, setCategory] = useState(
    initialData?.category || "Identity & Access"
  );
  const [youtubeUrl, setYoutubeUrl] = useState(initialData?.youtubeUrl || "");
  const [durationMinutes, setDurationMinutes] = useState(
    initialData ? Math.floor(initialData.durationSeconds / 60) : 5
  );
  const [durationSecsRemainder, setDurationSecsRemainder] = useState(
    initialData ? initialData.durationSeconds % 60 : 0
  );
  const [passingScorePercent, setPassingScorePercent] = useState(
    initialData?.passingScorePercent ?? 80
  );
  const [maxAttempts, setMaxAttempts] = useState<string>(
    initialData?.maxAttempts ? String(initialData.maxAttempts) : ""
  );
  const [defaultDueDate, setDefaultDueDate] = useState(
    initialData?.defaultDueDate ? initialData.defaultDueDate.slice(0, 10) : ""
  );
  const [pauseOnTabBlur, setPauseOnTabBlur] = useState(
    initialData?.pauseOnTabBlur ?? true
  );
  const [allowRewind, setAllowRewind] = useState(
    initialData?.allowRewind ?? false
  );
  const [shuffleQuestions, setShuffleQuestions] = useState(
    initialData?.shuffleQuestions ?? true
  );
  const [questions, setQuestions] = useState<McqQuestionDraft[]>(
    initialData?.questions?.length
      ? initialData.questions
      : [createBlankQuestion()]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [showPublishModal, setShowPublishModal] = useState(false);

  const parsedVideoId = extractYouTubeVideoId(youtubeUrl);

  function updateQuestion(
    index: number,
    updater: (q: McqQuestionDraft) => McqQuestionDraft
  ) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? updater(q) : q)));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  function setCorrectOption(qIndex: number, optIndex: number) {
    updateQuestion(qIndex, (q) => ({
      ...q,
      options: q.options.map((opt, idx) => ({
        ...opt,
        isCorrect: idx === optIndex,
      })),
    }));
  }

  function addOption(qIndex: number) {
    updateQuestion(qIndex, (q) => {
      if (q.options.length >= 6) return q;
      return {
        ...q,
        options: [...q.options, { text: "", isCorrect: false }],
      };
    });
  }

  function removeOption(qIndex: number, optIndex: number) {
    updateQuestion(qIndex, (q) => {
      if (q.options.length <= 2) return q;
      const nextOpts = q.options.filter((_, idx) => idx !== optIndex);
      if (!nextOpts.some((o) => o.isCorrect) && nextOpts.length > 0) {
        nextOpts[0].isCorrect = true;
      }
      return { ...q, options: nextOpts };
    });
  }

  async function saveTraining(): Promise<string | null> {
    setError(null);
    setSavedMessage(null);

    if (!parsedVideoId) {
      setError("Please enter a valid YouTube link before saving.");
      return null;
    }

    const totalDuration = Math.max(
      10,
      Number(durationMinutes) * 60 + Number(durationSecsRemainder)
    );

    const cleanedQuestions = questions.map((q) => ({
      prompt: q.prompt.trim(),
      explanation: q.explanation.trim() || null,
      options: q.options
        .map((o) => ({ text: o.text.trim(), isCorrect: o.isCorrect }))
        .filter((o) => o.text.length > 0),
    }));

    for (let i = 0; i < cleanedQuestions.length; i++) {
      const q = cleanedQuestions[i];
      if (q.prompt.length < 3) {
        setError(`Question #${i + 1} needs a question prompt.`);
        return null;
      }
      if (q.options.length < 2) {
        setError(`Question #${i + 1} needs at least 2 filled answer options.`);
        return null;
      }
      if (!q.options.some((o) => o.isCorrect)) {
        setError(`Question #${i + 1} must have one correct answer selected.`);
        return null;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title,
        description,
        category,
        youtubeUrl,
        durationSeconds: totalDuration,
        passingScorePercent: Number(passingScorePercent),
        maxAttempts: maxAttempts.trim() === "" ? null : Number(maxAttempts),
        pauseOnTabBlur,
        allowRewind,
        shuffleQuestions,
        defaultDueDate: defaultDueDate || null,
        questions: cleanedQuestions,
      };

      const url = trainingId
        ? `/api/admin/trainings/${trainingId}`
        : "/api/admin/trainings";
      const method = trainingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to save training.");
        return null;
      }

      const savedId = data.training.id as string;
      setTrainingId(savedId);
      setSavedMessage("Training & MCQ questions saved successfully.");

      if (!isEditing) {
        router.replace(`/admin/trainings/${savedId}/edit`);
      }
      router.refresh();
      return savedId;
    } catch {
      setError("Network error while saving training.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndPublish() {
    const id = await saveTraining();
    if (id) {
      setShowPublishModal(true);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/trainings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            All trainings
          </Link>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
              status === "PUBLISHED"
                ? "text-emerald-700"
                : status === "ARCHIVED"
                ? "text-[#6b7487]"
                : "text-amber-700"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                status === "PUBLISHED"
                  ? "bg-emerald-600"
                  : status === "ARCHIVED"
                  ? "bg-[#6b7487]"
                  : "bg-amber-600"
              }`}
            />
            {status.charAt(0) + status.slice(1).toLowerCase()}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => saveTraining()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#eceff4] disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="h-4 w-4 text-[#4b5565]" strokeWidth={1.5} />
            )}
            <span>Save draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAndPublish}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-4 w-4" strokeWidth={1.5} />
            <span>
              {status === "PUBLISHED" ? "Save & assign" : "Save & publish"}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Section 1: Training Details & YouTube Video */}
      <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
        <div>
          <h2 className="text-base font-medium text-[#111827]">
            1. Module details and YouTube video
          </h2>
          <p className="text-xs text-[#6b7487] mt-0.5">
            Paste any public or <strong className="font-medium text-[#4b5565]">Unlisted</strong> YouTube link (ensure
            &ldquo;Allow embedding&rdquo; is enabled on YouTube)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">
              Training Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Q2 Phishing & Email Security Awareness"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700">
              Default Due Date (Optional)
            </label>
            <input
              type="date"
              value={defaultDueDate}
              onChange={(e) => setDefaultDueDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">
              Description *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what employees will learn and why this training is important..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* YouTube Link + Live Preview */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700">
              YouTube Video URL *
            </label>
            <div className="relative mt-1">
              <Youtube className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-red-500" />
              <input
                type="url"
                required
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {youtubeUrl.trim() && (
              <div className="mt-3">
                {parsedVideoId ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getYouTubeThumbnailUrl(parsedVideoId)}
                      alt="YouTube preview"
                      className="h-20 w-36 rounded-lg object-cover border border-slate-200"
                    />
                    <div className="text-xs">
                      <div className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valid YouTube Video Detected
                      </div>
                      <p className="mt-1 text-slate-600">
                        Video ID: <code className="font-mono">{parsedVideoId}</code>
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        Note: The player auto-detects exact duration when played,
                        and uses the estimated duration below as fallback.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-red-600">
                    Could not recognize a valid YouTube video ID from this URL.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Playback & Quiz Policy Settings */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Video Length (Min)
              </label>
              <input
                type="number"
                min={0}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Seconds
              </label>
              <input
                type="number"
                min={0}
                max={59}
                value={durationSecsRemainder}
                onChange={(e) =>
                  setDurationSecsRemainder(Number(e.target.value))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Passing Score (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={passingScorePercent}
                onChange={(e) => setPassingScorePercent(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700">
                Max Quiz Attempts
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(e.target.value)}
                placeholder="Unlimited"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={pauseOnTabBlur}
                onChange={(e) => setPauseOnTabBlur(e.target.checked)}
                className="mt-0.5 accent-blue-600"
              />
              <span>
                <strong className="block text-slate-900">
                  Auto-Pause on Tab Switch
                </strong>
                Pauses video if employee leaves the tab.
              </span>
            </label>

            <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={allowRewind}
                onChange={(e) => setAllowRewind(e.target.checked)}
                className="mt-0.5 accent-blue-600"
              />
              <span>
                <strong className="block text-slate-900">
                  Allow -10s Rewind
                </strong>
                Off = strictly Play/Pause only. Fast-forward is always blocked.
              </span>
            </label>

            <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="mt-0.5 accent-blue-600"
              />
              <span>
                <strong className="block text-slate-900">
                  Shuffle MCQ Order
                </strong>
                Randomizes questions &amp; choices per employee.
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Section 2: Interactive MCQ Question & Answer Builder */}
      <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-medium text-[#111827]">
              2. MCQ knowledge check ({questions.length} question
              {questions.length === 1 ? "" : "s"})
            </h2>
            <p className="text-xs text-[#6b7487] mt-0.5">
              Select the radio button next to the correct answer for each question
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setQuestions((prev) => [...prev, createBlankQuestion()])
            }
            className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add question</span>
          </button>
        </div>

        {questions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No questions yet. Click &ldquo;Add MCQ Question&rdquo; to create
            your assessment.
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q, qIdx) => (
              <div
                key={qIdx}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#111827]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0369a1] font-mono text-xs text-white tabular-nums">
                      {qIdx + 1}
                    </span>
                    Question {qIdx + 1}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={qIdx === 0}
                      onClick={() => moveQuestion(qIdx, -1)}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={qIdx === questions.length - 1}
                      onClick={() => moveQuestion(qIdx, 1)}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQuestion(qIdx)}
                      className="rounded-md p-1.5 text-red-500 hover:bg-red-50 cursor-pointer"
                      title="Delete Question"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Question Prompt *
                  </label>
                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) =>
                      updateQuestion(qIdx, (curr) => ({
                        ...curr,
                        prompt: e.target.value,
                      }))
                    }
                    placeholder="Enter the multiple-choice question..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Answer Options (select the correct answer)
                    </label>
                    {q.options.length < 6 && (
                      <button
                        type="button"
                        onClick={() => addOption(qIdx)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        + Add Option
                      </button>
                    )}
                  </div>

                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={opt.isCorrect}
                        onChange={() => setCorrectOption(qIdx, oIdx)}
                        title="Mark as correct answer"
                        className="h-4 w-4 accent-emerald-600 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) =>
                          updateQuestion(qIdx, (curr) => ({
                            ...curr,
                            options: curr.options.map((o, idx) =>
                              idx === oIdx ? { ...o, text: e.target.value } : o
                            ),
                          }))
                        }
                        placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                        className={`flex-1 rounded-lg border px-3 py-2 text-sm bg-white focus:outline-none ${
                          opt.isCorrect
                            ? "border-emerald-400 ring-1 ring-emerald-200"
                            : "border-slate-300 focus:border-blue-500"
                        }`}
                      />
                      {opt.isCorrect && (
                        <span className="hidden sm:inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Correct
                        </span>
                      )}
                      {q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeOption(qIdx, oIdx)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          title="Remove option"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Answer Explanation (Optional — shown after employee passes)
                  </label>
                  <input
                    type="text"
                    value={q.explanation}
                    onChange={(e) =>
                      updateQuestion(qIdx, (curr) => ({
                        ...curr,
                        explanation: e.target.value,
                      }))
                    }
                    placeholder="Briefly explain why the correct option is the right security practice..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2">
          <button
            type="button"
            onClick={() =>
              setQuestions((prev) => [...prev, createBlankQuestion()])
            }
            className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-900/12 bg-white px-4 text-sm font-medium text-[#111827] hover:bg-[#eceff4] cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add question</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAndPublish}
            className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-5 text-sm font-medium text-white hover:bg-[#075985] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-4 w-4" strokeWidth={1.5} />
            <span>Save and publish</span>
          </button>
        </div>
      </div>

      {showPublishModal && trainingId && (
        <PublishTrainingModal
          trainingId={trainingId}
          trainingTitle={title}
          defaultDueDate={defaultDueDate || null}
          onClose={() => setShowPublishModal(false)}
          onPublished={() => {
            setStatus("PUBLISHED");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
