"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Navbar, { AppView } from "@/components/Navbar";
import AISettingsModal from "@/components/AISettingsModal";
import QuizStudio from "@/components/QuizStudio";
import AIArchitectChat from "@/components/AIArchitectChat";
import QuizPlayer from "@/components/QuizPlayer";
import QuizResults from "@/components/QuizResults";
import QuizLibrary from "@/components/QuizLibrary";
import {
  AIProviderConfig,
  QuizBlueprint,
  QuizQuestion,
  SavedQuizSession,
} from "@/types/quiz";
import {
  DEFAULT_AI_CONFIG,
  deleteSavedSession,
  loadAIConfig,
  loadSavedSessions,
  requestQuizBatch,
  saveAIConfig,
  upsertSavedSession,
} from "@/lib/clientQuizService";

const INITIAL_BLUEPRINT: QuizBlueprint = {
  topic: "",
  sourceMode: "topic",
  sourceText: "",
  customInstructions: "",
  language: "English",
  questionCount: 15,
  endlessMode: false,
  questionTypes: ["mcq", "true_false"],
  difficulty: "adaptive",
  mode: "practice",
  timerType: "none",
  timeLimitSeconds: 0,
  negativeMarking: false,
};

export default function HomePage() {
  const [activeView, setActiveView] = useState<AppView>("studio");
  const [blueprint, setBlueprint] = useState<QuizBlueprint>(INITIAL_BLUEPRINT);
  const [activeSession, setActiveSession] = useState<SavedQuizSession | null>(
    null
  );
  const [savedSessions, setSavedSessions] = useState<SavedQuizSession[]>([]);

  // AI configuration & server check
  const [aiConfig, setAiConfig] = useState<AIProviderConfig>(DEFAULT_AI_CONFIG);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [hasServerProvider, setHasServerProvider] = useState(false);
  const [serverProviderName, setServerProviderName] = useState<string | null>(
    null
  );

  // Generation & background batch streaming state
  const [isGeneratingInitial, setIsGeneratingInitial] = useState(false);
  const [isStreamingMore, setIsStreamingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const stopStreamingRef = useRef(false);
  const activeSessionRef = useRef<SavedQuizSession | null>(null);

  // Theme state
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  // Hydrate saved state on mount
  useEffect(() => {
    setAiConfig(loadAIConfig());
    setSavedSessions(loadSavedSessions());

    const storedTheme = localStorage.getItem("kuiz_theme");
    if (storedTheme === "dark") {
      setDarkMode(true);
      document.documentElement.classList.add("dark");
    }

    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        if (data?.hasServerProvider) {
          setHasServerProvider(true);
          setServerProviderName(data.serverProviderName || "Server Key");
        }
      })
      .catch(() => {
        // ignore health error
      });
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add("dark");
        localStorage.setItem("kuiz_theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("kuiz_theme", "light");
      }
      return next;
    });
  };

  const persistSessionUpdate = useCallback(
    (updater: (prev: SavedQuizSession) => SavedQuizSession) => {
      setActiveSession((prev) => {
        if (!prev) return null;
        const updated = updater(prev);
        activeSessionRef.current = updated;
        setSavedSessions(upsertSavedSession(updated));
        return updated;
      });
    },
    []
  );

  /**
   * Background progressive batch generator so 30, 50, 100, or 500+ question quizzes
   * stream smoothly without hitting LLM token caps or making the user wait!
   */
  const streamRemainingBatches = useCallback(
    async (
      sessionId: string,
      bp: QuizBlueprint,
      targetTotal: number,
      providerCfg: AIProviderConfig,
      serverHasKey: boolean
    ) => {
      stopStreamingRef.current = false;
      setIsStreamingMore(true);

      try {
        while (!stopStreamingRef.current) {
          const current = activeSessionRef.current;
          if (!current || current.id !== sessionId) break;

          const currentLen = current.questions.length;
          if (currentLen >= targetTotal) break;

          const nextBatchSize = Math.min(10, targetTotal - currentLen);
          const existingStems = current.questions.map((q) => q.question);

          const batchResult = await requestQuizBatch({
            blueprint: bp,
            batchSize: nextBatchSize,
            startIndex: currentLen,
            existingStems,
            providerConfig: providerCfg,
            hasServerProvider: serverHasKey,
          });

          if (stopStreamingRef.current) break;

          // Re-index appended questions cleanly
          persistSessionUpdate((prev) => {
            if (prev.id !== sessionId) return prev;
            const startIdx = prev.questions.length;
            const reindexed = batchResult.questions.map((q, idx) => ({
              ...q,
              index: startIdx + idx,
            }));
            return {
              ...prev,
              questions: [...prev.questions, ...reindexed],
              engineUsed: batchResult.engineUsed,
            };
          });
        }
      } catch {
        // Keep all already-generated questions intact if a later network batch drops
      } finally {
        setIsStreamingMore(false);
      }
    },
    [persistSessionUpdate]
  );

  const handleGenerateQuiz = useCallback(
    async (requestedBp: QuizBlueprint) => {
      stopStreamingRef.current = true;
      setErrorMessage(null);
      setIsGeneratingInitial(true);

      const desiredTotal = requestedBp.endlessMode
        ? 15
        : Math.max(1, Math.min(500, requestedBp.questionCount));
      const firstBatchSize = Math.min(10, desiredTotal);

      try {
        const initial = await requestQuizBatch({
          blueprint: requestedBp,
          batchSize: firstBatchSize,
          startIndex: 0,
          existingStems: [],
          providerConfig: aiConfig,
          hasServerProvider,
        });

        const nowIso = new Date().toISOString();
        const newSession: SavedQuizSession = {
          id: `kuiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: initial.title,
          createdAt: nowIso,
          updatedAt: nowIso,
          blueprint: {
            ...requestedBp,
            questionCount: desiredTotal,
          },
          questions: initial.questions.map((q, idx) => ({ ...q, index: idx })),
          targetQuestionCount: desiredTotal,
          answers: {},
          flaggedIds: [],
          currentIndex: 0,
          status: "in_progress",
          elapsedSeconds: 0,
          livesRemaining: 3,
          currentStreak: 0,
          bestStreak: 0,
          engineUsed: initial.engineUsed,
        };

        activeSessionRef.current = newSession;
        setActiveSession(newSession);
        setSavedSessions(upsertSavedSession(newSession));
        setActiveView("quiz");

        // Stream remaining batches in background if user requested > 10 questions
        if (desiredTotal > newSession.questions.length) {
          streamRemainingBatches(
            newSession.id,
            requestedBp,
            desiredTotal,
            aiConfig,
            hasServerProvider
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unable to generate quiz";
        setErrorMessage(msg);
      } finally {
        setIsGeneratingInitial(false);
      }
    },
    [aiConfig, hasServerProvider, streamRemainingBatches]
  );

  const handleRequestMoreQuestions = useCallback(
    (extraCount: number) => {
      const current = activeSessionRef.current;
      if (!current) return;
      const newTarget = current.questions.length + extraCount;

      persistSessionUpdate((prev) => ({
        ...prev,
        status: "in_progress",
        targetQuestionCount: newTarget,
        blueprint: {
          ...prev.blueprint,
          questionCount: newTarget,
        },
      }));

      setActiveView("quiz");
      streamRemainingBatches(
        current.id,
        current.blueprint,
        newTarget,
        aiConfig,
        hasServerProvider
      );
    },
    [aiConfig, hasServerProvider, persistSessionUpdate, streamRemainingBatches]
  );

  const handleStopStreaming = useCallback(() => {
    stopStreamingRef.current = true;
    setIsStreamingMore(false);
    persistSessionUpdate((prev) => ({
      ...prev,
      targetQuestionCount: prev.questions.length,
      blueprint: {
        ...prev.blueprint,
        endlessMode: false,
        questionCount: prev.questions.length,
      },
    }));
  }, [persistSessionUpdate]);

  const handleFinishQuiz = useCallback(() => {
    stopStreamingRef.current = true;
    setIsStreamingMore(false);
    persistSessionUpdate((prev) => ({
      ...prev,
      status: "completed",
      targetQuestionCount: prev.questions.length,
    }));
    setActiveView("results");
  }, [persistSessionUpdate]);

  const handleRetakeFull = useCallback(() => {
    if (!activeSession) return;
    const nowIso = new Date().toISOString();
    const cleanClone: SavedQuizSession = {
      ...activeSession,
      id: `kuiz_${Date.now()}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      answers: {},
      flaggedIds: [],
      currentIndex: 0,
      status: "in_progress",
      elapsedSeconds: 0,
      livesRemaining: 3,
      currentStreak: 0,
      bestStreak: 0,
    };
    activeSessionRef.current = cleanClone;
    setActiveSession(cleanClone);
    setSavedSessions(upsertSavedSession(cleanClone));
    setActiveView("quiz");
  }, [activeSession]);

  const handleRetryMistakes = useCallback(
    (missedQuestions: QuizQuestion[]) => {
      if (!activeSession || missedQuestions.length === 0) return;
      const nowIso = new Date().toISOString();
      const reindexed = missedQuestions.map((q, idx) => ({
        ...q,
        index: idx,
      }));
      const retrySession: SavedQuizSession = {
        ...activeSession,
        id: `kuiz_retry_${Date.now()}`,
        title: `${activeSession.title} (Mistakes Review)`,
        createdAt: nowIso,
        updatedAt: nowIso,
        questions: reindexed,
        targetQuestionCount: reindexed.length,
        answers: {},
        flaggedIds: [],
        currentIndex: 0,
        status: "in_progress",
        elapsedSeconds: 0,
        livesRemaining: 3,
        currentStreak: 0,
        bestStreak: 0,
      };
      activeSessionRef.current = retrySession;
      setActiveSession(retrySession);
      setSavedSessions(upsertSavedSession(retrySession));
      setActiveView("quiz");
    },
    [activeSession]
  );

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeView={activeView}
        setActiveView={setActiveView}
        hasActiveQuiz={Boolean(activeSession)}
        activeQuizStatus={activeSession?.status}
        savedCount={savedSessions.length}
        aiConfig={aiConfig}
        hasServerProvider={hasServerProvider}
        onOpenAISettings={() => setAiModalOpen(true)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
      />

      <main className="flex-1">
        {activeView === "studio" && (
          <QuizStudio
            blueprint={blueprint}
            setBlueprint={setBlueprint}
            onGenerateQuiz={handleGenerateQuiz}
            isGeneratingInitial={isGeneratingInitial}
            errorMessage={errorMessage}
            onSwitchToArchitect={() => setActiveView("architect")}
          />
        )}

        {activeView === "architect" && (
          <AIArchitectChat
            aiConfig={aiConfig}
            hasServerProvider={hasServerProvider}
            onLaunchBlueprint={handleGenerateQuiz}
            onEditInStudio={(bp) => {
              setBlueprint(bp);
              setActiveView("studio");
            }}
            isGeneratingInitial={isGeneratingInitial}
          />
        )}

        {activeView === "quiz" && activeSession && (
          <QuizPlayer
            session={activeSession}
            onUpdateSession={persistSessionUpdate}
            onFinishQuiz={handleFinishQuiz}
            onRequestMoreQuestions={handleRequestMoreQuestions}
            isStreamingMore={isStreamingMore}
            onStopStreaming={handleStopStreaming}
            aiConfig={aiConfig}
            hasServerProvider={hasServerProvider}
          />
        )}

        {activeView === "results" && activeSession && (
          <QuizResults
            session={activeSession}
            onRetakeFull={handleRetakeFull}
            onRetryMistakes={handleRetryMistakes}
            onPracticeWeakTopics={(weakBp) => {
              setBlueprint(weakBp);
              handleGenerateQuiz(weakBp);
            }}
            onContinueWithMore={(extraCount) => {
              if (activeSession) {
                const lastIdx = activeSession.questions.length;
                persistSessionUpdate((prev) => ({
                  ...prev,
                  currentIndex: Math.min(lastIdx, prev.questions.length - 1),
                }));
              }
              handleRequestMoreQuestions(extraCount);
            }}
            onNewQuiz={() => setActiveView("studio")}
          />
        )}

        {activeView === "library" && (
          <QuizLibrary
            sessions={savedSessions}
            onOpenSession={(session) => {
              stopStreamingRef.current = true;
              setIsStreamingMore(false);
              activeSessionRef.current = session;
              setActiveSession(session);
              setActiveView(
                session.status === "completed" ? "results" : "quiz"
              );
            }}
            onDeleteSession={(id) => {
              setSavedSessions(deleteSavedSession(id));
              if (activeSession?.id === id) {
                setActiveSession(null);
              }
            }}
            onImportSession={(imported) => {
              setSavedSessions(upsertSavedSession(imported));
              activeSessionRef.current = imported;
              setActiveSession(imported);
              setActiveView(
                imported.status === "completed" ? "results" : "quiz"
              );
            }}
            onCreateNew={() => setActiveView("studio")}
          />
        )}
      </main>

      <footer className="no-print border-t border-line py-5 text-center text-xs text-ink-muted">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            <strong className="font-display text-ink">Kuiz</strong> — Adaptive AI
            Quiz Studio & Unlimited Question Synthesis
          </span>
          <span className="font-mono text-[11px]">
            MCQ • Multi-Select • True/False • Fill-in-Blank • Code Scenarios • Endless Stream
          </span>
        </div>
      </footer>

      <AISettingsModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        config={aiConfig}
        hasServerProvider={hasServerProvider}
        serverProviderName={serverProviderName}
        onSave={(next) => {
          setAiConfig(next);
          saveAIConfig(next);
        }}
      />
    </div>
  );
}
