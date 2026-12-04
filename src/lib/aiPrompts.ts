import {
  DifficultyLevel,
  QuestionDifficulty,
  QuestionType,
  QuizBlueprint,
  QuizQuestion,
} from "@/types/quiz";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "Multiple Choice",
  multi_select: "Multi-Select",
  true_false: "True / False",
  fill_blank: "Short Answer / Fill-in-Blank",
  code_scenario: "Scenario / Code Analysis",
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  adaptive: "Balanced Mix",
  beginner: "Beginner",
  intermediate: "Intermediate",
  hard: "Hard",
  expert: "Expert / Olympiad",
};

export function buildQuizGenerationPrompt(
  blueprint: QuizBlueprint,
  batchSize: number,
  startIndex: number,
  existingQuestionStems: string[]
): { systemPrompt: string; userPrompt: string } {
  const allowedTypes =
    blueprint.questionTypes.length > 0 ? blueprint.questionTypes : ["mcq" as QuestionType];

  const systemPrompt = `You are Kuiz AI, an elite academic examiner, curriculum designer, and trivia master capable of crafting rigorous, accurate, engaging quizzes on ANY subject in ANY language.
Return ONLY valid JSON matching the exact schema requested. Do not wrap in markdown explanations outside JSON.

JSON Schema:
{
  "title": "Concise, engaging title for this quiz",
  "questions": [
    {
      "type": "mcq" | "multi_select" | "true_false" | "fill_blank" | "code_scenario",
      "subtopic": "Specific concept or sub-area tested",
      "difficulty": "beginner" | "intermediate" | "hard" | "expert",
      "question": "Clear, unambiguous question stem. For fill_blank, include '_____' where appropriate or ask a direct short-answer question.",
      "codeSnippet": "Optional code block or structured case scenario text (especially for code_scenario or technical topics). Omit or null if not needed.",
      "codeLanguage": "Optional language tag like 'python', 'javascript', 'sql', 'scenario'",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctOptionIndex": 0,
      "correctOptionIndices": [0, 2],
      "acceptableAnswers": ["primary answer", "accepted synonym or numeric form"],
      "hint": "Helpful conceptual nudge that guides thinking without giving away the exact answer",
      "explanation": "Thorough, clear explanation of why the correct answer is right and why common misconceptions fail"
    }
  ]
}

Strict Rules by Question Type:
1. "mcq" and "code_scenario": MUST provide exactly 4 plausible, distinct options in "options" (do NOT prefix options with 'A.', 'B.' etc.) and set "correctOptionIndex" (0 to 3). For "code_scenario", ALWAYS include a realistic "codeSnippet" (either code if programming/CS/data, or a concrete real-world scenario/case vignette if non-coding).
2. "multi_select": MUST provide 4 or 5 options in "options" and set "correctOptionIndices" as an array of 2 or 3 valid 0-based indices (e.g. [0, 2]). Clearly indicate in the question stem to select all correct statements.
3. "true_false": MUST set "options" to ["True", "False"] (or localized equivalent if another language is requested) and "correctOptionIndex" to 0 or 1.
4. "fill_blank": Omit "options" (or set empty) and provide 1 to 4 concise strings in "acceptableAnswers" (1–4 words max, e.g. ["mitochondria", "mitochondrion"] or ["O(n log n)", "n log n"]).
5. Ensure factual 100% accuracy, zero duplicate questions, and rich variety across subtopics.
6. CRITICAL PRECISION RULE: Never write vague meta-questions or English filler about "how practitioners approach a topic".
   - For Maths / Quantitative topics: Every single question MUST be a real mathematical problem with equations, numbers, expressions, geometry, or calculus—and you MUST double-check your arithmetic so correctOptionIndex points to the exact mathematically true result.
   - For Physics / Chemistry / Biology: Use genuine laws, formulas, chemical equations, numericals, and mechanisms.
   - For Programming / CS: Include concrete code snippets, exact outputs, edge cases, and algorithmic complexities.`;

  const priorStemsNote =
    existingQuestionStems.length > 0
      ? `\nDO NOT repeat or closely paraphrase any of these already-generated questions:\n${existingQuestionStems
          .slice(-45)
          .map((q, idx) => `- ${idx + 1}. ${q.slice(0, 130)}`)
          .join("\n")}\n`
      : "";

  const sourceBlock =
    blueprint.sourceMode === "notes" && blueprint.sourceText?.trim()
      ? `\nSOURCE MATERIAL / STUDY NOTES (Base questions strictly and deeply on this content, extrapolating analytical & conceptual checks):\n"""\n${blueprint.sourceText
          .trim()
          .slice(0, 14000)}\n"""\n`
      : "";

  const customBlock = blueprint.customInstructions?.trim()
    ? `\nUSER CUSTOM REQUIREMENTS / STYLE:\n${blueprint.customInstructions.trim()}\n`
    : "";

  const difficultyInstruction =
    blueprint.difficulty === "adaptive"
      ? "Provide a progressive mix of beginner, intermediate, hard, and expert questions."
      : `Target difficulty level: ${blueprint.difficulty.toUpperCase()}. Make distractors genuinely thought-provoking for this level.`;

  const userPrompt = `Generate exactly ${batchSize} high-quality quiz questions (questions #${
    startIndex + 1
  } through #${startIndex + batchSize} of the quiz).

TOPIC / SUBJECT: ${blueprint.topic || "General Knowledge & Critical Thinking"}
LANGUAGE: ${blueprint.language || "English"}
ALLOWED QUESTION TYPES (use ONLY from this list, distributing across them): ${allowedTypes.join(", ")}
DIFFICULTY: ${difficultyInstruction}
${customBlock}${sourceBlock}${priorStemsNote}
Return ONLY the JSON object with "title" and "questions" (containing exactly ${batchSize} items).`;

  return { systemPrompt, userPrompt };
}

export function buildArchitectSystemPrompt(): string {
  return `You are the Kuiz AI Quiz Architect — a friendly, sharp interactive assistant that helps users design and launch any type of quiz with any number of questions.
Whenever the user describes a quiz they want (or asks to modify one, e.g., "make it 40 questions", "make it UPSC style with negative marking", "add code questions", "quiz me on photosynthesis in Spanish"), reply conversationally in 2–4 concise sentences AND include a JSON block at the end wrapped in <quiz_blueprint>...</quiz_blueprint> tags so the user can launch it with 1 click!

Inside <quiz_blueprint>...</quiz_blueprint>, output valid JSON with these fields:
{
  "title": "Quiz Title",
  "topic": "Detailed topic description capturing everything the user asked for",
  "sourceMode": "topic",
  "customInstructions": "Specific style, exam format, focus areas, or constraints mentioned by user",
  "language": "English",
  "questionCount": 15,
  "endlessMode": false,
  "questionTypes": ["mcq"],
  "difficulty": "adaptive",
  "mode": "practice",
  "timerType": "none",
  "timeLimitSeconds": 0,
  "negativeMarking": false
}

Valid values:
- questionTypes array items: "mcq", "multi_select", "true_false", "fill_blank", "code_scenario"
- difficulty: "adaptive" | "beginner" | "intermediate" | "hard" | "expert"
- mode: "practice" | "exam" | "survival" | "flashcards"
- timerType: "none" | "total" | "per_question"
- questionCount: ANY positive integer requested by the user (5, 10, 25, 50, 100, 200, etc.)

If the user is just asking a general study question without wanting a quiz yet, you can still suggest a relevant <quiz_blueprint> they might enjoy taking!`;
}

function stripOptionPrefix(opt: string): string {
  return opt.replace(/^\s*(?:[A-Ea-e][.)\]:-]\s*|\(\s*[A-Ea-e1-5]\s*\)\s*)/, "").trim();
}

export function extractAndNormalizeQuizJSON(
  rawText: string,
  allowedTypes: QuestionType[],
  startIndex: number
): { title?: string; questions: QuizQuestion[] } | null {
  if (!rawText || typeof rawText !== "string") return null;

  // Strip reasoning <think>...</think> tags emitted by DeepSeek-R1 / QwQ / OpenRouter reasoning models
  let cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();

  // Strip markdown code fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Locate outermost JSON object or array
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = cleaned.slice(firstBrace, lastBrace + 1);
      try {
        parsed = JSON.parse(candidate);
      } catch {
        // Try removing trailing commas before ] or }
        try {
          parsed = JSON.parse(candidate.replace(/,\s*([}\]])/g, "$1"));
        } catch {
          parsed = null;
        }
      }
    }
    if (!parsed) {
      const firstBracket = cleaned.indexOf("[");
      const lastBracket = cleaned.lastIndexOf("]");
      if (firstBracket !== -1 && lastBracket > firstBracket) {
        const candidate = cleaned.slice(firstBracket, lastBracket + 1);
        try {
          parsed = JSON.parse(candidate.replace(/,\s*([}\]])/g, "$1"));
        } catch {
          parsed = null;
        }
      }
    }
  }

  if (!parsed) return null;

  const obj = Array.isArray(parsed)
    ? { questions: parsed }
    : (parsed as Record<string, unknown>);

  const rawList = Array.isArray(obj.questions)
    ? obj.questions
    : Array.isArray(obj.items)
    ? obj.items
    : null;

  if (!rawList || rawList.length === 0) return null;

  const validDiffs: QuestionDifficulty[] = ["beginner", "intermediate", "hard", "expert"];
  const fallbackType: QuestionType = allowedTypes[0] || "mcq";

  const normalized: QuizQuestion[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] as Record<string, unknown>;
    if (!item || typeof item !== "object") continue;

    const stem = String(item.question || item.prompt || "").trim();
    if (!stem) continue;

    let qType = String(item.type || fallbackType).toLowerCase() as QuestionType;
    if (
      !["mcq", "multi_select", "true_false", "fill_blank", "code_scenario"].includes(qType)
    ) {
      qType = fallbackType;
    }

    const rawDiff = String(item.difficulty || "intermediate").toLowerCase();
    const difficulty: QuestionDifficulty = validDiffs.includes(rawDiff as QuestionDifficulty)
      ? (rawDiff as QuestionDifficulty)
      : "intermediate";

    const subtopic = String(item.subtopic || item.category || "Core Concept").trim();
    const hint = String(
      item.hint || "Break the problem down and eliminate options that contradict key principles."
    ).trim();
    const explanation = String(
      item.explanation || "Review the core principle tested in this question."
    ).trim();

    const codeSnippet =
      typeof item.codeSnippet === "string" && item.codeSnippet.trim().length > 0
        ? item.codeSnippet.trim()
        : undefined;
    const codeLanguage =
      typeof item.codeLanguage === "string" && item.codeLanguage.trim().length > 0
        ? item.codeLanguage.trim()
        : undefined;

    const rawOptions = Array.isArray(item.options)
      ? item.options.map((o) => stripOptionPrefix(String(o))).filter(Boolean)
      : [];

    const id = `q_${Date.now()}_${startIndex + normalized.length}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;

    if (qType === "fill_blank") {
      const rawAns = Array.isArray(item.acceptableAnswers)
        ? item.acceptableAnswers.map((a) => String(a).trim()).filter(Boolean)
        : typeof item.answer === "string"
        ? [item.answer.trim()]
        : [];
      if (rawAns.length === 0 && rawOptions.length > 0) {
        const idx = Number(item.correctOptionIndex ?? 0);
        if (rawOptions[idx]) rawAns.push(rawOptions[idx]);
      }
      if (rawAns.length === 0) continue;

      normalized.push({
        id,
        index: startIndex + normalized.length,
        type: "fill_blank",
        subtopic,
        difficulty,
        question: stem,
        codeSnippet,
        codeLanguage,
        acceptableAnswers: rawAns,
        hint,
        explanation,
      });
      continue;
    }

    if (qType === "true_false") {
      const tfOptions =
        rawOptions.length === 2 ? rawOptions : ["True", "False"];
      let correctIdx = Number(item.correctOptionIndex);
      if (Number.isNaN(correctIdx) || correctIdx < 0 || correctIdx > 1) {
        if (typeof item.answer === "boolean") {
          correctIdx = item.answer ? 0 : 1;
        } else if (typeof item.answer === "string") {
          correctIdx = item.answer.toLowerCase().includes("false") ? 1 : 0;
        } else {
          correctIdx = 0;
        }
      }
      normalized.push({
        id,
        index: startIndex + normalized.length,
        type: "true_false",
        subtopic,
        difficulty,
        question: stem,
        codeSnippet,
        codeLanguage,
        options: tfOptions,
        correctOptionIndex: correctIdx,
        hint,
        explanation,
      });
      continue;
    }

    if (qType === "multi_select") {
      if (rawOptions.length < 3) continue;
      let indices = Array.isArray(item.correctOptionIndices)
        ? item.correctOptionIndices
            .map((n) => Number(n))
            .filter((n) => !Number.isNaN(n) && n >= 0 && n < rawOptions.length)
        : [];
      indices = Array.from(new Set(indices)).sort((a, b) => a - b);
      if (indices.length === 0) {
        const single = Number(item.correctOptionIndex ?? 0);
        indices = [Math.max(0, Math.min(rawOptions.length - 1, single))];
      }
      normalized.push({
        id,
        index: startIndex + normalized.length,
        type: "multi_select",
        subtopic,
        difficulty,
        question: stem,
        codeSnippet,
        codeLanguage,
        options: rawOptions,
        correctOptionIndices: indices,
        hint,
        explanation,
      });
      continue;
    }

    // Default: mcq or code_scenario
    if (rawOptions.length < 2) continue;
    let correctIdx = Number(item.correctOptionIndex);
    if (Number.isNaN(correctIdx) || correctIdx < 0 || correctIdx >= rawOptions.length) {
      correctIdx = 0;
    }

    normalized.push({
      id,
      index: startIndex + normalized.length,
      type: qType === "code_scenario" ? "code_scenario" : "mcq",
      subtopic,
      difficulty,
      question: stem,
      codeSnippet,
      codeLanguage,
      options: rawOptions,
      correctOptionIndex: correctIdx,
      hint,
      explanation,
    });
  }

  if (normalized.length === 0) return null;

  return {
    title: typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : undefined,
    questions: normalized,
  };
}

function normalizeAnswerText(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/^['"`]+|['"`]+$/g, "")
    .replace(/[.,!?;:]+$/g, "")
    .replace(/\s+/g, " ");
}

function parseNumericOrFraction(str: string): number | null {
  const cleaned = str
    .replace(/[₹$€£,%°]/g, "")
    .replace(/\b(cm|mm|m|km|kg|g|ml|l|liters|hours|hrs|seconds|s|j|joules|a|v|m\/s|profit|loss)\b/gi, "")
    .trim();
  if (!cleaned) return null;
  const fracMatch = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const den = Number(fracMatch[2]);
    if (den !== 0) return Number(fracMatch[1]) / den;
  }
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return Number(cleaned);
  }
  return null;
}

export function evaluateQuestionAnswer(
  question: QuizQuestion,
  payload: {
    selectedOptionIndex?: number;
    selectedOptionIndices?: number[];
    textAnswer?: string;
  }
): boolean {
  if (question.type === "fill_blank") {
    const userVal = normalizeAnswerText(payload.textAnswer || "");
    if (!userVal) return false;
    const accepted = (question.acceptableAnswers || []).map(normalizeAnswerText);
    const numUser = parseNumericOrFraction(userVal);

    return accepted.some((ans) => {
      if (ans === userVal) return true;
      const strippedAns = ans.replace(/^(the|a|an)\s+/, "");
      const strippedUser = userVal.replace(/^(the|a|an)\s+/, "");
      if (strippedAns && strippedAns === strippedUser) return true;

      const numAns = parseNumericOrFraction(ans);
      if (numAns !== null && numUser !== null && Math.abs(numAns - numUser) < 1e-4) {
        return true;
      }
      return false;
    });
  }

  if (question.type === "multi_select") {
    const expected = [...(question.correctOptionIndices || [])].sort((a, b) => a - b);
    const actual = [...(payload.selectedOptionIndices || [])].sort((a, b) => a - b);
    if (expected.length === 0 || expected.length !== actual.length) return false;
    return expected.every((val, idx) => val === actual[idx]);
  }

  // mcq, true_false, code_scenario
  return (
    typeof payload.selectedOptionIndex === "number" &&
    payload.selectedOptionIndex === question.correctOptionIndex
  );
}
