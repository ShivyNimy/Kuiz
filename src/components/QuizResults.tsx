"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  FileJson,
  FileText,
  Flame,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { QuizBlueprint, QuizQuestion, SavedQuizSession } from "@/types/quiz";
import { formatQuizAsMarkdown } from "@/lib/clientQuizService";

interface QuizResultsProps {
  session: SavedQuizSession;
  onRetakeFull: () => void;
  onRetryMistakes: (missedQuestions: QuizQuestion[]) => void;
  onPracticeWeakTopics: (bp: QuizBlueprint) => void;
  onContinueWithMore: (extraCount: number) => void;
  onNewQuiz: () => void;
}

type ReviewFilter = "all" | "incorrect" | "correct" | "skipped" | "flagged";

export default function QuizResults({
  session,
  onRetakeFull,
  onRetryMistakes,
  onPracticeWeakTopics,
  onContinueWithMore,
  onNewQuiz,
}: QuizResultsProps) {
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const stats = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let skipped = 0;
    const subtopicMap: Record<
      string,
      { total: number; correct: number }
    > = {};
    const missedQuestions: QuizQuestion[] = [];

    for (const q of session.questions) {
      const sub = q.subtopic || "General";
      if (!subtopicMap[sub]) subtopicMap[sub] = { total: 0, correct: 0 };
      subtopicMap[sub].total += 1;

      const ans = session.answers[q.id];
      if (!ans || !ans.isSubmitted) {
        skipped += 1;
        missedQuestions.push(q);
      } else if (ans.isCorrect) {
        correct += 1;
        subtopicMap[sub].correct += 1;
      } else {
        incorrect += 1;
        missedQuestions.push(q);
      }
    }

    const total = Math.max(1, session.questions.length);
    const accuracy = Math.round((correct / total) * 100);
    const netMarks = session.blueprint.negativeMarking
      ? correct * 4 - incorrect * 1
      : correct;
    const maxMarks = session.blueprint.negativeMarking ? total * 4 : total;

    const subtopicList = Object.entries(subtopicMap)
      .map(([name, val]) => ({
        name,
        total: val.total,
        correct: val.correct,
        pct: Math.round((val.correct / Math.max(1, val.total)) * 100),
      }))
      .sort((a, b) => a.pct - b.pct);

    return {
      correct,
      incorrect,
      skipped,
      total: session.questions.length,
      accuracy,
      netMarks,
      maxMarks,
      subtopicList,
      missedQuestions,
    };
  }, [session]);

  const weakSubtopics = stats.subtopicList
    .filter((s) => s.pct < 80)
    .map((s) => s.name);

  const filteredQuestions = useMemo(() => {
    return session.questions.filter((q) => {
      const ans = session.answers[q.id];
      if (filter === "correct") return Boolean(ans?.isSubmitted && ans.isCorrect);
      if (filter === "incorrect")
        return Boolean(ans?.isSubmitted && !ans.isCorrect);
      if (filter === "skipped") return !ans || !ans.isSubmitted;
      if (filter === "flagged") return session.flaggedIds.includes(q.id);
      return true;
    });
  }, [session, filter]);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMarkdown = () => {
    const md = formatQuizAsMarkdown(session, true);
    const slug = session.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadFile(`${slug || "kuiz"}-study-sheet.md`, md, "text/markdown");
  };

  const handleExportJSON = () => {
    const slug = session.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadFile(
      `${slug || "kuiz"}.json`,
      JSON.stringify(session, null, 2),
      "application/json"
    );
  };

  const mins = Math.floor(session.elapsedSeconds / 60);
  const secs = session.elapsedSeconds % 60;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      {/* Top Mastery Summary Banner */}
      <div className="print-card rounded-2xl border border-line bg-canvas-elevated p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-brand">
              <Award className="h-3.5 w-3.5" />
              <span>Assessment Complete • {session.engineUsed}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              {session.title}
            </h1>
            <p className="text-sm text-ink-secondary">
              {stats.total} questions •{" "}
              <span className="capitalize">{session.blueprint.difficulty}</span>{" "}
              difficulty •{" "}
              <span className="capitalize">{session.blueprint.mode}</span> mode
            </p>
          </div>

          {/* Accuracy Ring + Score Callout */}
          <div className="flex items-center gap-5 rounded-2xl border border-line bg-canvas p-4 sm:px-6">
            <div className="text-center">
              <div className="font-display text-4xl font-bold text-brand tabular-nums">
                {stats.accuracy}%
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Accuracy
              </div>
            </div>
            <div className="h-12 w-px bg-line" />
            <div>
              <div className="font-mono text-xl font-bold text-ink tabular-nums">
                {stats.netMarks} / {stats.maxMarks}
              </div>
              <div className="text-xs text-ink-muted">
                {session.blueprint.negativeMarking
                  ? "Net Marks (+4 / -1)"
                  : "Questions Correct"}
              </div>
            </div>
          </div>
        </div>

        {/* 4 Metric Tiles */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-line bg-canvas p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>Correct</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
              {stats.correct}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <XCircle className="h-4 w-4" />
              <span>Incorrect</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
              {stats.incorrect}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Clock className="h-4 w-4" />
              <span>Time Elapsed</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
              {mins}m {secs}s
            </div>
          </div>

          <div className="rounded-xl border border-line bg-canvas p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Flame className="h-4 w-4" />
              <span>Best Streak</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
              {session.bestStreak}x
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="no-print mt-6 flex flex-wrap items-center gap-2.5 border-t border-line pt-6">
          <button
            type="button"
            onClick={() => onContinueWithMore(10)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Continue (+10 More Questions)</span>
          </button>

          {weakSubtopics.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPracticeWeakTopics({
                  ...session.blueprint,
                  title: `Targeted Mastery: ${weakSubtopics
                    .slice(0, 2)
                    .join(" & ")}`,
                  topic: `${session.blueprint.topic} — Focus strictly on weak areas: ${weakSubtopics
                    .slice(0, 4)
                    .join(", ")}`,
                  questionCount: 15,
                  mode: "practice",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2.5 text-xs font-bold text-brand hover:bg-brand/15"
            >
              <Target className="h-4 w-4" />
              <span>AI Practice Weak Areas</span>
            </button>
          )}

          {stats.missedQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => onRetryMistakes(stats.missedQuestions)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-4 py-2.5 text-xs font-semibold text-ink hover:border-brand"
            >
              <RefreshCw className="h-3.5 w-3.5 text-brand" />
              <span>Retry Mistakes ({stats.missedQuestions.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRetakeFull}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs font-semibold text-ink-secondary hover:text-ink"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retake All</span>
          </button>

          <button
            type="button"
            onClick={onNewQuiz}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs font-semibold text-ink-secondary hover:text-ink"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand" />
            <span>New Quiz</span>
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtopic Breakdown */}
      {stats.subtopicList.length > 1 && (
        <div className="print-card rounded-2xl border border-line bg-canvas-elevated p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-brand" />
            <h2 className="font-display text-base font-bold text-ink">
              Subtopic Mastery Breakdown
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {stats.subtopicList.map((st) => (
              <div
                key={st.name}
                className="rounded-xl border border-line bg-canvas p-3.5"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="truncate font-semibold text-ink">
                    {st.name}
                  </span>
                  <span className="font-mono font-bold text-ink-secondary tabular-nums">
                    {st.correct}/{st.total} ({st.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-canvas-subtle">
                  <div
                    className={`h-full rounded-full ${
                      st.pct >= 75
                        ? "bg-emerald-500"
                        : st.pct >= 45
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${st.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Question-by-Question Answer Key & Review */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-ink">
            Detailed Answer Key & Explanations
          </h2>
          <div className="no-print flex flex-wrap gap-1.5 rounded-xl border border-line bg-canvas-subtle p-1">
            {(
              [
                { id: "all", label: `All (${stats.total})` },
                { id: "incorrect", label: `Mistakes (${stats.incorrect})` },
                { id: "correct", label: `Correct (${stats.correct})` },
                { id: "skipped", label: `Skipped (${stats.skipped})` },
                {
                  id: "flagged",
                  label: `Flagged (${session.flaggedIds.length})`,
                },
              ] as { id: ReviewFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  filter === tab.id
                    ? "bg-canvas-elevated text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const ans = session.answers[q.id];
            const isSubmitted = Boolean(ans?.isSubmitted);
            const isCorrect = Boolean(ans?.isCorrect);

            const correctDisplay =
              q.type === "fill_blank"
                ? (q.acceptableAnswers || []).join(" / ")
                : q.type === "multi_select"
                ? (q.correctOptionIndices || [])
                    .map(
                      (i) =>
                        `${String.fromCharCode(65 + i)}. ${q.options?.[i] || ""}`
                    )
                    .join("  •  ")
                : `${String.fromCharCode(
                    65 + (q.correctOptionIndex ?? 0)
                  )}. ${q.options?.[q.correctOptionIndex ?? 0] || ""}`;

            const userDisplay = !isSubmitted
              ? "Skipped"
              : q.type === "fill_blank"
              ? ans?.textAnswer || "—"
              : q.type === "multi_select"
              ? (ans?.selectedOptionIndices || [])
                  .map(
                    (i) =>
                      `${String.fromCharCode(65 + i)}. ${q.options?.[i] || ""}`
                  )
                  .join("  •  ")
              : `${String.fromCharCode(
                  65 + (ans?.selectedOptionIndex ?? 0)
                )}. ${q.options?.[ans?.selectedOptionIndex ?? 0] || ""}`;

            return (
              <div
                key={q.id}
                className="print-card rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink-muted">
                      Q{q.index + 1}
                    </span>
                    <span className="rounded-md bg-canvas-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
                      {q.subtopic}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      !isSubmitted
                        ? "bg-canvas-subtle text-ink-muted"
                        : isCorrect
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {!isSubmitted
                      ? "Skipped"
                      : isCorrect
                      ? "Correct"
                      : "Incorrect"}
                  </span>
                </div>

                <p className="whitespace-pre-line text-sm font-semibold leading-relaxed text-ink sm:text-base">
                  {q.question}
                </p>

                {q.codeSnippet && (
                  <pre className="mt-3 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-xs text-zinc-100">
                    <code>{q.codeSnippet}</code>
                  </pre>
                )}

                <div className="mt-4 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                  <div
                    className={`rounded-xl border p-3 ${
                      isSubmitted && isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/10"
                        : isSubmitted
                        ? "border-rose-500/30 bg-rose-500/10"
                        : "border-line bg-canvas"
                    }`}
                  >
                    <div className="font-semibold text-ink-muted">
                      Your Response:
                    </div>
                    <div className="mt-0.5 font-medium text-ink">
                      {userDisplay}
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Correct Answer:
                    </div>
                    <div className="mt-0.5 font-semibold text-ink">
                      {correctDisplay}
                    </div>
                  </div>
                </div>

                <div className="mt-3 whitespace-pre-line rounded-xl bg-canvas p-3.5 text-xs leading-relaxed text-ink-secondary">
                  <strong className="text-ink">Worked Solution: </strong>
                  {q.explanation}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
