import { NextRequest, NextResponse } from "next/server";
import { AIProviderConfig, QuizBlueprint } from "@/types/quiz";
import {
  buildQuizGenerationPrompt,
  extractAndNormalizeQuizJSON,
} from "@/lib/aiPrompts";
import { generateLocalQuizBatch } from "@/lib/localSynthesisEngine";
import { callProviderLLM, detectServerEnvProvider } from "@/lib/serverLlm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const blueprint = body.blueprint as QuizBlueprint;
    const batchSize = Math.max(1, Math.min(20, Number(body.batchSize) || 10));
    const startIndex = Math.max(0, Number(body.startIndex) || 0);
    const existingStems = Array.isArray(body.existingStems)
      ? (body.existingStems as string[])
      : [];
    const clientProvider = body.providerConfig as AIProviderConfig | undefined;

    if (!blueprint) {
      return NextResponse.json(
        { error: "Missing quiz blueprint" },
        { status: 400 }
      );
    }

    // Determine active provider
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
        const { systemPrompt, userPrompt } = buildQuizGenerationPrompt(
          blueprint,
          batchSize,
          startIndex,
          existingStems
        );
        const { text, engineLabel } = await callProviderLLM(
          activeProvider,
          [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          true
        );

        const parsed = extractAndNormalizeQuizJSON(
          text,
          blueprint.questionTypes,
          startIndex
        );

        if (parsed && parsed.questions.length > 0) {
          return NextResponse.json({
            title: parsed.title || blueprint.title || `${blueprint.topic} Quiz`,
            questions: parsed.questions,
            engineUsed: engineLabel,
          });
        }
      } catch (llmError) {
        // If user explicitly provided a key and it threw an auth/quota error, return helpful warning + fallback option
        if (
          clientProvider &&
          clientProvider.provider !== "auto" &&
          clientProvider.provider !== "local"
        ) {
          const message =
            llmError instanceof Error ? llmError.message : "AI Provider request failed";
          return NextResponse.json({ error: message }, { status: 502 });
        }
      }
    }

    // Seamless Built-in Synthesis Engine
    const localResult = generateLocalQuizBatch(blueprint, batchSize, startIndex);
    return NextResponse.json({
      title: localResult.title,
      questions: localResult.questions,
      engineUsed: "Kuiz Built-in Synthesis Engine",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
