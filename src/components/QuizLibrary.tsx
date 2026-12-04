"use client";

import React, { useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { SavedQuizSession } from "@/types/quiz";

interface QuizLibraryProps {
  sessions: SavedQuizSession[];
  onOpenSession: (session: SavedQuizSession) => void;
  onDeleteSession: (id: string) => void;
  onImportSession: (session: SavedQuizSession) => void;
  onCreateNew: () => void;
}

export default function QuizLibrary({
  sessions,
  onOpenSession,
  onDeleteSession,
  onImportSession,
  onCreateNew,
}: QuizLibraryProps) {
  const [search, setSearch] = useState("");
  const importRef = useRef<HTMLInputElement | null>(null);

  const filtered = sessions.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.blueprint.topic.toLowerCase().includes(search.toLowerCase())
  );

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as SavedQuizSession;
      if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        onImportSession({
          ...parsed,
          id: `imp_${Date.now()}`,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      alert("Invalid Kuiz JSON file.");
    }
    e.target.value = "";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            My Quiz Library
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Resume in-progress exams, review past scorecards, or import shared JSON quiz packs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={importRef}
            type="file"
            accept=".json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas-elevated px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:border-brand hover:text-ink"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>

          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Quiz</span>
          </button>
        </div>
      </div>

      {sessions.length > 0 && (
        <div className="relative mb-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved quizzes by title or topic..."
            className="w-full rounded-xl border border-line bg-canvas-elevated py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-canvas-elevated px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-ink">
            {sessions.length === 0
              ? "Your library is empty"
              : "No matching quizzes"}
          </h2>
          <p className="mt-1 max-w-md text-xs text-ink-muted">
            Every quiz you generate is automatically saved here so you can pause, resume, export, or review explanations anytime.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Generate Your First Quiz</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const answered = Object.values(item.answers).filter(
              (a) => a.isSubmitted
            ).length;
            const correct = Object.values(item.answers).filter(
              (a) => a.isSubmitted && a.isCorrect
            ).length;
            const pct =
              item.questions.length > 0
                ? Math.round((correct / item.questions.length) * 100)
                : 0;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm transition-all hover:border-line-strong"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          item.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {item.status === "completed" ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Completed • {pct}%</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" />
                            <span>
                              In Progress • {answered}/{item.questions.length}
                            </span>
                          </>
                        )}
                      </span>
                      <h3 className="mt-2 font-display text-base font-bold text-ink">
                        {item.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(item.id)}
                      aria-label="Delete saved quiz"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-rose-500/10 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                    {item.blueprint.topic}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5">
                  <div className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {item.questions.length} Qs •{" "}
                    <span className="capitalize">{item.blueprint.mode}</span> •{" "}
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSession(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-1.5 text-xs font-bold text-canvas hover:opacity-90"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>
                      {item.status === "completed" ? "View Report" : "Resume"}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
