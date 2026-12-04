"use client";

import React from "react";
import {
  BookOpen,
  BotMessageSquare,
  Cpu,
  Moon,
  Play,
  Sliders,
  Sparkles,
  Sun,
} from "lucide-react";
import { AIProviderConfig } from "@/types/quiz";

export type AppView = "studio" | "architect" | "library" | "quiz" | "results";

interface NavbarProps {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  hasActiveQuiz: boolean;
  activeQuizStatus?: "in_progress" | "completed";
  savedCount: number;
  aiConfig: AIProviderConfig;
  hasServerProvider: boolean;
  onOpenAISettings: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export default function Navbar({
  activeView,
  setActiveView,
  hasActiveQuiz,
  activeQuizStatus,
  savedCount,
  aiConfig,
  hasServerProvider,
  onOpenAISettings,
  darkMode,
  onToggleDarkMode,
}: NavbarProps) {
  const engineBadge = (() => {
    if (aiConfig.provider === "local") return "Offline Synthesis";
    if (aiConfig.provider === "openrouter") return "OpenRouter AI";
    if (aiConfig.provider !== "auto" && aiConfig.apiKey) {
      return aiConfig.provider.toUpperCase();
    }
    if (hasServerProvider) return "OpenRouter Active";
    return "Instant AI";
  })();

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => setActiveView("studio")}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-sm transition-transform duration-150 group-hover:scale-105">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 4v16" />
              <path d="M18 4L8 13l10 7" />
              <circle cx="18" cy="4" r="1.5" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg font-bold tracking-tight text-ink">
                Kuiz
              </span>
              <span className="rounded-md bg-brand/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-brand">
                AI Studio
              </span>
            </div>
          </div>
        </button>

        {/* Center Navigation Pills */}
        <nav className="flex items-center gap-1 rounded-xl border border-line bg-canvas-subtle p-1">
          <button
            type="button"
            onClick={() => setActiveView("studio")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
              activeView === "studio"
                ? "bg-canvas-elevated text-ink shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Sliders className="h-3.5 w-3.5 text-brand" />
            <span>Create</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView("architect")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
              activeView === "architect"
                ? "bg-canvas-elevated text-ink shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <BotMessageSquare className="h-3.5 w-3.5 text-brand" />
            <span className="hidden sm:inline">AI Chat</span>
            <span className="sm:hidden">Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView("library")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
              activeView === "library"
                ? "bg-canvas-elevated text-ink shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Library</span>
            {savedCount > 0 && (
              <span className="rounded-full bg-brand/15 px-1.5 py-0.2 font-mono text-[11px] font-semibold text-brand tabular-nums">
                {savedCount}
              </span>
            )}
          </button>

          {hasActiveQuiz && (
            <button
              type="button"
              onClick={() =>
                setActiveView(
                  activeQuizStatus === "completed" ? "results" : "quiz"
                )
              }
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                activeView === "quiz" || activeView === "results"
                  ? "bg-brand text-white shadow-sm"
                  : "bg-brand/10 text-brand hover:bg-brand/20"
              }`}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span className="hidden md:inline">
                {activeQuizStatus === "completed" ? "Results" : "Active Quiz"}
              </span>
            </button>
          )}
        </nav>

        {/* Right Controls: AI Engine + Theme */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenAISettings}
            title="Configure AI Model & API Provider"
            className="flex items-center gap-2 rounded-xl border border-line bg-canvas-elevated px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <Cpu className="hidden h-3.5 w-3.5 text-ink-muted sm:block" />
            <span className="hidden sm:inline">{engineBadge}</span>
            <Sparkles className="h-3.5 w-3.5 text-brand sm:hidden" />
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-canvas-elevated text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            {darkMode ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
