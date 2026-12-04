import { NextRequest, NextResponse } from "next/server";
import { AIProviderConfig, QuizQuestion } from "@/types/quiz";
import { synthesizeTutorReplyLocal } from "@/lib/localSynthesisEngine";
import { callProviderLLM, detectServerEnvProvider } from "@/lib/serverLlm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const question = body.question as QuizQuestion;
    const userQuestion = String(body.userQuestion || "Explain why this answer is correct.");
    const clientProvider = body.providerConfig as AIProviderConfig | undefined;

    if (!question) {
      return NextResponse.json({ error: "Missing question context" }, { status: 400 });
    }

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
        const prompt = `Question (${question.subtopic}, ${question.difficulty}):\n${
          question.question
        }\n${
          question.codeSnippet ? `\nCode/Scenario:\n${question.codeSnippet}\n` : ""
        }${
          question.options ? `\nOptions:\n${question.options.map((o, i) => `${i + 1}. ${o}`).join("\n")}` : ""
        }\nReference Explanation: ${question.explanation}\n\nLearner's Follow-up Question: ${userQuestion}`;

        const { text } = await callProviderLLM(activeProvider, [
          {
            role: "system",
            content:
              "You are a concise, encouraging expert AI tutor inside Kuiz. Explain clearly in 3–6 short bullet points or paragraphs, addressing the learner's exact doubt.",
          },
          { role: "user", content: prompt },
        ]);

        return NextResponse.json({ reply: text });
      } catch {
        // Fall through
      }
    }

    return NextResponse.json({
      reply: synthesizeTutorReplyLocal(question, userQuestion),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to explain question";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
