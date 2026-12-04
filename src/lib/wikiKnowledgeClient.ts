import {
  DifficultyLevel,
  QuestionDifficulty,
  QuestionType,
  QuizBlueprint,
  QuizQuestion,
} from "@/types/quiz";

interface WikiArticleExtract {
  title: string;
  extract: string;
}

const articleCache = new Map<string, WikiArticleExtract[]>();

function cleanTopicSearchTerm(raw: string): string {
  return raw
    .replace(/\b(quiz|test|exam|questions?|mcqs?|hard|easy|medium|on|about|for|give me|make)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/**
 * Queries public Wikipedia CORS API (`origin=*`) in the user's browser
 * for verified factual extracts on any encyclopedic, historical, scientific, or pop-culture topic.
 */
export async function fetchWikipediaTopicExtracts(
  rawTopic: string
): Promise<WikiArticleExtract[]> {
  if (typeof window === "undefined") return [];
  const query = cleanTopicSearchTerm(rawTopic);
  if (!query || query.length < 2) return [];

  const cacheKey = query.toLowerCase();
  if (articleCache.has(cacheKey)) {
    return articleCache.get(cacheKey)!;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=6&format=json&origin=*`;
    const sRes = await fetch(searchUrl, { signal: controller.signal });
    if (!sRes.ok) return [];
    const sData = await sRes.json();
    const pageIds: number[] = (sData?.query?.search || [])
      .map((item: { pageid?: number }) => item.pageid)
      .filter((id: unknown): id is number => typeof id === "number");

    if (pageIds.length === 0) return [];

    const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=4500&pageids=${pageIds.join(
      "|"
    )}&format=json&origin=*`;
    const eRes = await fetch(extractUrl, { signal: controller.signal });
    if (!eRes.ok) return [];
    const eData = await eRes.json();
    const pagesObj = eData?.query?.pages || {};

    const articles: WikiArticleExtract[] = Object.values(pagesObj)
      .map((p: unknown) => {
        const rec = p as { title?: string; extract?: string };
        return {
          title: String(rec.title || "").trim(),
          extract: String(rec.extract || "").trim(),
        };
      })
      .filter((a) => a.title && a.extract.length > 120);

    if (articles.length > 0) {
      articleCache.set(cacheKey, articles);
    }
    return articles;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = Math.abs((seed * 9301 + 49297) % 233280);
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildFactQuestionsFromArticles(
  articles: WikiArticleExtract[],
  blueprint: QuizBlueprint,
  batchSize: number,
  startIndex: number,
  existingStems: string[]
): QuizQuestion[] | null {
  if (!articles.length) return null;

  interface FactItem {
    subtopic: string;
    sentence: string;
    targetTerm: string;
    kind: "year" | "entity";
  }

  const facts: FactItem[] = [];
  const entityPool = new Set<string>();

  for (const art of articles) {
    // Strip section headers "== History =="
    const cleanText = art.extract
      .replace(/==+[^=]+==+/g, "\n")
      .replace(/\([^)]{0,45}\)/g, "")
      .replace(/\s+/g, " ");

    const rawSents = cleanText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(
        (s) =>
          s.length >= 45 &&
          s.length <= 240 &&
          !s.includes("may refer to") &&
          !/^(See also|References|External links)/i.test(s)
      );

    for (const sent of rawSents) {
      // Collect Proper Nouns (1-3 capitalized words not at very start of sentence)
      const properMatches =
        sent.slice(2).match(/\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){0,2}\b/g) || [];
      for (const pm of properMatches) {
        if (pm.length >= 4 && !/^(However|Therefore|Although|During|Between|After|Before)$/.test(pm)) {
          entityPool.add(pm);
        }
      }

      const yearMatch = sent.match(/\b(1[4-9]\d{2}|20[0-2]\d)\b/);
      if (yearMatch) {
        facts.push({
          subtopic: art.title,
          sentence: sent,
          targetTerm: yearMatch[1],
          kind: "year",
        });
      } else if (properMatches[0]) {
        facts.push({
          subtopic: art.title,
          sentence: sent,
          targetTerm: properMatches[0],
          kind: "entity",
        });
      } else if (art.title.length >= 3 && sent.toLowerCase().includes(art.title.toLowerCase())) {
        facts.push({
          subtopic: art.title,
          sentence: sent,
          targetTerm: art.title,
          kind: "entity",
        });
      }
    }
  }

  if (facts.length === 0) return null;

  const allEntities = Array.from(entityPool);
  for (const a of articles) {
    if (!allEntities.includes(a.title)) allEntities.push(a.title);
  }

  const allowedTypes: QuestionType[] =
    blueprint.questionTypes.length > 0 ? blueprint.questionTypes : ["mcq"];
  const diffs: QuestionDifficulty[] = ["beginner", "intermediate", "hard", "expert"];
  const existingSet = new Set(existingStems.map((s) => s.slice(0, 80).toLowerCase()));

  const results: QuizQuestion[] = [];
  let cursor = startIndex;

  for (let attempt = 0; attempt < facts.length * 2 && results.length < batchSize; attempt++) {
    const f = facts[(cursor + attempt) % facts.length];
    const qIndex = startIndex + results.length;
    const qType = allowedTypes[qIndex % allowedTypes.length];
    const diff =
      blueprint.difficulty === "adaptive"
        ? diffs[qIndex % diffs.length]
        : blueprint.difficulty;

    const escaped = f.targetTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const blanked = f.sentence.replace(new RegExp(`\\b${escaped}\\b`), "_____");
    if (blanked === f.sentence) continue;

    const stemPreview = blanked.slice(0, 80).toLowerCase();
    if (existingSet.has(stemPreview) && facts.length > batchSize) continue;
    existingSet.add(stemPreview);

    const id = `q_wk_${Date.now()}_${qIndex}_${Math.random().toString(36).slice(2, 6)}`;

    if (qType === "fill_blank") {
      results.push({
        id,
        index: qIndex,
        type: "fill_blank",
        subtopic: f.subtopic,
        difficulty: diff,
        question: `Fill in the missing ${
          f.kind === "year" ? "year" : "term / name"
        } (${f.subtopic}):\n"${blanked}"`,
        acceptableAnswers: [f.targetTerm],
        hint:
          f.kind === "year"
            ? `Historical year in the ${f.targetTerm.slice(0, 2)}00s.`
            : `Starts with "${f.targetTerm.slice(0, 2)}".`,
        explanation: `Verified fact (${f.subtopic}): ${f.sentence}`,
      });
      continue;
    }

    if (qType === "true_false") {
      const isTrue = qIndex % 2 === 0;
      let wrongTerm = "";
      if (f.kind === "year") {
        const yr = parseInt(f.targetTerm, 10);
        wrongTerm = String(yr + (qIndex % 2 === 0 ? 14 : -19));
      } else {
        wrongTerm =
          allEntities.find(
            (e) =>
              e.toLowerCase() !== f.targetTerm.toLowerCase() &&
              !f.sentence.includes(e)
          ) || "an unrelated counterpart";
      }
      const statement = isTrue ? f.sentence : blanked.replace("_____", wrongTerm);
      results.push({
        id,
        index: qIndex,
        type: "true_false",
        subtopic: f.subtopic,
        difficulty: diff,
        question: `True or False (${f.subtopic}):\n"${statement}"`,
        options: ["True", "False"],
        correctOptionIndex: isTrue ? 0 : 1,
        hint: `Verify the exact ${f.kind === "year" ? "chronology" : "key entity"} associated with ${f.subtopic}.`,
        explanation: isTrue
          ? `True — ${f.sentence}`
          : `False — The accurate fact is: "${f.sentence}"`,
      });
      continue;
    }

    // Build 3 realistic sibling distractors
    let distractors: string[] = [];
    if (f.kind === "year") {
      const y = parseInt(f.targetTerm, 10);
      distractors = [
        String(y - 12),
        String(y + 9),
        String(y - 27),
      ];
    } else {
      distractors = seededShuffle(
        allEntities.filter(
          (e) => e.toLowerCase() !== f.targetTerm.toLowerCase()
        ),
        qIndex + 29
      ).slice(0, 3);
    }

    if (distractors.length < 3) continue;

    const opts = seededShuffle([f.targetTerm, ...distractors.slice(0, 3)], qIndex + 41);
    results.push({
      id,
      index: qIndex,
      type: qType === "multi_select" ? "mcq" : qType,
      subtopic: f.subtopic,
      difficulty: diff,
      question:
        f.kind === "year"
          ? `Which year accurately completes this historical/factual record regarding ${f.subtopic}?\n"${blanked}"`
          : `Which term or figure accurately completes this statement regarding ${f.subtopic}?\n"${blanked}"`,
      options: opts,
      correctOptionIndex: opts.indexOf(f.targetTerm),
      hint:
        f.kind === "year"
          ? `Happened in the ${f.targetTerm.slice(0, 2)}00s.`
          : `Closely connected to ${f.subtopic}.`,
      explanation: `${f.sentence}`,
    });
  }

  return results.length > 0 ? results : null;
}
