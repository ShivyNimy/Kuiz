import { NextRequest, NextResponse } from "next/server";
import { AIProviderConfig, QuizBlueprint } from "@/types/quiz";
import { buildArchitectSystemPrompt } from "@/lib/aiPrompts";
import { synthesizeArchitectReplyLocal } from "@/lib/localSynthesisEngine";
import { callProviderLLM, detectServerEnvProvider } from "@/lib/serverLlm";

function extractBlueprintBlock(text: string): {
  cleanReply: string;
  blueprint?: QuizBlueprint;
} {
  const match = text.match(/<quiz_blueprint>([\s\S]*?)<\/quiz_blueprint>/i);
  if (!match) {
    return { cleanReply: text.trim() };
  }
  const cleanReply = text.replace(/<quiz_blueprint>[\s\S]*?<\/quiz_blueprint>/i, "").trim();
  try {
    const rawJson = match[1]
      .replace(/```(?:json)?/gi, "")
      .replace(/```/g, "")
      .trim();
    const parsed = JSON.parse(rawJson);
    const bp: QuizBlueprint = {
      title: String(parsed.title || `${parsed.topic || "Custom"} Quiz`),
      topic: String(parsed.topic || "General Knowledge"),
      sourceMode: parsed.endlessMode ? "endless" : "topic",
      customInstructions: parsed.customInstructions
        ? String(parsed.customInstructions)
        : undefined,
      language: String(parsed.language || "English"),
      questionCount: Math.max(1, Math.min(500, Number(parsed.questionCount) || 15)),
      endlessMode: Boolean(parsed.endlessMode),
      questionTypes:
        Array.isArray(parsed.questionTypes) && parsed.questionTypes.length > 0
          ? parsed.questionTypes
          : ["mcq"],
      difficulty: parsed.difficulty || "adaptive",
      mode: parsed.mode || "practice",
      timerType: parsed.timerType || "none",
      timeLimitSeconds: Number(parsed.timeLimitSeconds) || 0,
      negativeMarking: Boolean(parsed.negativeMarking),
    };
    return { cleanReply, blueprint: bp };
  } catch {
    return { cleanReply };
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const history = Array.isArray(body.messages) ? body.messages : [];
    const clientProvider = body.providerConfig as AIProviderConfig | undefined;
    const latestUserMsg =
      [...history].reverse().find((m) => m.role === "user")?.content ||
      "Create a 15-question general knowledge quiz";

    let activeProvider: AIProviderConfig | null = null;
    if (
      clientProvider &&
      clientProvider.provider !== "auto" &&
      clientProvider.provider !== "local" &&
      (clientProvider.apiKey || clientProvider.provider === "custom")
    ) {
      activeProvider = clientProvider;
    } else if (clientProvider?.provider !== "local") {
      activeProvider = detectServerEnvProvider();
    }

    if (activeProvider) {
      try {
        const { text, engineLabel } = await callProviderLLM(activeProvider, [
          { role: "system", content: buildArchitectSystemPrompt() },
          ...history.slice(-8).map((m: { role: string; content: string }) => ({
            role: (m.role === "assistant" ? "assistant" : "user") as
              | "user"
              | "assistant",
            content: String(m.content),
          })),
        ]);

        const { cleanReply, blueprint } = extractBlueprintBlock(text);
        return NextResponse.json({
          reply: cleanReply || "Here is your custom quiz blueprint!",
          blueprint: blueprint || synthesizeArchitectReplyLocal(latestUserMsg).blueprint,
          engineUsed: engineLabel,
        });
      } catch {
        // Fall through to local architect
      }
    }

    const local = synthesizeArchitectReplyLocal(latestUserMsg);
    return NextResponse.json({
      reply: local.reply,
      blueprint: local.blueprint,
      engineUsed: "Kuiz Built-in Architect",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to process message";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
