import {
  AIProviderConfig,
  QuizBlueprint,
  QuizQuestion,
  SavedQuizSession,
} from "@/types/quiz";
import {
  buildArchitectSystemPrompt,
  buildQuizGenerationPrompt,
  extractAndNormalizeQuizJSON,
} from "@/lib/aiPrompts";
import { isMathTopicQuery } from "@/lib/mathEngine";
import {
  isBiologyQuery,
  isChemistryQuery,
  isCodingQuery,
  isPhysicsQuery,
} from "@/lib/precisionDomainsEngine";
import {
  buildFactQuestionsFromArticles,
  fetchWikipediaTopicExtracts,
} from "@/lib/wikiKnowledgeClient";

const STORAGE_SESSIONS_KEY = "kuiz_sessions_v1";
const STORAGE_AI_CONFIG_KEY = "kuiz_ai_config_v1";

export const DEFAULT_AI_CONFIG: AIProviderConfig = {
  provider: "auto",
  apiKey: "",
  model: "",
  baseUrl: "",
};

export function loadAIConfig(): AIProviderConfig {
  if (typeof window === "undefined") return DEFAULT_AI_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    return { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAIConfig(config: AIProviderConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_AI_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedSessions(): SavedQuizSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function upsertSavedSession(
  session: SavedQuizSession
): SavedQuizSession[] {
  if (typeof window === "undefined") return [];
  const all = loadSavedSessions();
  const idx = all.findIndex((s) => s.id === session.id);
  const updated = { ...session, updatedAt: new Date().toISOString() };
  let next: SavedQuizSession[];
  if (idx >= 0) {
    next = [...all];
    next[idx] = updated;
  } else {
    next = [updated, ...all].slice(0, 40);
  }
  try {
    localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    try {
      localStorage.setItem(
        STORAGE_SESSIONS_KEY,
        JSON.stringify(next.slice(0, 12))
      );
    } catch {
      // ignore
    }
  }
  return next;
}

export function deleteSavedSession(sessionId: string): SavedQuizSession[] {
  if (typeof window === "undefined") return [];
  const next = loadSavedSessions().filter((s) => s.id !== sessionId);
  try {
    localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

async function tryBrowserKeylessLLM(
  messages: { role: "system" | "user" | "assistant"; content: string }[],
  jsonMode = true
): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const res = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai",
        seed: Math.floor(Math.random() * 100000),
        messages,
        temperature: 0.5,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    let extracted = "";
    if (contentType.includes("application/json")) {
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      extracted =
        typeof content === "string" && content.trim()
          ? content.trim()
          : JSON.stringify(data);
    } else {
      extracted = (await res.text()).trim();
    }
    if (
      !extracted ||
      /pollinations\.ai.*deprecated|rate limit|too many requests/i.test(extracted)
    ) {
      return null;
    }
    return extracted;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let cachedServerProviderCheck: Promise<boolean> | null = null;

async function confirmHasServerProvider(hint: boolean): Promise<boolean> {
  if (hint) return true;
  if (typeof window === "undefined") return false;
  if (!cachedServerProviderCheck) {
    cachedServerProviderCheck = fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => Boolean(d?.hasServerProvider))
      .catch(() => false);
  }
  return cachedServerProviderCheck;
}

export async function requestQuizBatch(params: {
  blueprint: QuizBlueprint;
  batchSize: number;
  startIndex: number;
  existingStems: string[];
  providerConfig: AIProviderConfig;
  hasServerProvider: boolean;
}): Promise<{ title: string; questions: QuizQuestion[]; engineUsed: string }> {
  const {
    blueprint,
    batchSize,
    startIndex,
    existingStems,
    providerConfig,
    hasServerProvider,
  } = params;

  const verifiedServerKey = await confirmHasServerProvider(hasServerProvider);

  const combinedQuery = `${blueprint.topic} ${blueprint.customInstructions || ""}`;
  const isEnglish =
    !blueprint.language || blueprint.language.toLowerCase() === "english";
  const hasSymbolicPrecisionEngine =
    isMathTopicQuery(combinedQuery) ||
    isPhysicsQuery(combinedQuery) ||
    isChemistryQuery(combinedQuery) ||
    isBiologyQuery(combinedQuery) ||
    isCodingQuery(combinedQuery);

  // Only use browser zero-key fallback if NO server key (e.g. OPENROUTER_API_KEY) is set on Vercel
  // AND user hasn't explicitly selected OpenRouter/Gemini/Groq/OpenAI
  if (providerConfig.provider === "auto" && !verifiedServerKey) {
    // For pure English Math queries without an API key, our Symbolic Math Engine guarantees
    // 100% verified arithmetic/algebra/calculus with zero LLM calculation hallucinations,
    // while still trying Cloud AI first if non-English or custom non-symbolic topics!
    const preferSymbolicFirst =
      isEnglish &&
      blueprint.sourceMode !== "notes" &&
      isMathTopicQuery(combinedQuery);

    if (!preferSymbolicFirst) {
      const { systemPrompt, userPrompt } = buildQuizGenerationPrompt(
        blueprint,
        batchSize,
        startIndex,
        existingStems
      );
      const cloudText = await tryBrowserKeylessLLM(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        true
      );
      if (cloudText) {
        const normalized = extractAndNormalizeQuizJSON(
          cloudText,
          blueprint.questionTypes,
          startIndex
        );
        if (normalized && normalized.questions.length >= Math.min(2, batchSize)) {
          return {
            title:
              normalized.title ||
              blueprint.title ||
              `${blueprint.topic || "Custom"} Quiz`,
            questions: normalized.questions,
            engineUsed: "Kuiz Cloud AI",
          };
        }
      }

      // If Cloud AI was unreachable/rate-limited AND this is a world/history/trivia/encyclopedic topic,
      // extract real verified facts directly from Wikipedia's public CORS API!
      if (blueprint.sourceMode !== "notes" && !hasSymbolicPrecisionEngine) {
        const wikiArticles = await fetchWikipediaTopicExtracts(blueprint.topic);
        const wikiQuestions = buildFactQuestionsFromArticles(
          wikiArticles,
          blueprint,
          batchSize,
          startIndex,
          existingStems
        );
        if (wikiQuestions && wikiQuestions.length > 0) {
          return {
            title: blueprint.title || `${blueprint.topic} — Verified Knowledge Quiz`,
            questions: wikiQuestions,
            engineUsed: "Kuiz Live Knowledge Synthesis",
          };
        }
      }
    }
  }

  // Call relative Next.js API route (uses configured Gemini/Groq/OpenAI key, or Symbolic Precision Engine!)
  const res = await fetch("/api/quiz/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      blueprint,
      batchSize,
      startIndex,
      existingStems,
      providerConfig,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Failed to generate quiz batch");
  }

  return {
    title: data.title || blueprint.title || `${blueprint.topic} Quiz`,
    questions: data.questions as QuizQuestion[],
    engineUsed: data.engineUsed || "Kuiz Symbolic Precision Engine",
  };
}

export async function requestArchitectChat(params: {
  messages: { role: "user" | "assistant"; content: string }[];
  providerConfig: AIProviderConfig;
  hasServerProvider: boolean;
}): Promise<{ reply: string; blueprint?: QuizBlueprint; engineUsed: string }> {
  const { messages, providerConfig, hasServerProvider } = params;
  const verifiedServerKey = await confirmHasServerProvider(hasServerProvider);

  if (providerConfig.provider === "auto" && !verifiedServerKey) {
    const raw = await tryBrowserKeylessLLM(
      [
        { role: "system", content: buildArchitectSystemPrompt() },
        ...messages.slice(-8),
      ],
      false
    );
    if (raw && raw.includes("<quiz_blueprint>")) {
      const match = raw.match(/<quiz_blueprint>([\s\S]*?)<\/quiz_blueprint>/i);
      const cleanReply = raw
        .replace(/<quiz_blueprint>[\s\S]*?<\/quiz_blueprint>/i, "")
        .trim();
      if (match) {
        try {
          const parsed = JSON.parse(
            match[1].replace(/```(?:json)?/gi, "").replace(/```/g, "").trim()
          );
          const bp: QuizBlueprint = {
            title: String(parsed.title || `${parsed.topic || "Custom"} Quiz`),
            topic: String(parsed.topic || "General Knowledge"),
            sourceMode: parsed.endlessMode ? "endless" : "topic",
            customInstructions: parsed.customInstructions
              ? String(parsed.customInstructions)
              : undefined,
            language: String(parsed.language || "English"),
            questionCount: Math.max(
              1,
              Math.min(500, Number(parsed.questionCount) || 15)
            ),
            endlessMode: Boolean(parsed.endlessMode),
            questionTypes:
              Array.isArray(parsed.questionTypes) &&
              parsed.questionTypes.length > 0
                ? parsed.questionTypes
                : ["mcq"],
            difficulty: parsed.difficulty || "adaptive",
            mode: parsed.mode || "practice",
            timerType: parsed.timerType || "none",
            timeLimitSeconds: Number(parsed.timeLimitSeconds) || 0,
            negativeMarking: Boolean(parsed.negativeMarking),
          };
          return {
            reply: cleanReply || "Here is your tailored quiz blueprint!",
            blueprint: bp,
            engineUsed: "Kuiz Cloud AI",
          };
        } catch {
          // fall through
        }
      }
    }
  }

  const res = await fetch("/api/quiz/architect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, providerConfig }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Failed to contact AI Architect");
  }
  return data;
}

export async function requestQuestionTutor(params: {
  question: QuizQuestion;
  userQuestion: string;
  providerConfig: AIProviderConfig;
  hasServerProvider: boolean;
}): Promise<string> {
  const { question, userQuestion, providerConfig, hasServerProvider } = params;
  const verifiedServerKey = await confirmHasServerProvider(hasServerProvider);

  if (providerConfig.provider === "auto" && !verifiedServerKey) {
    const prompt = `Question (${question.subtopic}, ${question.difficulty}):\n${
      question.question
    }\n${
      question.options
        ? `\nOptions:\n${question.options.map((o, i) => `${i + 1}. ${o}`).join("\n")}`
        : ""
    }\nReference Explanation: ${question.explanation}\n\nLearner's Follow-up Question: ${userQuestion}`;

    const cloudReply = await tryBrowserKeylessLLM(
      [
        {
          role: "system",
          content:
            "You are a concise, clear expert AI tutor inside Kuiz. Explain step-by-step in 3–5 clear bullet points.",
        },
        { role: "user", content: prompt },
      ],
      false
    );
    if (cloudReply && cloudReply.length > 20) {
      return cloudReply;
    }
  }

  const res = await fetch("/api/quiz/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, userQuestion, providerConfig }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Tutor request failed");
  }
  return data.reply as string;
}

export function formatQuizAsMarkdown(
  session: SavedQuizSession,
  includeAnswerKey: boolean
): string {
  const lines: string[] = [];
  lines.push(`# ${session.title}`);
  lines.push(
    `**Topic:** ${session.blueprint.topic} | **Questions:** ${session.questions.length} | **Difficulty:** ${session.blueprint.difficulty}`
  );
  lines.push("");
  lines.push("---");
  lines.push("");

  session.questions.forEach((q, idx) => {
    lines.push(`### Q${idx + 1}. ${q.question}`);
    lines.push(`*Subtopic: ${q.subtopic} • Difficulty: ${q.difficulty}*`);
    if (q.codeSnippet) {
      lines.push("");
      lines.push(`\`\`\`${q.codeLanguage || ""}`);
      lines.push(q.codeSnippet);
      lines.push("```");
    }
    lines.push("");
    if (q.options && q.options.length > 0) {
      q.options.forEach((opt, oIdx) => {
        const letter = String.fromCharCode(65 + oIdx);
        lines.push(`- **${letter}.** ${opt}`);
      });
    } else {
      lines.push(`- **Answer:** ___________________________`);
    }
    lines.push("");
  });

  if (includeAnswerKey) {
    lines.push("---");
    lines.push("");
    lines.push("## Answer Key & Explanations");
    lines.push("");
    session.questions.forEach((q, idx) => {
      let ansLabel = "";
      if (q.type === "fill_blank") {
        ansLabel = (q.acceptableAnswers || []).join(" / ");
      } else if (q.type === "multi_select") {
        ansLabel = (q.correctOptionIndices || [])
          .map((i) => `${String.fromCharCode(65 + i)}. ${q.options?.[i] || ""}`)
          .join(", ");
      } else {
        const cIdx = q.correctOptionIndex ?? 0;
        ansLabel = `${String.fromCharCode(65 + cIdx)}. ${q.options?.[cIdx] || ""}`;
      }
      lines.push(`**Q${idx + 1}:** ${ansLabel}`);
      lines.push(`> ${q.explanation}`);
      lines.push("");
    });
  }

  return lines.join("\n");
}
