"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Cpu,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AIProviderConfig, AIProviderType } from "@/types/quiz";
import type {
  OpenRouterKeyStatus,
  OpenRouterModelInfo,
} from "@/lib/serverLlm";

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
    label: "Auto (Vercel OPENROUTER_API_KEY + Smart Fallback)",
    subtitle:
      "Automatically uses your Vercel OPENROUTER_API_KEY when set, with seamless fallback",
    defaultModel: "",
    needsKey: false,
  },
  {
    id: "openrouter",
    label: "OpenRouter (200+ Live Models • Free & Paid)",
    subtitle:
      "Browse & pick DeepSeek, Gemini, Llama 3.3, Qwen, Claude, GPT via OpenRouter API",
    defaultModel: "openrouter/auto",
    needsKey: true,
  },
  {
    id: "gemini",
    label: "Google Gemini",
    subtitle: "Direct Gemini API (gemini-2.0-flash / gemini-2.5-flash)",
    defaultModel: "gemini-2.0-flash",
    needsKey: true,
  },
  {
    id: "groq",
    label: "Groq LPU",
    subtitle: "Ultra-fast inference (llama-3.3-70b-versatile)",
    defaultModel: "llama-3.3-70b-versatile",
    needsKey: true,
  },
  {
    id: "openai",
    label: "OpenAI",
    subtitle: "Direct OpenAI API (gpt-4o-mini / gpt-4o)",
    defaultModel: "gpt-4o-mini",
    needsKey: true,
  },
  {
    id: "custom",
    label: "Custom OpenAI-Compatible URL",
    subtitle: "Connect Together, Fireworks, DeepSeek, or custom gateway",
    defaultModel: "gpt-4o-mini",
    needsKey: false,
  },
  {
    id: "local",
    label: "Offline Symbolic Synthesis Engine",
    subtitle: "100% deterministic local math, science, code & notes synthesis",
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
  const [orModels, setOrModels] = useState<OpenRouterModelInfo[]>([]);
  const [orKeyStatus, setOrKeyStatus] = useState<OpenRouterKeyStatus | null>(
    null
  );
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [onlyFreeModels, setOnlyFreeModels] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config, isOpen]);

  const fetchOpenRouterCatalog = useCallback(async (clientKey?: string) => {
    setLoadingModels(true);
    try {
      const res = await fetch("/api/openrouter/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: clientKey || undefined }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.models)) setOrModels(data.models);
        if (data?.keyStatus) setOrKeyStatus(data.keyStatus);
      }
    } catch {
      // ignore
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchOpenRouterCatalog(draft.provider === "openrouter" ? draft.apiKey : "");
    }
  }, [isOpen, fetchOpenRouterCatalog]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const currentMeta =
    PROVIDER_OPTIONS.find((p) => p.id === draft.provider) ||
    PROVIDER_OPTIONS[0];

  const handleSelectProvider = (id: AIProviderType) => {
    const meta = PROVIDER_OPTIONS.find((p) => p.id === id);
    setDraft((prev) => ({
      ...prev,
      provider: id,
      model: prev.model || meta?.defaultModel || "",
    }));
  };

  const filteredOrModels = orModels.filter((m) => {
    if (onlyFreeModels && !m.isFree) return false;
    if (!modelSearch.trim()) return true;
    const q = modelSearch.toLowerCase();
    return (
      m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
    );
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  const serverOpenRouterReady =
    orKeyStatus?.source === "server_env" && orKeyStatus.configured;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-canvas-elevated shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                AI Engine & OpenRouter Hub
              </h2>
              <p className="text-xs text-ink-muted">
                Powered by OpenRouter on Vercel (`OPENROUTER_API_KEY`) or custom keys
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
          {/* Live Vercel Environment Key Banner */}
          {hasServerProvider || serverOpenRouterReady ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  Vercel Server Key Active:{" "}
                  <strong>{serverProviderName || "OpenRouter"}</strong>
                  {orKeyStatus?.isFreeTier !== undefined && (
                    <span className="ml-1.5 rounded bg-emerald-600/20 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                      {orKeyStatus.isFreeTier ? "Free Tier + Auto Fallback" : "Paid Credits Active"}
                    </span>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => fetchOpenRouterCatalog(draft.apiKey)}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <RefreshCw className={`h-3 w-3 ${loadingModels ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-brand/30 bg-brand/5 px-4 py-3 text-xs text-ink-secondary">
              <strong className="text-ink">Vercel OpenRouter Setup Tip:</strong>{" "}
              Add <code className="rounded bg-canvas-subtle px-1.5 py-0.5 font-mono font-bold text-brand">OPENROUTER_API_KEY</code> in your Vercel Project → Settings → Environment Variables and Redeploy (or paste your key below to use immediately!).
            </div>
          )}

          {/* Provider Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Select AI Provider
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PROVIDER_OPTIONS.map((opt) => {
                const selected = draft.provider === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectProvider(opt.id)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? "border-brand bg-brand/5 ring-1 ring-brand"
                        : "border-line bg-canvas hover:border-line-strong"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-ink">
                        {opt.label}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                        {opt.subtitle}
                      </div>
                    </div>
                    <div
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-brand bg-brand text-white"
                          : "border-line-strong"
                      }`}
                    >
                      {selected && <Check className="h-2.5 w-2.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* OpenRouter Live Model Browser & Optional Browser Key */}
          {draft.provider === "openrouter" && (
            <div className="space-y-4 rounded-xl border border-line bg-canvas p-4">
              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold text-ink-secondary">
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-brand" />
                    <span>
                      OpenRouter API Key{" "}
                      {serverOpenRouterReady && (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          (Optional — Already set on Vercel!)
                        </span>
                      )}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchOpenRouterCatalog(draft.apiKey)}
                    className="inline-flex items-center gap-1 text-[11px] text-brand hover:underline"
                  >
                    {loadingModels ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    <span>Verify & Fetch Live Models</span>
                  </button>
                </label>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) =>
                    setDraft({ ...draft, apiKey: e.target.value.trim() })
                  }
                  placeholder={
                    serverOpenRouterReady
                      ? "Using Vercel server OPENROUTER_API_KEY automatically (leave blank or override)"
                      : "sk-or-v1-..."
                  }
                  className="w-full rounded-lg border border-line bg-canvas-elevated px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                />
              </div>

              {/* Live OpenRouter Model Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-ink-secondary">
                    Choose OpenRouter Model ({filteredOrModels.length} available)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={onlyFreeModels}
                      onChange={(e) => setOnlyFreeModels(e.target.checked)}
                      className="h-3.5 w-3.5 accent-brand"
                    />
                    <span>Show Free (`:free`) Models Only</span>
                  </label>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    placeholder="Search live OpenRouter models (e.g., deepseek, gemini, llama, qwen, claude)..."
                    className="w-full rounded-lg border border-line bg-canvas-elevated py-1.5 pl-8 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-line bg-canvas-elevated p-1.5">
                  {filteredOrModels.slice(0, 80).map((m) => {
                    const active = (draft.model || "openrouter/auto") === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setDraft({ ...draft, model: m.id })}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                          active
                            ? "bg-brand text-white"
                            : "text-ink hover:bg-canvas-subtle"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{m.name}</div>
                          <div
                            className={`truncate font-mono text-[10px] ${
                              active ? "text-white/80" : "text-ink-muted"
                            }`}
                          >
                            {m.id}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            active
                              ? "bg-white/20 text-white"
                              : m.isFree
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-canvas-subtle text-ink-muted"
                          }`}
                        >
                          {m.isFree ? "FREE" : `$${m.promptPricePerMillion}/M`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Selected Model ID (or type any OpenRouter model slug):
                  </label>
                  <input
                    type="text"
                    value={draft.model}
                    onChange={(e) =>
                      setDraft({ ...draft, model: e.target.value })
                    }
                    placeholder="openrouter/auto"
                    className="w-full rounded-lg border border-line bg-canvas-elevated px-3 py-1.5 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Other Providers Config */}
          {draft.provider !== "openrouter" &&
            (currentMeta.needsKey || draft.provider === "custom") && (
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
                    onChange={(e) =>
                      setDraft({ ...draft, model: e.target.value })
                    }
                    placeholder={currentMeta.defaultModel}
                    className="w-full rounded-lg border border-line bg-canvas-elevated px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="flex items-start gap-2 text-[11px] text-ink-muted">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>
                    Browser keys stay in your local browser storage and are never committed to Git.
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
