import { AIProviderConfig } from "@/types/quiz";

export interface LLMChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export function detectServerEnvProvider(): AIProviderConfig | null {
  if (process.env.GEMINI_API_KEY) {
    return {
      provider: "gemini",
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      provider: "groq",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    };
  }
  if (process.env.OPENROUTER_API_KEY) {
    return {
      provider: "openrouter",
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct",
    };
  }
  return null;
}

export async function callProviderLLM(
  config: AIProviderConfig,
  messages: LLMChatMessage[],
  jsonMode = false
): Promise<{ text: string; engineLabel: string }> {
  const { provider, apiKey, model, baseUrl } = config;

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
        temperature: 0.65,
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
      signal: AbortSignal.timeout(28000),
    });

    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errTxt.slice(0, 220)}`);
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";
    if (!text) throw new Error("Empty response from Gemini API");

    return { text, engineLabel: `Google Gemini (${geminiModel})` };
  }

  // OpenAI-compatible endpoints: groq, openai, openrouter, custom
  let endpoint = "https://api.openai.com/v1/chat/completions";
  let defaultModel = "gpt-4o-mini";
  let labelPrefix = "OpenAI";

  if (provider === "groq") {
    endpoint = "https://api.groq.com/openai/v1/chat/completions";
    defaultModel = "llama-3.3-70b-versatile";
    labelPrefix = "Groq";
  } else if (provider === "openrouter") {
    endpoint = "https://openrouter.ai/api/v1/chat/completions";
    defaultModel = "meta-llama/llama-3.3-70b-instruct";
    labelPrefix = "OpenRouter";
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
    temperature: 0.65,
  };
  if (jsonMode && (provider === "openai" || provider === "groq")) {
    payload.response_format = { type: "json_object" };
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(28000),
  });

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`${labelPrefix} API error (${res.status}): ${errTxt.slice(0, 220)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) throw new Error(`Empty response from ${labelPrefix}`);

  return { text, engineLabel: `${labelPrefix} (${chosenModel})` };
}
