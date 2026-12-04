"use client";

import React, { useRef, useState } from "react";
import {
  ArrowRight,
  BookText,
  Check,
  Clock,
  Code2,
  FileUp,
  Flame,
  Globe,
  Infinity as InfinityIcon,
  Layers,
  ListChecks,
  Loader2,
  Minus,
  Plus,
  Sigma,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import {
  DifficultyLevel,
  QuestionType,
  QuizBlueprint,
  QuizMode,
  SourceMode,
  TimerType,
} from "@/types/quiz";
import { isMathTopicQuery } from "@/lib/mathEngine";
import {
  isBiologyQuery,
  isChemistryQuery,
  isCodingQuery,
  isPhysicsQuery,
} from "@/lib/precisionDomainsEngine";

interface QuizStudioProps {
  blueprint: QuizBlueprint;
  setBlueprint: React.Dispatch<React.SetStateAction<QuizBlueprint>>;
  onGenerateQuiz: (bp: QuizBlueprint) => void;
  isGeneratingInitial: boolean;
  errorMessage: string | null;
  onSwitchToArchitect: () => void;
}

const TOPIC_PRESETS = [
  {
    label: "Mathematics (Algebra, Calculus, Trig, Geometry & Probability)",
    category: "Maths",
    types: ["mcq", "fill_blank"] as QuestionType[],
    difficulty: "adaptive" as DifficultyLevel,
  },
  {
    label: "Calculus: Limits, Derivatives, Tangents & Definite Integrals",
    category: "JEE Maths",
    types: ["mcq", "fill_blank"] as QuestionType[],
    difficulty: "hard" as DifficultyLevel,
  },
  {
    label: "Physics: Kinematics, DC Circuits, Optics & Thermodynamics",
    category: "Physics",
    types: ["mcq", "fill_blank"] as QuestionType[],
    difficulty: "intermediate" as DifficultyLevel,
  },
  {
    label: "Chemistry: Molarity, Redox, pH Equilibrium & Hybridization",
    category: "Chemistry",
    types: ["mcq", "true_false"] as QuestionType[],
    difficulty: "intermediate" as DifficultyLevel,
  },
  {
    label: "Python, JavaScript, SQL & Algorithms Output Analysis",
    category: "Coding",
    types: ["mcq", "code_scenario"] as QuestionType[],
    difficulty: "hard" as DifficultyLevel,
  },
  {
    label: "Modern History, Constitutional Law & Macroeconomics",
    category: "Polity & GK",
    types: ["mcq", "true_false"] as QuestionType[],
    difficulty: "intermediate" as DifficultyLevel,
  },
];

const MATH_SUBTOPIC_CHIPS = [
  "Algebra & Quadratics",
  "Calculus (Limits, Derivatives & Integrals)",
  "Trigonometry & Heights",
  "Geometry, Circles & 3D Mensuration",
  "Profit, Loss, SI/CI & Speed-Work",
  "Probability, PnC & Bayes",
  "Matrices & Eigenvalues",
  "Number Theory (HCF, Divisors & Modulo)",
  "Statistics & Variance",
];

const QUESTION_COUNT_PRESETS = [5, 10, 15, 25, 50, 100];

const QUESTION_TYPE_OPTIONS: {
  id: QuestionType;
  label: string;
  desc: string;
}[] = [
  { id: "mcq", label: "Multiple Choice", desc: "4 options, single best" },
  { id: "multi_select", label: "Multi-Select", desc: "Select all true statements" },
  { id: "true_false", label: "True / False", desc: "Rapid accuracy check" },
  { id: "fill_blank", label: "Fill in Blank", desc: "Type exact term or value" },
  { id: "code_scenario", label: "Code / Scenario", desc: "Snippets & case vignettes" },
];

const LANGUAGES = [
  "English",
  "Hindi",
  "Hinglish",
  "Spanish",
  "French",
  "German",
  "Japanese",
  "Portuguese",
  "Arabic",
];

export default function QuizStudio({
  blueprint,
  setBlueprint,
  onGenerateQuiz,
  isGeneratingInitial,
  errorMessage,
  onSwitchToArchitect,
}: QuizStudioProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customLanguage, setCustomLanguage] = useState("");
  const [showCustomLang, setShowCustomLang] = useState(false);

  const handleSourceModeChange = (mode: SourceMode) => {
    setBlueprint((prev) => ({
      ...prev,
      sourceMode: mode,
      endlessMode: mode === "endless",
    }));
  };

  const toggleQuestionType = (qType: QuestionType) => {
    setBlueprint((prev) => {
      const exists = prev.questionTypes.includes(qType);
      if (exists && prev.questionTypes.length === 1) {
        return prev; // Keep at least 1 selected
      }
      const next = exists
        ? prev.questionTypes.filter((t) => t !== qType)
        : [...prev.questionTypes, qType];
      return { ...prev, questionTypes: next };
    });
  };

  const selectAllQuestionTypes = () => {
    setBlueprint((prev) => ({
      ...prev,
      questionTypes: [
        "mcq",
        "multi_select",
        "true_false",
        "fill_blank",
        "code_scenario",
      ],
    }));
  };

  const handleModeSelect = (mode: QuizMode) => {
    setBlueprint((prev) => {
      let timerType: TimerType = prev.timerType;
      let timeLimitSeconds = prev.timeLimitSeconds;
      if (mode === "exam" && timerType === "none") {
        timerType = "total";
        timeLimitSeconds = Math.max(300, prev.questionCount * 60);
      } else if (mode !== "exam") {
        timerType = "none";
        timeLimitSeconds = 0;
      }
      return { ...prev, mode, timerType, timeLimitSeconds };
    });
  };

  const handleCountChange = (val: number) => {
    const clamped = Math.max(1, Math.min(500, Math.round(val) || 1));
    setBlueprint((prev) => ({
      ...prev,
      questionCount: clamped,
      timeLimitSeconds:
        prev.mode === "exam" && prev.timerType === "total"
          ? clamped * 60
          : prev.timeLimitSeconds,
    }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const baseName = file.name.replace(/\.[^.]+$/, "");
    setBlueprint((prev) => ({
      ...prev,
      sourceMode: "notes",
      topic: prev.topic || baseName,
      sourceText: text.slice(0, 40000),
    }));
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalLang =
      showCustomLang && customLanguage.trim()
        ? customLanguage.trim()
        : blueprint.language;
    const effectiveTopic =
      blueprint.topic.trim() ||
      (blueprint.sourceMode === "notes"
        ? "Uploaded Study Material"
        : "General Knowledge & Analytical Reasoning");

    onGenerateQuiz({
      ...blueprint,
      topic: effectiveTopic,
      language: finalLang,
    });
  };

  const notesWordCount = blueprint.sourceText
    ? blueprint.sourceText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Compact Editorial Hero Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-line pb-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Quiz Generator • Any Format • Unlimited Questions</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Build the exact quiz you need, in seconds.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
            Describe any topic, exam syllabus, or paste your own study notes. Choose
            5 to 500+ questions—or Endless Stream mode—across MCQs, multi-select,
            code scenarios, and fill-in-the-blanks.
          </p>
        </div>

        <button
          type="button"
          onClick={onSwitchToArchitect}
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-line bg-canvas-elevated px-4 py-2.5 text-xs font-semibold text-ink transition-all hover:border-brand/50 hover:bg-brand/5 lg:self-auto"
        >
          <Wand2 className="h-4 w-4 text-brand" />
          <span>Prefer chatting? Open AI Quiz Architect</span>
          <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
        </button>
      </div>

      {errorMessage && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          <strong>Generation Notice:</strong> {errorMessage}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
      >
        {/* LEFT COLUMN: Topic / Notes / Custom Prompt Studio (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm sm:p-6">
            {/* Source Mode Tabs */}
            <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-xl border border-line bg-canvas-subtle p-1">
              <button
                type="button"
                onClick={() => handleSourceModeChange("topic")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  blueprint.sourceMode === "topic"
                    ? "bg-canvas-elevated text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Zap className="h-3.5 w-3.5 text-brand" />
                <span>Any Topic</span>
              </button>

              <button
                type="button"
                onClick={() => handleSourceModeChange("notes")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  blueprint.sourceMode === "notes"
                    ? "bg-canvas-elevated text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <BookText className="h-3.5 w-3.5 text-brand" />
                <span>From Notes</span>
              </button>

              <button
                type="button"
                onClick={() => handleSourceModeChange("endless")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  blueprint.sourceMode === "endless"
                    ? "bg-canvas-elevated text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5 text-brand" />
                <span>Endless Mode</span>
              </button>
            </div>

            {/* Topic Prompt Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="quiz-topic"
                  className="text-xs font-bold uppercase tracking-wider text-ink-secondary"
                >
                  {blueprint.sourceMode === "notes"
                    ? "Quiz Subject / Title"
                    : "What should the AI quiz you on?"}
                </label>
                {blueprint.topic && (
                  <button
                    type="button"
                    onClick={() => setBlueprint((p) => ({ ...p, topic: "" }))}
                    className="text-xs font-medium text-ink-muted hover:text-ink"
                  >
                    Clear
                  </button>
                )}
              </div>

              {blueprint.sourceMode === "notes" ? (
                <input
                  id="quiz-topic"
                  type="text"
                  value={blueprint.topic}
                  onChange={(e) =>
                    setBlueprint((p) => ({ ...p, topic: e.target.value }))
                  }
                  placeholder="e.g., Lecture 4 — Operating Systems Memory Paging"
                  className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              ) : (
                <textarea
                  id="quiz-topic"
                  rows={4}
                  value={blueprint.topic}
                  onChange={(e) =>
                    setBlueprint((p) => ({ ...p, topic: e.target.value }))
                  }
                  placeholder="Type ANY subject or syllabus — e.g. 'Maths', 'Calculus & Trigonometry', 'Profit & Loss + Compound Interest', 'Physics Circuits & Optics', 'Python & SQL', 'UPSC Modern History'..."
                  className="w-full resize-y rounded-xl border border-line bg-canvas p-4 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              )}

              {/* Live Precision Domain Indicator + Math Subtopic Refiner */}
              {blueprint.sourceMode !== "notes" && blueprint.topic.trim() && (
                <div className="pt-1">
                  {isMathTopicQuery(
                    `${blueprint.topic} ${blueprint.customInstructions || ""}`
                  ) ? (
                    <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <Sigma className="h-4 w-4 shrink-0" />
                        <span>
                          Symbolic Mathematics Engine Ready — 100% exact equations,
                          numericals & step-by-step derivations (zero verbal fluff)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-ink-muted">
                          Narrow or add math branches:
                        </span>
                        {MATH_SUBTOPIC_CHIPS.map((branch) => {
                          const included = blueprint.topic
                            .toLowerCase()
                            .includes(branch.split(" ")[0].toLowerCase());
                          return (
                            <button
                              key={branch}
                              type="button"
                              onClick={() =>
                                setBlueprint((prev) => ({
                                  ...prev,
                                  topic: included
                                    ? prev.topic
                                    : `${prev.topic.trim()}, ${branch}`,
                                }))
                              }
                              className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                included
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-line bg-canvas-elevated text-ink-secondary hover:border-brand hover:text-brand"
                              }`}
                            >
                              {included ? `✓ ${branch}` : `+ ${branch}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand">
                      <Sparkles className="h-3 w-3" />
                      <span>
                        {isPhysicsQuery(blueprint.topic)
                          ? "Physics Equations & Numericals Engine Ready"
                          : isChemistryQuery(blueprint.topic)
                          ? "Chemistry Stoichiometry & Reactions Engine Ready"
                          : isBiologyQuery(blueprint.topic)
                          ? "Biology, Genetics & NEET Precision Engine Ready"
                          : isCodingQuery(blueprint.topic)
                          ? "Executable Code & Complexity Engine Ready"
                          : "Topic-Specific Knowledge & AI Synthesis Ready"}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notes Paste / Upload Area when in 'notes' mode */}
            {blueprint.sourceMode === "notes" && (
              <div className="mt-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Paste Study Material, Article, or Syllabus
                  </label>
                  <div className="flex items-center gap-2">
                    {notesWordCount > 0 && (
                      <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                        {notesWordCount.toLocaleString()} words
                      </span>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.md,.markdown,.csv,.json"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:border-brand hover:text-brand"
                    >
                      <FileUp className="h-3.5 w-3.5" />
                      <span>Upload .txt / .md</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={7}
                  value={blueprint.sourceText || ""}
                  onChange={(e) =>
                    setBlueprint((p) => ({ ...p, sourceText: e.target.value }))
                  }
                  placeholder="Paste lecture notes, textbook chapters, documentation, or bullet points here. Kuiz AI will extract definitions, relationships, and edge cases to test your mastery..."
                  className="w-full resize-y rounded-xl border border-line bg-canvas p-4 font-sans text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>
            )}

            {/* Topic Quick-Fill Inspiration Chips */}
            {blueprint.sourceMode !== "notes" && (
              <div className="mt-4">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Quick Inspiration Presets
                </div>
                <div className="flex flex-wrap gap-2">
                  {TOPIC_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setBlueprint((prev) => ({
                          ...prev,
                          topic: preset.label,
                          questionTypes: preset.types,
                          difficulty: preset.difficulty,
                        }))
                      }
                      className="group inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-1.5 text-left text-xs text-ink-secondary transition-all hover:border-brand/50 hover:bg-brand/5 hover:text-ink"
                    >
                      <span className="rounded bg-canvas-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand">
                        {preset.category}
                      </span>
                      <span className="line-clamp-1">{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Instructions + Language Row */}
            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">
                  Custom Exam Style or Specific Focus{" "}
                  <span className="font-normal text-ink-muted">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={blueprint.customInstructions || ""}
                  onChange={(e) =>
                    setBlueprint((p) => ({
                      ...p,
                      customInstructions: e.target.value,
                    }))
                  }
                  placeholder="e.g., JEE Advanced numericals, tricky interview edge cases, focus on dates..."
                  className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-ink-secondary">
                  <Globe className="h-3.5 w-3.5 text-brand" />
                  <span>Quiz Language</span>
                </label>
                {!showCustomLang ? (
                  <select
                    value={blueprint.language}
                    onChange={(e) => {
                      if (e.target.value === "__custom__") {
                        setShowCustomLang(true);
                      } else {
                        setBlueprint((p) => ({
                          ...p,
                          language: e.target.value,
                        }));
                      }
                    }}
                    className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                    <option value="__custom__">+ Other Language...</option>
                  </select>
                ) : (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customLanguage}
                      onChange={(e) => setCustomLanguage(e.target.value)}
                      placeholder="e.g. Bengali, Tamil, Korean"
                      className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCustomLang(false)}
                      className="rounded-lg border border-line px-2 text-xs text-ink-muted hover:text-ink"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Question Formats Card */}
          <div className="rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm sm:p-6">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-brand" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Question Formats (Pick One or Combine Any)
                </h2>
              </div>
              <button
                type="button"
                onClick={selectAllQuestionTypes}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Select All Formats
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {QUESTION_TYPE_OPTIONS.map((qOpt) => {
                const active = blueprint.questionTypes.includes(qOpt.id);
                return (
                  <button
                    key={qOpt.id}
                    type="button"
                    onClick={() => toggleQuestionType(qOpt.id)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-brand bg-brand/5 ring-1 ring-brand/40"
                        : "border-line bg-canvas hover:border-line-strong"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                        {qOpt.id === "code_scenario" && (
                          <Code2 className="h-3.5 w-3.5 text-brand" />
                        )}
                        <span>{qOpt.label}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-ink-muted">
                        {qOpt.desc}
                      </div>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        active
                          ? "border-brand bg-brand text-white"
                          : "border-line-strong"
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Question Count, Difficulty, Quiz Mode & CTA (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-line bg-canvas-elevated p-5 shadow-sm sm:p-6">
            {/* QUESTION COUNT CONTROL */}
            <div className="mb-6">
              <div className="mb-2.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Number of Questions
                </label>
                <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                  {blueprint.endlessMode
                    ? "∞ Endless Stream"
                    : `${blueprint.questionCount} Questions`}
                </span>
              </div>

              {blueprint.endlessMode ? (
                <div className="rounded-xl border border-brand/30 bg-brand/5 p-3.5 text-xs text-ink-secondary">
                  <div className="flex items-center gap-2 font-semibold text-ink">
                    <InfinityIcon className="h-4 w-4 text-brand" />
                    <span>Endless Question Stream Active</span>
                  </div>
                  <p className="mt-1 text-ink-muted">
                    Kuiz AI will continuously synthesize new batches of non-repeating questions as you advance—stop whenever you&apos;re ready to view your report.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-6 gap-1.5">
                    {QUESTION_COUNT_PRESETS.map((num) => {
                      const active = blueprint.questionCount === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleCountChange(num)}
                          className={`rounded-xl border py-2 font-mono text-xs font-bold tabular-nums transition-all ${
                            active
                              ? "border-brand bg-brand text-white shadow-sm"
                              : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Any-Number Input + Stepper */}
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-3 py-2">
                    <span className="text-xs font-medium text-ink-muted">
                      Exact custom count (1–500):
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleCountChange(blueprint.questionCount - 5)
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-canvas-elevated text-ink-secondary hover:border-brand hover:text-brand"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={blueprint.questionCount}
                        onChange={(e) =>
                          handleCountChange(parseInt(e.target.value, 10) || 1)
                        }
                        className="w-16 rounded-lg border border-line bg-canvas-elevated py-1 text-center font-mono text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleCountChange(blueprint.questionCount + 5)
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-canvas-elevated text-ink-secondary hover:border-brand hover:text-brand"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {blueprint.questionCount > 12 && (
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-muted">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-brand" />
                      <span>
                        <strong>Live Batch Streaming:</strong> First 10 questions
                        open immediately while the remaining{" "}
                        {blueprint.questionCount - 10} generate in the background.
                      </span>
                    </p>
                  )}
                </>
              )}
            </div>

            {/* DIFFICULTY SELECTOR */}
            <div className="mb-6 border-t border-line pt-5">
              <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Difficulty Calibration
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: "adaptive", label: "Balanced Mix" },
                    { id: "beginner", label: "Beginner" },
                    { id: "intermediate", label: "Intermediate" },
                    { id: "hard", label: "Hard" },
                    { id: "expert", label: "Expert / Olympiad" },
                  ] as { id: DifficultyLevel; label: string }[]
                ).map((d) => {
                  const selected = blueprint.difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        setBlueprint((p) => ({ ...p, difficulty: d.id }))
                      }
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        selected
                          ? "border-brand bg-brand/10 text-brand ring-1 ring-brand/30"
                          : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* QUIZ EXPERIENCE MODE */}
            <div className="mb-6 border-t border-line pt-5">
              <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Quiz Experience Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: "practice",
                      title: "Practice + Tutor",
                      sub: "Instant check & explanations",
                      icon: Sparkles,
                    },
                    {
                      id: "exam",
                      title: "Timed Exam",
                      sub: "Countdown & end scorecard",
                      icon: Clock,
                    },
                    {
                      id: "survival",
                      title: "Survival Streak",
                      sub: "3 lives, combo challenge",
                      icon: Flame,
                    },
                    {
                      id: "flashcards",
                      title: "Flashcard Deck",
                      sub: "Rapid flip memorization",
                      icon: Layers,
                    },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = blueprint.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleModeSelect(m.id)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                        active
                          ? "border-brand bg-brand/5 ring-1 ring-brand/40"
                          : "border-line bg-canvas hover:border-line-strong"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                        <Icon
                          className={`h-3.5 w-3.5 ${
                            active ? "text-brand" : "text-ink-muted"
                          }`}
                        />
                        <span>{m.title}</span>
                      </div>
                      <span className="mt-0.5 text-[11px] text-ink-muted">
                        {m.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Extra Exam Rules when Timed Exam is chosen */}
              {blueprint.mode === "exam" && (
                <div className="mt-3 space-y-3 rounded-xl border border-line bg-canvas p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-secondary">
                      Timer Style
                    </span>
                    <div className="flex gap-1 rounded-lg border border-line bg-canvas-subtle p-0.5">
                      {(
                        [
                          { id: "total", label: "Full Exam" },
                          { id: "per_question", label: "Per Question" },
                          { id: "none", label: "Untimed" },
                        ] as { id: TimerType; label: string }[]
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            setBlueprint((p) => ({
                              ...p,
                              timerType: t.id,
                              timeLimitSeconds:
                                t.id === "total"
                                  ? p.questionCount * 60
                                  : t.id === "per_question"
                                  ? 45
                                  : 0,
                            }))
                          }
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                            blueprint.timerType === t.id
                              ? "bg-canvas-elevated text-ink shadow-sm"
                              : "text-ink-muted"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {blueprint.timerType !== "none" && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-ink-muted">
                        {blueprint.timerType === "total"
                          ? "Total Exam Minutes:"
                          : "Seconds per Question:"}
                      </span>
                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={
                          blueprint.timerType === "total"
                            ? Math.max(1, Math.round(blueprint.timeLimitSeconds / 60))
                            : blueprint.timeLimitSeconds || 45
                        }
                        onChange={(e) => {
                          const raw = Math.max(1, parseInt(e.target.value, 10) || 1);
                          setBlueprint((p) => ({
                            ...p,
                            timeLimitSeconds:
                              p.timerType === "total" ? raw * 60 : raw,
                          }));
                        }}
                        className="w-20 rounded-lg border border-line bg-canvas-elevated px-2.5 py-1 text-center font-mono text-xs font-bold text-ink tabular-nums"
                      />
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center justify-between border-t border-line pt-2.5">
                    <div>
                      <div className="text-xs font-semibold text-ink-secondary">
                        Competitive Negative Marking (+4 / -1)
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        +4 for correct, -1 penalty for wrong, 0 for skipped
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={blueprint.negativeMarking}
                      onChange={(e) =>
                        setBlueprint((p) => ({
                          ...p,
                          negativeMarking: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* GENERATE SUBMIT CTA */}
            <button
              type="submit"
              disabled={isGeneratingInitial}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-brand px-6 py-4 text-sm font-bold text-white shadow-md transition-all hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isGeneratingInitial ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Synthesizing Initial Quiz Batch...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    Generate{" "}
                    {blueprint.endlessMode
                      ? "Endless Quiz"
                      : `${blueprint.questionCount}-Question Quiz`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-mono text-[11px] text-ink-muted">
              <span>{blueprint.questionTypes.length} format(s)</span>
              <span>•</span>
              <span className="capitalize">{blueprint.difficulty}</span>
              <span>•</span>
              <span className="capitalize">{blueprint.mode} mode</span>
              <span>•</span>
              <span>{blueprint.language}</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
