"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  Award,
  Lock,
  Loader2,
  RefreshCw,
  AlertCircle,
  ClipboardCheck,
} from "lucide-react";

interface QuizOption {
  id: string;
  text: string;
}

interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
}

interface QuizMeta {
  passingScorePercent: number;
  maxAttempts: number | null;
  attemptsUsed: number;
  completed: boolean;
  certificateCode: string | null;
  questions: QuizQuestion[];
}

interface SubmitResult {
  attemptNumber: number;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  passingScorePercent: number;
  passed: boolean;
  certificateCode: string | null;
  attemptsRemaining: number | null;
  review: Array<{
    questionId: string;
    prompt: string;
    selectedText: string;
    isCorrect: boolean;
    explanation: string | null;
  }>;
}

export function QuizRunner({
  assignmentId,
  videoCompleted,
  onPassed,
}: {
  assignmentId: string;
  videoCompleted: boolean;
  onPassed?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [quiz, setQuiz] = useState<QuizMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const loadQuiz = useCallback(async () => {
    if (!videoCompleted) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/quiz`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load quiz.");
      } else {
        setQuiz(data);
        setAnswers({});
        setResult(null);
      }
    } catch {
      setError("Network error while loading assessment.");
    } finally {
      setLoading(false);
    }
  }, [assignmentId, videoCompleted]);

  useEffect(() => {
    if (videoCompleted) {
      loadQuiz();
    }
  }, [videoCompleted, loadQuiz]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quiz) return;
    if (Object.keys(answers).length < quiz.questions.length) {
      setError("Please select an answer for every question before submitting.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to grade quiz.");
        return;
      }
      setResult(data);
      if (data.passed && onPassed) {
        onPassed();
      }
    } catch {
      setError("Network error while submitting quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!videoCompleted) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Lock className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-slate-900">
          Knowledge Check Locked
        </h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
          Watch the complete training video above to unlock the multiple-choice
          questions. Your progress is saved automatically.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600 mr-2" />
        Loading MCQ assessment...
      </div>
    );
  }

  if (result) {
    return (
      <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 shadow-2xs">
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl p-4 sm:p-5 ${
            result.passed
              ? "bg-emerald-50/80 border border-emerald-200"
              : "bg-red-50/80 border border-red-200"
          }`}
        >
          <div className="flex items-start gap-3">
            {result.passed ? (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700 mt-0.5" strokeWidth={1.5} />
            ) : (
              <XCircle className="h-6 w-6 shrink-0 text-red-700 mt-0.5" strokeWidth={1.5} />
            )}
            <div>
              <h3
                className={`text-base font-medium ${
                  result.passed ? "text-emerald-950" : "text-red-950"
                }`}
              >
                {result.passed ? "Assessment passed" : "Not passed — try again"}
              </h3>
              <p
                className={`mt-1 text-sm tabular-nums ${
                  result.passed ? "text-emerald-800" : "text-red-800"
                }`}
              >
                Score:{" "}
                <strong className="font-mono font-medium">
                  {result.scorePercent}%
                </strong>{" "}
                ({result.correctCount} of {result.totalQuestions} correct ·{" "}
                {result.passingScorePercent}% required)
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            {result.passed ? (
              <>
                <Link
                  href={`/trainings/${assignmentId}/certificate`}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  <Award className="h-4 w-4" strokeWidth={1.5} />
                  <span>View certificate</span>
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-900/12 bg-white px-4 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
                >
                  My training
                </Link>
              </>
            ) : result.attemptsRemaining === null ||
              result.attemptsRemaining > 0 ? (
              <button
                type="button"
                onClick={loadQuiz}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0369a1] px-4 text-sm font-medium text-white hover:bg-[#075985] cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
                <span>
                  Retake quiz
                  {result.attemptsRemaining !== null &&
                    ` (${result.attemptsRemaining} left)`}
                </span>
              </button>
            ) : (
              <span className="text-xs font-medium text-red-700">
                Maximum attempts reached. Contact your administrator.
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <h4 className="text-sm font-medium text-[#111827]">Question review</h4>
          {result.review.map((item, idx) => (
            <div
              key={item.questionId}
              className={`rounded-xl border p-4 ${
                item.isCorrect
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-red-200 bg-red-50/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">
                  {idx + 1}. {item.prompt}
                </p>
                {item.isCorrect ? (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Correct
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                    Incorrect
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Your answer: <strong>{item.selectedText}</strong>
              </p>
              {item.explanation && (
                <p className="mt-2 rounded-lg bg-white/80 p-2.5 text-xs text-slate-700 border border-slate-200">
                  <strong>Explanation:</strong> {item.explanation}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!quiz) {
    return error ? (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    ) : null;
  }

  const attemptsExhausted =
    quiz.maxAttempts !== null &&
    quiz.attemptsUsed >= quiz.maxAttempts &&
    !quiz.completed;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Training Knowledge Check (MCQ)
            </h3>
            <p className="text-xs text-slate-500">
              {quiz.questions.length} questions · Minimum passing score:{" "}
              <strong>{quiz.passingScorePercent}%</strong>
              {quiz.maxAttempts !== null &&
                ` · Attempts used: ${quiz.attemptsUsed}/${quiz.maxAttempts}`}
            </p>
          </div>
        </div>

        {quiz.completed && (
          <Link
            href={`/trainings/${assignmentId}/certificate`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Award className="h-4 w-4" />
            Passed — View Certificate
          </Link>
        )}
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {attemptsExhausted ? (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          You have used all {quiz.maxAttempts} attempts for this assessment.
          Please reach out to your Security Administrator to reset or review
          your training.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {quiz.questions.map((q, index) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-5"
            >
              <p className="text-sm font-semibold text-slate-900">
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  {index + 1}
                </span>
                {q.prompt}
              </p>

              <div className="mt-3.5 space-y-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-3 rounded-lg border p-3 text-sm transition cursor-pointer ${
                        selected
                          ? "border-blue-600 bg-blue-50 text-blue-950 ring-1 ring-blue-600"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${q.id}`}
                        value={opt.id}
                        checked={selected}
                        onChange={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                        }
                        className="mt-0.5 h-4 w-4 accent-blue-600"
                      />
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              Answered {Object.keys(answers).length} of {quiz.questions.length}{" "}
              questions
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Grading Answers...
                </>
              ) : (
                "Submit Assessment"
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
