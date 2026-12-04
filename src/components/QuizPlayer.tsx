"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Heart,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  Loader2,
  PauseCircle,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  AIProviderConfig,
  QuizQuestion,
  SavedQuizSession,
  TutorMessage,
  UserAnswer,
} from "@/types/quiz";
import {
  evaluateQuestionAnswer,
  QUESTION_TYPE_LABELS,
} from "@/lib/aiPrompts";
import { requestQuestionTutor } from "@/lib/clientQuizService";
import MathText from "@/components/MathText";
import ScratchpadPanel from "@/components/ScratchpadPanel";

interface QuizPlayerProps {
  session: SavedQuizSession;
  onUpdateSession: (updater: (prev: SavedQuizSession) => SavedQuizSession) => void;
  onFinishQuiz: () => void;
  onRequestMoreQuestions: (extraCount: number) => void;
  isStreamingMore: boolean;
  onStopStreaming: () => void;
  aiConfig: AIProviderConfig;
  hasServerProvider: boolean;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(
      2,
      "0"
    )}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function QuizPlayer({
  session,
  onUpdateSession,
  onFinishQuiz,
  onRequestMoreQuestions,
  isStreamingMore,
  onStopStreaming,
  aiConfig,
  hasServerProvider,
}: QuizPlayerProps) {
  const { blueprint, questions, answers, flaggedIds, currentIndex } = session;
  const currentQ: QuizQuestion | undefined = questions[currentIndex];
  const savedAns: UserAnswer | undefined = currentQ
    ? answers[currentQ.id]
    : undefined;

  const isExamMode = blueprint.mode === "exam";
  const isSurvivalMode = blueprint.mode === "survival";
  const isFlashcardMode = blueprint.mode === "flashcards";

  // Draft answer state for unsubmitted current question
  const [draftSingle, setDraftSingle] = useState<number | undefined>(undefined);
  const [draftMulti, setDraftMulti] = useState<number[]>([]);
  const [draftText, setDraftText] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [showMobilePalette, setShowMobilePalette] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);

  // Per-question countdown when timerType === 'per_question'
  const [perQRemaining, setPerQRemaining] = useState<number>(
    blueprint.timeLimitSeconds || 45
  );

  // AI Tutor contextual Q&A per question
  const [tutorOpen, setTutorOpen] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [tutorThreads, setTutorThreads] = useState<
    Record<string, TutorMessage[]>
  >({});
  const [tutorInput, setTutorInput] = useState("");
  const [tutorLoading, setTutorLoading] = useState(false);

  const questionStartRef = useRef<number>(Date.now());

  // Reset local draft state whenever user navigates to a different question
  useEffect(() => {
    if (!currentQ) return;
    const existing = answers[currentQ.id];
    setDraftSingle(existing?.selectedOptionIndex);
    setDraftMulti(existing?.selectedOptionIndices || []);
    setDraftText(existing?.textAnswer || "");
    setShowHint(Boolean(existing?.hintUsed));
    setFlashcardFlipped(false);
    setTutorOpen(false);
    setPerQRemaining(blueprint.timeLimitSeconds || 45);
    questionStartRef.current = Date.now();
  }, [currentQ?.id, blueprint.timeLimitSeconds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Global 1-second timer tick
  useEffect(() => {
    if (session.status === "completed") return;
    const interval = setInterval(() => {
      onUpdateSession((prev) => {
        const nextElapsed = prev.elapsedSeconds + 1;
        // Auto-finish if total exam timer expires
        if (
          prev.blueprint.mode === "exam" &&
          prev.blueprint.timerType === "total" &&
          prev.blueprint.timeLimitSeconds > 0 &&
          nextElapsed >= prev.blueprint.timeLimitSeconds
        ) {
          return {
            ...prev,
            elapsedSeconds: prev.blueprint.timeLimitSeconds,
            status: "completed",
          };
        }
        return { ...prev, elapsedSeconds: nextElapsed };
      });

      if (
        blueprint.mode === "exam" &&
        blueprint.timerType === "per_question" &&
        blueprint.timeLimitSeconds > 0
      ) {
        setPerQRemaining((r) => {
          if (r <= 1) {
            if (currentIndex < questions.length - 1) {
              onUpdateSession((prev) => ({
                ...prev,
                currentIndex: Math.min(
                  prev.questions.length - 1,
                  prev.currentIndex + 1
                ),
              }));
            } else {
              onFinishQuiz();
            }
            return blueprint.timeLimitSeconds;
          }
          return r - 1;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [
    session.status,
    blueprint.mode,
    blueprint.timerType,
    blueprint.timeLimitSeconds,
    currentIndex,
    questions.length,
    onUpdateSession,
    onFinishQuiz,
  ]);

  // Watch if exam auto-completed on timer expiry
  useEffect(() => {
    if (session.status === "completed") {
      onFinishQuiz();
    }
  }, [session.status, onFinishQuiz]);

  const goToQuestion = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(questions.length - 1, idx));
      onUpdateSession((prev) => ({ ...prev, currentIndex: clamped }));
      setShowMobilePalette(false);
    },
    [questions.length, onUpdateSession]
  );

  const toggleFlag = useCallback(() => {
    if (!currentQ) return;
    onUpdateSession((prev) => {
      const exists = prev.flaggedIds.includes(currentQ.id);
      const nextFlags = exists
        ? prev.flaggedIds.filter((id) => id !== currentQ.id)
        : [...prev.flaggedIds, currentQ.id];
      return { ...prev, flaggedIds: nextFlags };
    });
  }, [currentQ, onUpdateSession]);

  const commitAnswer = useCallback(
    (overrideSingle?: number) => {
      if (!currentQ) return;
      const singleVal =
        typeof overrideSingle === "number" ? overrideSingle : draftSingle;

      // Validate user actually picked/typed an answer
      if (
        (currentQ.type === "mcq" ||
          currentQ.type === "true_false" ||
          currentQ.type === "code_scenario") &&
        typeof singleVal !== "number"
      ) {
        return;
      }
      if (currentQ.type === "multi_select" && draftMulti.length === 0) {
        return;
      }
      if (currentQ.type === "fill_blank" && !draftText.trim()) {
        return;
      }

      const isCorrect = evaluateQuestionAnswer(currentQ, {
        selectedOptionIndex: singleVal,
        selectedOptionIndices: draftMulti,
        textAnswer: draftText,
      });

      const spentMs =
        (savedAns?.timeSpentMs || 0) + (Date.now() - questionStartRef.current);
      questionStartRef.current = Date.now();

      onUpdateSession((prev) => {
        const nextAnswers: Record<string, UserAnswer> = {
          ...prev.answers,
          [currentQ.id]: {
            questionId: currentQ.id,
            selectedOptionIndex: singleVal,
            selectedOptionIndices:
              currentQ.type === "multi_select" ? draftMulti : undefined,
            textAnswer:
              currentQ.type === "fill_blank" ? draftText.trim() : undefined,
            isCorrect,
            isSubmitted: true,
            timeSpentMs: spentMs,
            hintUsed: showHint,
          },
        };

        let nextStreak = prev.currentStreak;
        let nextBest = prev.bestStreak;
        let nextLives = prev.livesRemaining;
        let nextStatus = prev.status;

        // Only update live streak/lives on first submission in non-exam modes
        if (!prev.answers[currentQ.id]?.isSubmitted || prev.blueprint.mode === "exam") {
          if (isCorrect) {
            nextStreak = prev.currentStreak + 1;
            nextBest = Math.max(prev.bestStreak, nextStreak);
          } else {
            nextStreak = 0;
            if (prev.blueprint.mode === "survival") {
              nextLives = Math.max(0, prev.livesRemaining - 1);
              if (nextLives === 0) {
                nextStatus = "completed";
              }
            }
          }
        }

        return {
          ...prev,
          answers: nextAnswers,
          currentStreak: nextStreak,
          bestStreak: nextBest,
          livesRemaining: nextLives,
          status: nextStatus,
        };
      });

      // In Endless Mode, automatically trigger next batch when within 5 questions of the tail
      if (
        blueprint.endlessMode &&
        !isStreamingMore &&
        questions.length - currentIndex <= 6
      ) {
        onRequestMoreQuestions(10);
      }
    },
    [
      currentQ,
      draftSingle,
      draftMulti,
      draftText,
      savedAns?.timeSpentMs,
      showHint,
      onUpdateSession,
      blueprint.endlessMode,
      isStreamingMore,
      questions.length,
      currentIndex,
      onRequestMoreQuestions,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (!currentQ) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (currentIndex < questions.length - 1) goToQuestion(currentIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (currentIndex > 0) goToQuestion(currentIndex - 1);
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFlag();
      } else if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        setShowHint(true);
      } else if (
        currentQ.options &&
        currentQ.options.length > 0 &&
        (!savedAns?.isSubmitted || isExamMode)
      ) {
        const keyMap: Record<string, number> = {
          "1": 0,
          a: 0,
          "2": 1,
          b: 1,
          "3": 2,
          c: 2,
          "4": 3,
          d: 3,
          "5": 4,
          e: 4,
        };
        const optIdx = keyMap[e.key.toLowerCase()];
        if (typeof optIdx === "number" && optIdx < currentQ.options.length) {
          e.preventDefault();
          if (currentQ.type === "multi_select") {
            setDraftMulti((prev) =>
              prev.includes(optIdx)
                ? prev.filter((i) => i !== optIdx)
                : [...prev, optIdx]
            );
          } else {
            setDraftSingle(optIdx);
            if (isExamMode) {
              commitAnswer(optIdx);
            }
          }
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (!savedAns?.isSubmitted) {
            commitAnswer();
          } else if (currentIndex < questions.length - 1) {
            goToQuestion(currentIndex + 1);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentQ,
    currentIndex,
    questions.length,
    savedAns?.isSubmitted,
    isExamMode,
    goToQuestion,
    toggleFlag,
    commitAnswer,
  ]);

  const askTutor = async (promptText?: string) => {
    if (!currentQ || tutorLoading) return;
    const query = (promptText ?? tutorInput).trim();
    if (!query) return;

    const qId = currentQ.id;
    setTutorOpen(true);
    setTutorInput("");
    setTutorLoading(true);
    setTutorThreads((prev) => ({
      ...prev,
      [qId]: [...(prev[qId] || []), { role: "user", content: query }],
    }));

    try {
      const reply = await requestQuestionTutor({
        question: currentQ,
        userQuestion: query,
        providerConfig: aiConfig,
        hasServerProvider,
      });
      setTutorThreads((prev) => ({
        ...prev,
        [qId]: [...(prev[qId] || []), { role: "assistant", content: reply }],
      }));
    } catch {
      setTutorThreads((prev) => ({
        ...prev,
        [qId]: [
          ...(prev[qId] || []),
          {
            role: "assistant",
            content: currentQ.explanation,
          },
        ],
      }));
    } finally {
      setTutorLoading(false);
    }
  };

  if (!currentQ) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
        <p className="text-sm font-medium text-ink-secondary">
          Preparing your quiz workspace...
        </p>
      </div>
    );
  }

  const answeredCount = Object.values(answers).filter(
    (a) => a.isSubmitted
  ).length;
  const isFlagged = flaggedIds.includes(currentQ.id);
  const revealFeedback = Boolean(savedAns?.isSubmitted && !isExamMode);
  const currentTutorMessages = tutorThreads[currentQ.id] || [];

  const totalDisplayTarget = blueprint.endlessMode
    ? questions.length
    : Math.max(questions.length, session.targetQuestionCount);

  // Timer badge calculation
  const timerText = (() => {
    if (isExamMode && blueprint.timerType === "total" && blueprint.timeLimitSeconds > 0) {
      return formatClock(blueprint.timeLimitSeconds - session.elapsedSeconds);
    }
    if (isExamMode && blueprint.timerType === "per_question") {
      return `${perQRemaining}s`;
    }
    return formatClock(session.elapsedSeconds);
  })();

  const timerUrgent =
    isExamMode &&
    ((blueprint.timerType === "total" &&
      blueprint.timeLimitSeconds - session.elapsedSeconds <= 60) ||
      (blueprint.timerType === "per_question" && perQRemaining <= 10));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Live Streaming Batch Banner (shown when generating large quizzes in background) */}
      {isStreamingMore && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/10 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2.5 text-ink">
            <Loader2 className="h-4 w-4 animate-spin text-brand" />
            <span>
              <strong>Live AI Stream:</strong> {questions.length} of{" "}
              {blueprint.endlessMode ? "∞" : totalDisplayTarget} questions ready —
              keep answering while remaining batches generate!
            </span>
          </div>
          <button
            type="button"
            onClick={onStopStreaming}
            className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-canvas-elevated px-2.5 py-1 font-semibold text-ink-secondary hover:text-ink"
          >
            <PauseCircle className="h-3.5 w-3.5 text-brand" />
            <span>Stop Stream at {questions.length}</span>
          </button>
        </div>
      )}

      {/* Top Quiz Control Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-canvas-elevated px-4 py-3.5 shadow-sm sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-brand/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand">
              {blueprint.mode}
            </span>
            <h1 className="truncate font-display text-base font-bold text-ink sm:text-lg">
              {session.title}
            </h1>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
            <span className="font-mono tabular-nums">
              Question {currentIndex + 1} /{" "}
              {blueprint.endlessMode ? `${questions.length}+` : totalDisplayTarget}
            </span>
            <span>•</span>
            <span className="tabular-nums">{answeredCount} answered</span>
          </div>
        </div>

        {/* Stats + Add Questions + Finish */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Survival Lives */}
          {isSurvivalMode && (
            <div className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5">
              {[0, 1, 2].map((heartIdx) => (
                <Heart
                  key={heartIdx}
                  className={`h-4 w-4 ${
                    heartIdx < session.livesRemaining
                      ? "fill-rose-500 text-rose-500"
                      : "text-ink-muted/30"
                  }`}
                />
              ))}
            </div>
          )}

          {/* Streak Pill (Practice & Survival) */}
          {!isExamMode && session.currentStreak > 0 && (
            <div className="flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
              <Flame className="h-3.5 w-3.5 fill-current" />
              <span>{session.currentStreak}x</span>
            </div>
          )}

          {/* Clock */}
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs font-bold tabular-nums ${
              timerUrgent
                ? "animate-pulse border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-400"
                : "border-line bg-canvas text-ink-secondary"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{timerText}</span>
          </div>

          {/* + Add More Questions On-Demand Dropdown */}
          <div className="relative">
            <button
              type="button"
              disabled={isStreamingMore}
              onClick={() => setShowAddMenu((v) => !v)}
              title="Add more AI-generated questions to this quiz"
              className="inline-flex items-center gap-1 rounded-xl border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-brand hover:text-brand disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">More Qs</span>
            </button>
            {showAddMenu && (
              <div className="absolute right-0 z-30 mt-1.5 w-44 rounded-xl border border-line bg-canvas-elevated p-1.5 shadow-xl">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  Append Questions
                </div>
                {[5, 10, 25, 50].map((extra) => (
                  <button
                    key={extra}
                    type="button"
                    onClick={() => {
                      setShowAddMenu(false);
                      onRequestMoreQuestions(extra);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-ink hover:bg-brand/10 hover:text-brand"
                  >
                    <span>+{extra} Questions</span>
                    <Sparkles className="h-3 w-3 text-brand" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile Question Map Toggle */}
          <button
            type="button"
            onClick={() => setShowMobilePalette((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink-secondary lg:hidden"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>

          {/* Finish / Submit Quiz Button */}
          <button
            type="button"
            onClick={onFinishQuiz}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-1.5 text-xs font-bold text-canvas transition-opacity hover:opacity-90"
          >
            <Trophy className="h-3.5 w-3.5 text-brand-light" />
            <span>{isExamMode ? "Submit Exam" : "Finish & Report"}</span>
          </button>
        </div>
      </div>

      {/* Linear Progress Strip */}
      <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-canvas-subtle">
        <div
          className="h-full rounded-full bg-brand transition-all duration-300"
          style={{
            width: `${Math.min(
              100,
              Math.round(((currentIndex + 1) / Math.max(1, totalDisplayTarget)) * 100)
            )}%`,
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* MAIN QUESTION STAGE (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* FLASHCARD MODE RENDERER */}
          {isFlashcardMode ? (
            <div className="rounded-2xl border border-line bg-canvas-elevated p-6 shadow-sm sm:p-8">
              <div className="mb-4 flex items-center justify-between">
                <span className="rounded-lg bg-canvas-subtle px-2.5 py-1 text-xs font-semibold text-ink-secondary">
                  {currentQ.subtopic} •{" "}
                  <span className="capitalize">{currentQ.difficulty}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFlashcardFlipped((f) => !f)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand/40 bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{flashcardFlipped ? "Show Prompt" : "Flip Answer"}</span>
                </button>
              </div>

              <div
                onClick={() => setFlashcardFlipped((f) => !f)}
                className="flex min-h-[250px] cursor-pointer flex-col justify-center rounded-2xl border border-dashed border-line-strong bg-canvas p-6 transition-all hover:border-brand/50"
              >
                {!flashcardFlipped ? (
                  <div className="space-y-4">
                    <div className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                      Front • Prompt (Click card to flip)
                    </div>
                    <h2 className="text-lg font-semibold leading-relaxed text-ink sm:text-xl">
                      {currentQ.question}
                    </h2>
                    {currentQ.codeSnippet && (
                      <pre className="overflow-x-auto rounded-xl border border-line bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
                        <code>{currentQ.codeSnippet}</code>
                      </pre>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Back • Verified Answer & Explanation
                    </div>
                    <div className="text-lg font-bold text-ink">
                      {currentQ.type === "fill_blank"
                        ? (currentQ.acceptableAnswers || []).join(" / ")
                        : currentQ.type === "multi_select"
                        ? (currentQ.correctOptionIndices || [])
                            .map((i) => currentQ.options?.[i])
                            .join(" • ")
                        : currentQ.options?.[currentQ.correctOptionIndex ?? 0]}
                    </div>
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {currentQ.explanation}
                    </p>
                  </div>
                )}
              </div>

              {/* Self-Assessment Buttons in Flashcard Mode */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">
                  Did you recall this accurately?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSession((prev) => ({
                        ...prev,
                        answers: {
                          ...prev.answers,
                          [currentQ.id]: {
                            questionId: currentQ.id,
                            isCorrect: false,
                            isSubmitted: true,
                            timeSpentMs: 3000,
                          },
                        },
                        currentIndex: Math.min(
                          prev.questions.length - 1,
                          prev.currentIndex + 1
                        ),
                      }));
                    }}
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-400"
                  >
                    Need Review
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSession((prev) => ({
                        ...prev,
                        answers: {
                          ...prev.answers,
                          [currentQ.id]: {
                            questionId: currentQ.id,
                            isCorrect: true,
                            isSubmitted: true,
                            timeSpentMs: 3000,
                          },
                        },
                        currentIndex: Math.min(
                          prev.questions.length - 1,
                          prev.currentIndex + 1
                        ),
                      }));
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    Got It Right
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* STANDARD INTERACTIVE QUESTION CARD (Practice, Exam, Survival) */
            <div className="rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm sm:p-7">
              {/* Question Meta Header */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-canvas-subtle px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-secondary">
                    {QUESTION_TYPE_LABELS[currentQ.type]}
                  </span>
                  <span className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink-secondary">
                    {currentQ.subtopic}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      currentQ.difficulty === "expert" ||
                      currentQ.difficulty === "hard"
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        : currentQ.difficulty === "intermediate"
                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {currentQ.difficulty}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowScratchpad((s) => !s)}
                    title="Toggle Rough Work Sketchpad & Scientific Calculator"
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      showScratchpad
                        ? "border-brand bg-brand/10 text-brand"
                        : "border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Rough / Calc</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    title="Toggle Hint (Shortcut: H)"
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      showHint
                        ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    <span>Hint</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleFlag}
                    title="Flag for Review (Shortcut: F)"
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isFlagged
                        ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                        : "border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Bookmark
                      className={`h-3.5 w-3.5 ${isFlagged ? "fill-current" : ""}`}
                    />
                    <span>{isFlagged ? "Flagged" : "Flag"}</span>
                  </button>
                </div>
              </div>

              {/* Question Stem */}
              <h2 className="whitespace-pre-line text-base font-semibold leading-relaxed text-ink sm:text-lg">
                <MathText text={currentQ.question} />
              </h2>

              {/* Optional Code / Scenario Block */}
              {currentQ.codeSnippet && (
                <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                  {currentQ.codeLanguage && (
                    <div className="border-b border-zinc-800 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      {currentQ.codeLanguage}
                    </div>
                  )}
                  <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-zinc-100">
                    <code>{currentQ.codeSnippet}</code>
                  </pre>
                </div>
              )}

              {/* Hint Box */}
              {showHint && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div>
                    <strong>Concept Hint:</strong> <MathText text={currentQ.hint} />
                  </div>
                </div>
              )}

              {/* Inline Rough Sketchpad & Scientific Calculator */}
              {showScratchpad && (
                <div className="mt-4">
                  <ScratchpadPanel onClose={() => setShowScratchpad(false)} />
                </div>
              )}

              {/* ANSWER INPUT CONTROLS */}
              <div className="mt-6 space-y-2.5">
                {currentQ.type === "fill_blank" ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      disabled={revealFeedback}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && draftText.trim()) {
                          e.preventDefault();
                          commitAnswer();
                        }
                      }}
                      placeholder="Type your exact answer here and press Enter..."
                      className="w-full rounded-xl border border-line bg-canvas px-4 py-3.5 text-sm font-medium text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:opacity-75"
                    />
                    {revealFeedback && (
                      <div
                        className={`rounded-xl border px-4 py-3 text-xs ${
                          savedAns?.isCorrect
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                            : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-300"
                        }`}
                      >
                        <strong>Accepted Answer(s):</strong>{" "}
                        {(currentQ.acceptableAnswers || []).join("  •  ")}
                      </div>
                    )}
                  </div>
                ) : (
                  (currentQ.options || []).map((optionText, optIdx) => {
                    const letter = String.fromCharCode(65 + optIdx);
                    const isMulti = currentQ.type === "multi_select";
                    const isSelected = isMulti
                      ? draftMulti.includes(optIdx)
                      : draftSingle === optIdx;

                    const isOptionCorrect = isMulti
                      ? Boolean(currentQ.correctOptionIndices?.includes(optIdx))
                      : currentQ.correctOptionIndex === optIdx;

                    let cardStyle =
                      "border-line bg-canvas hover:border-line-strong text-ink";
                    if (revealFeedback) {
                      if (isOptionCorrect) {
                        cardStyle =
                          "border-emerald-500 bg-emerald-500/10 text-ink ring-1 ring-emerald-500/40";
                      } else if (isSelected && !isOptionCorrect) {
                        cardStyle =
                          "border-rose-500 bg-rose-500/10 text-ink ring-1 ring-rose-500/40";
                      } else {
                        cardStyle = "border-line bg-canvas/60 text-ink-muted opacity-75";
                      }
                    } else if (isSelected) {
                      cardStyle =
                        "border-brand bg-brand/10 text-ink ring-1 ring-brand/50";
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={revealFeedback}
                        onClick={() => {
                          if (isMulti) {
                            const next = draftMulti.includes(optIdx)
                              ? draftMulti.filter((i) => i !== optIdx)
                              : [...draftMulti, optIdx];
                            setDraftMulti(next);
                          } else {
                            setDraftSingle(optIdx);
                            if (isExamMode) {
                              commitAnswer(optIdx);
                            }
                          }
                        }}
                        className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left text-sm transition-all ${cardStyle}`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                              revealFeedback && isOptionCorrect
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : revealFeedback && isSelected && !isOptionCorrect
                                ? "border-rose-600 bg-rose-600 text-white"
                                : isSelected
                                ? "border-brand bg-brand text-white"
                                : "border-line-strong bg-canvas-elevated text-ink-secondary"
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="pt-0.5 leading-relaxed">
                            <MathText text={optionText} />
                          </span>
                        </div>

                        {revealFeedback && isOptionCorrect && (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {revealFeedback && isSelected && !isOptionCorrect && (
                          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Action Footer Inside Question Card */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => goToQuestion(currentIndex - 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-4 py-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-line-strong hover:text-ink disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-2.5">
                  {/* Submit / Save Answer button */}
                  {(!savedAns?.isSubmitted ||
                    (isExamMode && currentQ.type !== "mcq" && currentQ.type !== "true_false")) && (
                    <button
                      type="button"
                      onClick={() => commitAnswer()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-hover"
                    >
                      <span>{isExamMode ? "Save Response" : "Check Answer"}</span>
                    </button>
                  )}

                  {currentIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => goToQuestion(currentIndex + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-canvas px-4 py-2.5 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand"
                    >
                      <span>Next Question</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : isStreamingMore ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand/30 bg-brand/10 px-4 py-2.5 text-xs font-semibold text-brand">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Next batch arriving...</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={onFinishQuiz}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-5 py-2.5 text-xs font-bold text-canvas hover:opacity-90"
                    >
                      <Trophy className="h-3.5 w-3.5 text-brand-light" />
                      <span>View Final Scorecard</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* INSTANT EXPLANATION + AI TUTOR PANEL (Shown in Practice/Survival after answering) */}
          {revealFeedback && (
            <div className="rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {savedAns?.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                  )}
                  <h3 className="font-display text-base font-bold text-ink">
                    {savedAns?.isCorrect
                      ? "Spot On — Correct!"
                      : "Not Quite — Concept Review"}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setTutorOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-300"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Ask AI Tutor About This</span>
                </button>
              </div>

              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                <MathText text={currentQ.explanation} />
              </p>

              {/* Contextual AI Tutor Q&A Drawer */}
              {tutorOpen && (
                <div className="mt-4 space-y-3 rounded-xl border border-line bg-canvas p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Explain step-by-step from first principles",
                      "Why are the distractor options wrong?",
                      "Give me a quick intuition / memory hook",
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => askTutor(chip)}
                        className="rounded-lg border border-line bg-canvas-elevated px-2.5 py-1 text-[11px] font-semibold text-ink-secondary hover:border-brand hover:text-brand"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {currentTutorMessages.length > 0 && (
                    <div className="max-h-60 space-y-2.5 overflow-y-auto pt-1">
                      {currentTutorMessages.map((tm, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                            tm.role === "user"
                              ? "ml-8 bg-ink text-canvas"
                              : "mr-4 border border-line bg-canvas-elevated text-ink"
                          }`}
                        >
                          {tm.content}
                        </div>
                      ))}
                    </div>
                  )}

                  {tutorLoading && (
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
                      <span>AI Tutor is analyzing this question...</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tutorInput}
                      onChange={(e) => setTutorInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          askTutor();
                        }
                      }}
                      placeholder="Ask any follow-up doubt on this question..."
                      className="flex-1 rounded-xl border border-line bg-canvas-elevated px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => askTutor()}
                      disabled={!tutorInput.trim() || tutorLoading}
                      className="rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: QUESTION PALETTE NAVIGATOR (4 cols) */}
        <aside
          className={`lg:col-span-4 ${
            showMobilePalette ? "block" : "hidden lg:block"
          }`}
        >
          <div className="sticky top-24 rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Question Palette
              </h3>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {answeredCount}/{questions.length} done
              </span>
            </div>

            <div className="max-h-[340px] overflow-y-auto pr-1">
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-6">
                {questions.map((q, idx) => {
                  const ans = answers[q.id];
                  const flagged = flaggedIds.includes(q.id);
                  const active = idx === currentIndex;

                  let cellClass =
                    "border-line bg-canvas text-ink-secondary hover:border-line-strong";
                  if (ans?.isSubmitted) {
                    if (isExamMode) {
                      cellClass =
                        "border-brand/50 bg-brand/15 text-brand font-bold";
                    } else if (ans.isCorrect) {
                      cellClass =
                        "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold";
                    } else {
                      cellClass =
                        "border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold";
                    }
                  }
                  if (active) {
                    cellClass += " ring-2 ring-ink";
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`relative flex h-9 items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-all ${cellClass}`}
                    >
                      {idx + 1}
                      {flagged && (
                        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-2 ring-canvas-elevated" />
                      )}
                    </button>
                  );
                })}

                {/* Placeholder queued slots while streaming */}
                {isStreamingMore &&
                  !blueprint.endlessMode &&
                  Array.from({
                    length: Math.min(
                      18,
                      Math.max(0, totalDisplayTarget - questions.length)
                    ),
                  }).map((_, idx) => (
                    <div
                      key={`pending_${idx}`}
                      className="flex h-9 items-center justify-center rounded-lg border border-dashed border-line font-mono text-[11px] text-ink-muted/40"
                    >
                      {questions.length + idx + 1}
                    </div>
                  ))}
              </div>
            </div>

            {/* Legend + Keyboard Hints */}
            <div className="mt-4 space-y-2 border-t border-line pt-3.5 text-[11px] text-ink-muted">
              <div className="flex flex-wrap gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/50" />
                  {isExamMode ? "Saved" : "Correct"}
                </span>
                {!isExamMode && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/50" />
                    Incorrect
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                  Flagged
                </span>
              </div>
              <div className="hidden items-center gap-1.5 pt-1 font-mono text-[10px] lg:flex">
                <Eye className="h-3 w-3" />
                <span>Shortcuts: A-D select • Enter check • ←/→ nav • H hint</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
