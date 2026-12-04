"use client";

import React, { useState } from "react";
import { Check, Cpu, KeyRound, ShieldCheck, Sparkles, X } from "lucide-react";
import { AIProviderConfig, AIProviderType } from "@/types/quiz";

interface AISettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AIProviderConfig;
  hasServerProvider: boolean;
  serverProviderName: string | null;
  onSave: (next: AIProviderConfig) => void;
}

const PROVIDER_OPTIONS: {
  id: AIProviderType;
  label: string;
  subtitle: string;
  defaultModel: string;
  needsKey: boolean;
}[] = [
  {
    id: "auto",
    label: "Auto Instant AI (Recommended)",
    subtitle:
      "Works immediately with zero setup using Cloud AI + Built-in Synthesis fallback",
    defaultModel: "",
    needsKey: false,
  },
  {
    id: "gemini",
    label: "Google Gemini",
    subtitle: "Fast, deep domain reasoning (gemini-2.0-flash / gemini-2.5-flash)",
    defaultModel: "gemini-2.0-flash",
    needsKey: true,
  },
  {
    id: "groq",
    label: "Groq LPU",
    subtitle: "Ultra-fast batch generation (llama-3.3-70b-versatile)",
    defaultModel: "llama-3.3-70b-versatile",
    needsKey: true,
  },
  {
    id: "openai",
    label: "OpenAI",
    subtitle: "High-precision structured assessments (gpt-4o-mini / gpt-4o)",
    defaultModel: "gpt-4o-mini",
    needsKey: true,
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    subtitle: "Access Claude, DeepSeek, Llama, Qwen via single key",
    defaultModel: "meta-llama/llama-3.3-70b-instruct",
    needsKey: true,
  },
  {
    id: "custom",
    label: "Custom OpenAI-Compatible URL",
    subtitle: "Connect Together, Fireworks, DeepSeek, or your own gateway",
    defaultModel: "gpt-4o-mini",
    needsKey: false,
  },
  {
    id: "local",
    label: "Offline Synthesis Engine",
    subtitle: "100% deterministic local procedural & study-notes synthesis",
    defaultModel: "",
    needsKey: false,
  },
];

export default function AISettingsModal({
  isOpen,
  onClose,
  config,
  hasServerProvider,
  serverProviderName,
  onSave,
}: AISettingsModalProps) {
  const [draft, setDraft] = useState<AIProviderConfig>(config);

  if (!isOpen) return null;

  const currentMeta =
    PROVIDER_OPTIONS.find((p) => p.id === draft.provider) || PROVIDER_OPTIONS[0];

  const handleSelectProvider = (id: AIProviderType) => {
    const meta = PROVIDER_OPTIONS.find((p) => p.id === id);
    setDraft((prev) => ({
      ...prev,
      provider: id,
      model: meta?.defaultModel || "",
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-canvas-elevated shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                AI Engine Configuration
              </h2>
              <p className="text-xs text-ink-muted">
                Works out-of-the-box or connect your preferred flagship LLM key
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {hasServerProvider && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                Server environment key detected:{" "}
                <strong>{serverProviderName}</strong>. Auto mode will use it automatically.
              </span>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Select AI Provider
            </label>
            <div className="grid grid-cols-1 gap-2">
              {PROVIDER_OPTIONS.map((opt) => {
                const selected = draft.provider === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectProvider(opt.id)}
                    className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? "border-brand bg-brand/5 ring-1 ring-brand"
                        : "border-line bg-canvas hover:border-line-strong"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-ink">
                        {opt.label}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-muted">
                        {opt.subtitle}
                      </div>
                    </div>
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-brand bg-brand text-white"
                          : "border-line-strong"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {(currentMeta.needsKey || draft.provider === "custom") && (
            <div className="space-y-4 rounded-xl border border-line bg-canvas p-4">
              {draft.provider === "custom" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                    Base API URL (OpenAI-compatible)
                  </label>
                  <input
                    type="url"
                    value={draft.baseUrl || ""}
                    onChange={(e) =>
                      setDraft({ ...draft, baseUrl: e.target.value })
                    }
                    placeholder="https://api.deepseek.com/v1"
                    className="w-full rounded-lg border border-line bg-canvas-elevated px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                  <KeyRound className="h-3.5 w-3.5 text-brand" />
                  <span>API Key</span>
                </label>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) =>
                    setDraft({ ...draft, apiKey: e.target.value.trim() })
                  }
                  placeholder={`Paste your ${currentMeta.label} API key...`}
                  className="w-full rounded-lg border border-line bg-canvas-elevated px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                  Model Name
                </label>
                <input
                  type="text"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder={currentMeta.defaultModel}
                  className="w-full rounded-lg border border-line bg-canvas-elevated px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                />
              </div>

              <div className="flex items-start gap-2 text-[11px] text-ink-muted">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>
                  Your key is stored locally in your browser&apos;s localStorage and sent only when generating your quizzes.
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-line px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-canvas-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover"
            >
              Save Engine Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
