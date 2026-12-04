import { AIProviderConfig } from "@/types/quiz";

export interface LLMChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OpenRouterModelInfo {
  id: string;
  name: string;
  contextLength: number;
  isFree: boolean;
  promptPricePerMillion: number;
}

export interface OpenRouterKeyStatus {
  configured: boolean;
  source: "server_env" | "client_key" | "none";
  label?: string;
  isFreeTier?: boolean;
  usage?: number;
  limit?: number | null;
  limitRemaining?: number | null;
}

function sanitizeKey(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/^Bearer\s+/i, "")
    .trim();
}

export function resolveOpenRouterServerKey(): string {
  return (
    sanitizeKey(process.env.OPENROUTER_API_KEY) ||
    sanitizeKey(process.env.OPEN_ROUTER_API_KEY) ||
    sanitizeKey(process.env.OPENROUTER_KEY) ||
    sanitizeKey(process.env.NEXT_PUBLIC_OPENROUTER_API_KEY)
  );
}

export function resolveOpenRouterSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "https://kuiz-dun.vercel.app";
}

export function getDefaultOpenRouterModel(): string {
  const fromEnv = (process.env.OPENROUTER_MODEL || "").trim();
  return fromEnv || "openrouter/auto";
}

/**
 * Priority #1: OpenRouter (OPENROUTER_API_KEY)
 * Followed by Gemini, Groq, OpenAI if configured.
 */
export function detectServerEnvProvider(
  preferredModelOverride?: string
): AIProviderConfig | null {
  const openRouterKey = resolveOpenRouterServerKey();
  if (openRouterKey) {
    return {
      provider: "openrouter",
      apiKey: openRouterKey,
      model: preferredModelOverride?.trim() || getDefaultOpenRouterModel(),
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      apiKey: sanitizeKey(process.env.GEMINI_API_KEY),
      model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      provider: "groq",
      apiKey: sanitizeKey(process.env.GROQ_API_KEY),
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: sanitizeKey(process.env.OPENAI_API_KEY),
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    };
  }
  return null;
}

/**
 * Resolves which provider config to execute for a request:
 * - Supports explicit client key
 * - ALSO supports selecting OpenRouter models in the UI while using the Vercel server's OPENROUTER_API_KEY!
 */
export function resolveEffectiveProvider(
  clientProvider?: AIProviderConfig
): AIProviderConfig | null {
  if (!clientProvider) {
    return detectServerEnvProvider();
  }

  if (clientProvider.provider === "local") {
    return null;
  }

  // If user chose OpenRouter in UI: use their typed key OR seamlessly use Vercel's OPENROUTER_API_KEY!
  if (clientProvider.provider === "openrouter") {
    const key =
      sanitizeKey(clientProvider.apiKey) || resolveOpenRouterServerKey();
    if (key) {
      return {
        provider: "openrouter",
        apiKey: key,
        model: clientProvider.model?.trim() || getDefaultOpenRouterModel(),
      };
    }
    return null;
  }

  // Other explicit providers with a user-supplied key
  if (
    clientProvider.provider !== "auto" &&
    (sanitizeKey(clientProvider.apiKey) || clientProvider.provider === "custom")
  ) {
    return {
      ...clientProvider,
      apiKey: sanitizeKey(clientProvider.apiKey),
    };
  }

  // Auto mode -> use server environment provider (OpenRouter #1) with optional UI model hint
  return detectServerEnvProvider(clientProvider.model);
}

const OPENROUTER_FREE_FALLBACKS = [
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "deepseek/deepseek-chat-v3-0324:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "google/gemma-3-27b-it:free",
];

async function callOpenRouterWithCascade(
  apiKey: string,
  requestedModel: string,
  messages: LLMChatMessage[],
  jsonMode: boolean
): Promise<{ text: string; engineLabel: string }> {
  const cleanKey = sanitizeKey(apiKey);
  if (!cleanKey) {
    throw new Error(
      "Missing OpenRouter API Key. Add OPENROUTER_API_KEY in Vercel Environment Variables."
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${cleanKey}`,
    "HTTP-Referer": resolveOpenRouterSiteUrl(),
    "X-Title": "Kuiz AI Quiz Studio",
  };

  // Build ordered unique candidate list:
  // Works seamlessly whether the user has paid OpenRouter credits OR a $0 free-tier OpenRouter key!
  const primary = requestedModel?.trim() || getDefaultOpenRouterModel();
  const candidates = Array.from(
    new Set([primary, ...OPENROUTER_FREE_FALLBACKS])
  );

  let lastError = "OpenRouter request failed";

  for (let idx = 0; idx < candidates.length; idx++) {
    const modelId = candidates[idx];
    try {
      const payload: Record<string, unknown> = {
        model: modelId,
        messages,
        temperature: 0.55,
        max_tokens: 4096,
      };

      // Only attach response_format on models known to support strict json_object cleanly;
      // our system prompt + extractAndNormalizeQuizJSON already enforces & parses JSON across all models.
      if (
        jsonMode &&
        /gpt-4o|gemini-2|llama-3\.3/.test(modelId) &&
        !modelId.endsWith(":free")
      ) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(38000),
      });

      if (!res.ok) {
        const errBody = await res.text();
        lastError = `OpenRouter (${modelId}) HTTP ${res.status}: ${errBody.slice(
          0,
          180
        )}`;

        // 401 = invalid API key -> fail immediately so user sees clear feedback
        if (res.status === 401 || res.status === 403) {
          throw new Error(
            "Invalid OpenRouter API Key (401). Please check OPENROUTER_API_KEY in Vercel Settings."
          );
        }

        // 402 (insufficient paid credits), 404 (model rotated), 429 (rate limit), 5xx -> try next fallback model!
        continue;
      }

      const data = await res.json();
      if (data?.error) {
        const code = Number(data.error.code || 500);
        lastError = data.error.message || "OpenRouter upstream error";
        if (code === 401) {
          throw new Error(lastError);
        }
        continue;
      }

      const content = data?.choices?.[0]?.message?.content;
      const actualModelUsed = String(data?.model || modelId);
      if (typeof content === "string" && content.trim().length > 0) {
        return {
          text: content.trim(),
          engineLabel: `OpenRouter • ${actualModelUsed}`,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("401") || msg.includes("Invalid OpenRouter API Key")) {
        throw err;
      }
      lastError = msg;
    }
  }

  throw new Error(lastError);
}

export async function callProviderLLM(
  config: AIProviderConfig,
  messages: LLMChatMessage[],
  jsonMode = false
): Promise<{ text: string; engineLabel: string }> {
  const { provider, apiKey, model, baseUrl } = config;

  if (provider === "openrouter") {
    return callOpenRouterWithCascade(
      apiKey,
      model || getDefaultOpenRouterModel(),
      messages,
      jsonMode
    );
  }

  if (provider === "gemini") {
    const geminiModel = model || "gemini-2.0-flash";
    const systemMsg = messages.find((m) => m.role === "system")?.content || "";
    const nonSystem = messages.filter((m) => m.role !== "system");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body: Record<string, unknown> = {
      contents: nonSystem.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      generationConfig: {
        temperature: 0.6,
        ...(jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    };

    if (systemMsg) {
      body.systemInstruction = { parts: [{ text: systemMsg }] };
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(
        `Gemini API error (${res.status}): ${errTxt.slice(0, 220)}`
      );
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";
    if (!text) throw new Error("Empty response from Gemini API");

    return { text, engineLabel: `Google Gemini (${geminiModel})` };
  }

  // OpenAI-compatible endpoints: groq, openai, custom
  let endpoint = "https://api.openai.com/v1/chat/completions";
  let defaultModel = "gpt-4o-mini";
  let labelPrefix = "OpenAI";

  if (provider === "groq") {
    endpoint = "https://api.groq.com/openai/v1/chat/completions";
    defaultModel = "llama-3.3-70b-versatile";
    labelPrefix = "Groq";
  } else if (provider === "custom" && baseUrl) {
    const trimmed = baseUrl.replace(/\/+$/, "");
    endpoint = trimmed.endsWith("/chat/completions")
      ? trimmed
      : `${trimmed}/chat/completions`;
    defaultModel = model || "gpt-4o-mini";
    labelPrefix = "Custom AI";
  }

  const chosenModel = model || defaultModel;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const payload: Record<string, unknown> = {
    model: chosenModel,
    messages,
    temperature: 0.6,
  };
  if (jsonMode && (provider === "openai" || provider === "groq")) {
    payload.response_format = { type: "json_object" };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(
      `${labelPrefix} API error (${res.status}): ${errTxt.slice(0, 220)}`
    );
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) throw new Error(`Empty response from ${labelPrefix}`);

  return { text, engineLabel: `${labelPrefix} (${chosenModel})` };
}

/**
 * Fetches live OpenRouter models catalog + optional API key status directly from OpenRouter API!
 */
export async function fetchOpenRouterLiveInfo(clientApiKey?: string): Promise<{
  keyStatus: OpenRouterKeyStatus;
  models: OpenRouterModelInfo[];
}> {
  const serverKey = resolveOpenRouterServerKey();
  const effectiveKey = sanitizeKey(clientApiKey) || serverKey;
  const source: OpenRouterKeyStatus["source"] = sanitizeKey(clientApiKey)
    ? "client_key"
    : serverKey
    ? "server_env"
    : "none";

  let keyStatus: OpenRouterKeyStatus = {
    configured: Boolean(effectiveKey),
    source,
  };

  const headers: Record<string, string> = {
    "HTTP-Referer": resolveOpenRouterSiteUrl(),
    "X-Title": "Kuiz AI Quiz Studio",
  };
  if (effectiveKey) {
    headers.Authorization = `Bearer ${effectiveKey}`;
  }

  // 1. Check live OpenRouter /api/v1/key metadata if key is present
  if (effectiveKey) {
    try {
      const kRes = await fetch("https://openrouter.ai/api/v1/key", {
        headers,
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      if (kRes.ok) {
        const kJson = await kRes.json();
        const d = kJson?.data;
        if (d) {
          keyStatus = {
            configured: true,
            source,
            label: d.label || undefined,
            isFreeTier: Boolean(d.is_free_tier),
            usage: typeof d.usage === "number" ? d.usage : undefined,
            limit: d.limit ?? null,
            limitRemaining: d.limit_remaining ?? null,
          };
        }
      }
    } catch {
      // Non-fatal if /key check fails in restricted local environments
    }
  }

  // 2. Fetch live OpenRouter /api/v1/models catalog
  const curatedDefaults: OpenRouterModelInfo[] = [
    {
      id: "openrouter/auto",
      name: "OpenRouter Auto Router (Smart Best Match)",
      contextLength: 128000,
      isFree: false,
      promptPricePerMillion: 0,
    },
    {
      id: "openrouter/free",
      name: "OpenRouter Free Router (Auto Zero-Cost Models)",
      contextLength: 128000,
      isFree: true,
      promptPricePerMillion: 0,
    },
    {
      id: "google/gemini-2.0-flash-001",
      name: "Google: Gemini 2.0 Flash (Fastest & Accurate)",
      contextLength: 1000000,
      isFree: false,
      promptPricePerMillion: 0.1,
    },
    {
      id: "deepseek/deepseek-chat-v3-0324:free",
      name: "DeepSeek: DeepSeek V3 (Free)",
      contextLength: 128000,
      isFree: true,
      promptPricePerMillion: 0,
    },
    {
      id: "meta-llama/llama-3.3-70b-instruct:free",
      name: "Meta: Llama 3.3 70B Instruct (Free)",
      contextLength: 128000,
      isFree: true,
      promptPricePerMillion: 0,
    },
    {
      id: "qwen/qwen-2.5-72b-instruct:free",
      name: "Qwen: Qwen 2.5 72B Instruct (Free)",
      contextLength: 128000,
      isFree: true,
      promptPricePerMillion: 0,
    },
    {
      id: "openai/gpt-4o-mini",
      name: "OpenAI: GPT-4o Mini",
      contextLength: 128000,
      isFree: false,
      promptPricePerMillion: 0.15,
    },
    {
      id: "anthropic/claude-3.5-haiku",
      name: "Anthropic: Claude 3.5 Haiku",
      contextLength: 200000,
      isFree: false,
      promptPricePerMillion: 0.8,
    },
  ];

  try {
    const mRes = await fetch("https://openrouter.ai/api/v1/models", {
      headers,
      signal: AbortSignal.timeout(10000),
      next: { revalidate: 300 },
    });
    if (mRes.ok) {
      const mJson = await mRes.json();
      const rawList = Array.isArray(mJson?.data) ? mJson.data : [];
      if (rawList.length > 0) {
        const mapped: OpenRouterModelInfo[] = rawList
          .slice(0, 250)
          .map((m: Record<string, unknown>) => {
            const id = String(m.id || "");
            const pricing = (m.pricing || {}) as Record<string, string>;
            const promptPerToken = Number(pricing.prompt || "0");
            const isFree =
              id.endsWith(":free") ||
              id === "openrouter/free" ||
              promptPerToken === 0;
            return {
              id,
              name: String(m.name || id),
              contextLength: Number(m.context_length || 32000),
              isFree,
              promptPricePerMillion: Number((promptPerToken * 1_000_000).toFixed(3)),
            };
          })
          .filter((m: OpenRouterModelInfo) => Boolean(m.id));

        return {
          keyStatus,
          models: [
            curatedDefaults[0],
            curatedDefaults[1],
            ...mapped.filter(
              (m) => m.id !== "openrouter/auto" && m.id !== "openrouter/free"
            ),
          ],
        };
      }
    }
  } catch {
    // Return curated defaults if offline/sandboxed
  }

  return {
    keyStatus,
    models: curatedDefaults,
  };
}
