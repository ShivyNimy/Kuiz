"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Bot,
  Loader2,
  Send,
  Sliders,
  Sparkles,
  User,
} from "lucide-react";
import {
  AIProviderConfig,
  ArchitectChatMessage,
  QuizBlueprint,
} from "@/types/quiz";
import { requestArchitectChat } from "@/lib/clientQuizService";

interface AIArchitectChatProps {
  aiConfig: AIProviderConfig;
  hasServerProvider: boolean;
  onLaunchBlueprint: (bp: QuizBlueprint) => void;
  onEditInStudio: (bp: QuizBlueprint) => void;
  isGeneratingInitial: boolean;
}

const STARTER_PROMPTS = [
  "Give me a hard 35-question Python & SQL backend interview quiz with code scenarios",
  "Make a 50-question UPSC style timed mock exam on Modern History & Polity with negative marking",
  "Create an endless survival streak quiz on Quantitative Aptitude & Probability",
  "Give me a 20-question mixed quiz (MCQ, True/False, Fill-in-Blank) on Human Anatomy",
];

export default function AIArchitectChat({
  aiConfig,
  hasServerProvider,
  onLaunchBlueprint,
  onEditInStudio,
  isGeneratingInitial,
}: AIArchitectChatProps) {
  const [messages, setMessages] = useState<ArchitectChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I'm the **Kuiz AI Architect**. Tell me *any* subject, exam style, language, question formats, or exact number of questions you need (10, 50, 150, or Endless!), and I'll assemble a playable quiz for you right here.",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || isThinking) return;

    const userMsg: ArchitectChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content,
      timestamp: new Date().toISOString(),
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setInput("");
    setIsThinking(true);

    try {
      const res = await requestArchitectChat({
        messages: updatedHistory.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        providerConfig: aiConfig,
        hasServerProvider,
      });

      const botMsg: ArchitectChatMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: res.reply,
        timestamp: new Date().toISOString(),
        suggestedBlueprint: res.blueprint,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to design quiz";
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          content: `I ran into an issue reaching the external AI provider (${msg}). Try again or switch to Auto / Offline Synthesis in AI Settings!`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const updateMessageBlueprintCount = (msgId: string, nextCount: number) => {
    const clamped = Math.max(1, Math.min(500, nextCount || 10));
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.suggestedBlueprint
          ? {
              ...m,
              suggestedBlueprint: {
                ...m.suggestedBlueprint,
                questionCount: clamped,
              },
            }
          : m
      )
    );
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col px-4 py-8 sm:px-6">
      <div className="mb-5">
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
          AI Quiz Architect
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Describe your ideal quiz in plain language—any subject, rules, or question count.
        </p>
      </div>

      {/* Chat Thread Container */}
      <div className="flex min-h-[460px] flex-1 flex-col justify-between rounded-2xl border border-line bg-canvas-elevated shadow-sm">
        <div className="max-h-[540px] space-y-5 overflow-y-auto p-5 sm:p-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${
                msg.role === "user" ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  msg.role === "assistant"
                    ? "bg-brand/10 text-brand"
                    : "bg-ink text-canvas"
                }`}
              >
                {msg.role === "assistant" ? (
                  <Bot className="h-4 w-4" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </div>

              <div
                className={`max-w-[85%] space-y-3 ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-ink text-canvas"
                      : "border border-line bg-canvas text-ink"
                  }`}
                >
                  {msg.content}
                </div>

                {/* Interactive Blueprint Card */}
                {msg.suggestedBlueprint && (
                  <div className="rounded-2xl border border-brand/30 bg-brand/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand">
                          Ready-to-Play Quiz Blueprint
                        </span>
                        <h3 className="font-display text-base font-bold text-ink">
                          {msg.suggestedBlueprint.title ||
                            msg.suggestedBlueprint.topic}
                        </h3>
                      </div>
                      <span className="rounded-lg bg-canvas-elevated px-2.5 py-1 font-mono text-xs font-bold capitalize text-ink shadow-sm">
                        {msg.suggestedBlueprint.mode} Mode
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                      <span className="rounded-md border border-line bg-canvas-elevated px-2 py-1">
                        Difficulty:{" "}
                        <strong className="capitalize">
                          {msg.suggestedBlueprint.difficulty}
                        </strong>
                      </span>
                      <span className="rounded-md border border-line bg-canvas-elevated px-2 py-1">
                        Formats:{" "}
                        <strong>
                          {msg.suggestedBlueprint.questionTypes.join(", ")}
                        </strong>
                      </span>
                      <span className="rounded-md border border-line bg-canvas-elevated px-2 py-1">
                        Language:{" "}
                        <strong>{msg.suggestedBlueprint.language}</strong>
                      </span>
                      {msg.suggestedBlueprint.negativeMarking && (
                        <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-semibold text-amber-700 dark:text-amber-300">
                          +4 / -1 Marking
                        </span>
                      )}
                    </div>

                    {/* Inline Question Count Adjuster + Launch Buttons */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-brand/20 pt-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-ink-secondary">
                          Questions:
                        </span>
                        {msg.suggestedBlueprint.endlessMode ? (
                          <span className="font-mono text-xs font-bold text-brand">
                            ∞ Endless
                          </span>
                        ) : (
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={msg.suggestedBlueprint.questionCount}
                            onChange={(e) =>
                              updateMessageBlueprintCount(
                                msg.id,
                                parseInt(e.target.value, 10)
                              )
                            }
                            className="w-20 rounded-lg border border-line bg-canvas-elevated px-2.5 py-1 text-center font-mono text-xs font-bold text-ink tabular-nums"
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onEditInStudio(msg.suggestedBlueprint!)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-canvas-elevated px-3 py-2 text-xs font-semibold text-ink-secondary hover:border-brand hover:text-ink"
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          <span>Customize</span>
                        </button>
                        <button
                          type="button"
                          disabled={isGeneratingInitial}
                          onClick={() =>
                            onLaunchBlueprint(msg.suggestedBlueprint!)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-hover disabled:opacity-60"
                        >
                          {isGeneratingInitial ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>Launch This Quiz</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-2.5 text-xs text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand" />
              <span>Kuiz AI Architect is designing your custom blueprint...</span>
            </div>
          )}
        </div>

        {/* Starter Suggestions + Input Composer */}
        <div className="border-t border-line p-4">
          {messages.length <= 2 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="rounded-xl border border-line bg-canvas px-3 py-1.5 text-left text-xs text-ink-secondary transition-colors hover:border-brand/50 hover:text-ink"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g., Give me 60 hard questions on Organic Chemistry & Reaction Mechanisms..."
              className="flex-1 rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              className="flex h-11 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-brand-hover disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Design</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
