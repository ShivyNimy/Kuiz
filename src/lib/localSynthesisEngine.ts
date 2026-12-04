import {
  DifficultyLevel,
  QuestionDifficulty,
  QuestionType,
  QuizBlueprint,
  QuizMode,
  QuizQuestion,
} from "@/types/quiz";
import {
  generatePrecisionMathBatch,
  isMathTopicQuery,
} from "@/lib/mathEngine";
import {
  generateBiologyBatch,
  generateChemistryBatch,
  generateCodingBatch,
  generatePhysicsBatch,
  isBiologyQuery,
  isChemistryQuery,
  isCodingQuery,
  isPhysicsQuery,
} from "@/lib/precisionDomainsEngine";

interface FactualBankItem {
  subtopic: string;
  difficulty: QuestionDifficulty;
  question: string;
  correct: string;
  distractors: [string, string, string];
  tfTrue: string;
  tfFalse: string;
  fillPrompt: string;
  fillAnswers: string[];
  hint: string;
  explanation: string;
}

const HISTORY_POLITY_GEO_BANK: FactualBankItem[] = [
  {
    subtopic: "Constitutional Law & Fundamental Rights",
    difficulty: "intermediate",
    question:
      "Which writ is issued by a Supreme Court or High Court commanding a public authority to perform a mandatory public duty that it has refused or failed to perform?",
    correct: "Mandamus",
    distractors: ["Habeas Corpus", "Certiorari", "Quo Warranto"],
    tfTrue:
      "The writ of Mandamus ('We Command') directs a public official or body to perform a statutory public duty.",
    tfFalse:
      "The writ of Quo Warranto is used exclusively to transfer pending criminal trials from a lower court to a higher court.",
    fillPrompt:
      "The constitutional writ meaning 'We Command', issued to compel a public official to perform an official duty, is called _____.",
    fillAnswers: ["Mandamus", "Writ of Mandamus"],
    hint: "Latin for 'We Command' — distinct from Habeas Corpus ('produce the body').",
    explanation:
      "Mandamus ('We Command') is a judicial writ issued to a public official, corporation, or inferior tribunal ordering the performance of a statutory duty. Habeas Corpus protects against unlawful detention, and Quo Warranto challenges unlawful holding of public office.",
  },
  {
    subtopic: "Modern World History",
    difficulty: "beginner",
    question:
      "In which year did the French Revolution begin with the convening of the Estates-General and the storming of the Bastille in Paris?",
    correct: "1789",
    distractors: ["1776", "1815", "1848"],
    tfTrue:
      "The storming of the Bastille in Paris took place on 14 July 1789, marking a decisive turning point in the French Revolution.",
    tfFalse:
      "The French Revolution began in 1815 immediately after the Battle of Waterloo.",
    fillPrompt:
      "The storming of the Bastille on 14 July _____ marked the flashpoint of the French Revolution.",
    fillAnswers: ["1789"],
    hint: "Thirteen years after the 1776 American Declaration of Independence.",
    explanation:
      "On 14 July 1789, Parisian insurgents stormed the Bastille fortress-prison, inaugurating the French Revolution and leading to the Declaration of the Rights of Man and of the Citizen.",
  },
  {
    subtopic: "Macroeconomics & Central Banking",
    difficulty: "intermediate",
    question:
      "When a central bank sells government securities in Open Market Operations (OMO), what is the immediate effect on commercial bank reserves and money supply?",
    correct: "Bank reserves contract and money supply tightens",
    distractors: [
      "Bank reserves expand and short-term interest rates fall sharply",
      "Fiscal tax revenue automatically doubles without legislative action",
      "The statutory reserve requirement drops to zero",
    ],
    tfTrue:
      "Open Market sales of government bonds by a central bank absorb liquidity from the banking system to curb inflation.",
    tfFalse:
      "When a central bank sells government bonds in Open Market Operations, it injects fresh reserves into commercial banks.",
    fillPrompt:
      "Central bank purchases and sales of government bonds to regulate banking liquidity are known as Open _____ Operations.",
    fillAnswers: ["Market", "Open Market Operations"],
    hint: "When banks pay the central bank to buy bonds, cash leaves commercial bank reserves.",
    explanation:
      "Selling government securities drains reserves from commercial banks (contractionary monetary policy), raising interbank rates and restraining credit expansion.",
  },
  {
    subtopic: "Physical Geography & Earth Atmosphere",
    difficulty: "beginner",
    question:
      "In which layer of Earth's atmosphere does the Stratospheric Ozone Layer predominantly reside, absorbing harmful ultraviolet (UV-B) solar radiation?",
    correct: "Stratosphere",
    distractors: ["Troposphere", "Mesosphere", "Thermosphere"],
    tfTrue:
      "Roughly 90% of atmospheric ozone is concentrated in the Stratosphere between 15 km and 35 km altitude.",
    tfFalse:
      "Almost all weather clouds, rainfall, and the ozone shield occur exclusively inside the Exosphere.",
    fillPrompt:
      "Earth's protective ozone layer is located primarily within the _____ layer of the atmosphere.",
    fillAnswers: ["Stratosphere"],
    hint: "Located directly above the Troposphere and below the Mesosphere.",
    explanation:
      "The ozone layer lies in the lower Stratosphere (~15–35 km above Earth), absorbing 97–99% of the Sun's medium-frequency UV light.",
  },
  {
    subtopic: "Modern Indian History",
    difficulty: "intermediate",
    question:
      "The historic Dandi March (Salt Satyagraha) of March–April 1930 launched which major mass movement of the Indian independence struggle?",
    correct: "Civil Disobedience Movement",
    distractors: [
      "Non-Cooperation Movement (1920)",
      "Swadeshi Movement (1905)",
      "Quit India Movement (1942)",
    ],
    tfTrue:
      "Mahatma Gandhi walked from Sabarmati Ashram to Dandi in 1930 to defy the British salt monopoly and inaugurate the Civil Disobedience Movement.",
    tfFalse:
      "The 1930 Dandi Salt March marked the conclusion of the 1942 Quit India Movement.",
    fillPrompt:
      "In March 1930, Mahatma Gandhi led the Salt March to _____ to launch the Civil Disobedience Movement.",
    fillAnswers: ["Dandi"],
    hint: "Non-Cooperation was 1920–22, Salt Satyagraha was 1930, and Quit India was 1942.",
    explanation:
      "Starting on 12 March 1930 from Sabarmati Ashram and reaching coastal Dandi on 6 April 1930, the Salt March inaugurated the nationwide Civil Disobedience Movement.",
  },
  {
    subtopic: "International Institutions & Postwar Order",
    difficulty: "hard",
    question:
      "Which 1944 international monetary conference established both the International Monetary Fund (IMF) and the World Bank (IBRD)?",
    correct: "Bretton Woods Conference",
    distractors: [
      "Yalta Conference",
      "Treaty of Versailles",
      "Bandung Conference",
    ],
    tfTrue:
      "Delegates from 44 Allied nations met at Bretton Woods, New Hampshire in July 1944 to create the IMF and the World Bank.",
    tfFalse:
      "The IMF and World Bank were founded at the Congress of Vienna in 1815.",
    fillPrompt:
      "The 1944 _____ Woods Conference created the IMF and the International Bank for Reconstruction and Development.",
    fillAnswers: ["Bretton", "Bretton Woods"],
    hint: "Named after the Mount Washington Hotel resort in New Hampshire, USA.",
    explanation:
      "The July 1944 Bretton Woods Conference established the IMF to oversee exchange rate stability and balance-of-payments support and the IBRD (World Bank) for postwar reconstruction.",
  },
  {
    subtopic: "Plate Tectonics & Seismology",
    difficulty: "intermediate",
    question:
      "What term describes the point on Earth's surface vertically above the underground focus (hypocenter) where an earthquake rupture originates?",
    correct: "Epicenter",
    distractors: ["Mohorovičić discontinuity", "Subduction trench", "Caldera"],
    tfTrue:
      "An earthquake's focus (hypocenter) is underground, whereas its epicenter is the point directly above it on Earth's surface.",
    tfFalse:
      "S-waves (secondary shear seismic waves) travel fastest through Earth's liquid outer core.",
    fillPrompt:
      "The point on Earth's surface directly above an earthquake's underground focus is called the _____.",
    fillAnswers: ["Epicenter", "Epicentre"],
    hint: "Distinguish 'hypo-' (underneath) from 'epi-' (upon the surface).",
    explanation:
      "Seismic rupture begins at the underground hypocenter (focus); the surface projection directly overhead is the epicenter.",
  },
  {
    subtopic: "Fiscal Policy & Public Economics",
    difficulty: "hard",
    question:
      "Which measure captures a government's current-year borrowing requirement excluding interest payments on previously accumulated public debt?",
    correct: "Primary Deficit",
    distractors: [
      "Gross Fiscal Deficit",
      "Current Account Deficit",
      "Purchasing Power Parity",
    ],
    tfTrue:
      "Primary Deficit equals Fiscal Deficit minus Interest Payments on past debt.",
    tfFalse:
      "Primary Deficit is always strictly larger than Fiscal Deficit when interest payments are positive.",
    fillPrompt:
      "Fiscal Deficit minus Interest Payments on past borrowings is defined as _____ Deficit.",
    fillAnswers: ["Primary", "Primary Deficit"],
    hint: "Subtract legacy debt-servicing interest from Gross Fiscal Deficit.",
    explanation:
      "Primary Deficit = Fiscal Deficit − Interest Payments. It isolates how much current government expenditure (excluding past debt interest) exceeds non-debt receipts.",
  },
];

const ENGLISH_VERBAL_BANK: FactualBankItem[] = [
  {
    subtopic: "Subject-Verb Agreement",
    difficulty: "intermediate",
    question:
      "Choose the grammatically correct verb form to complete the sentence:\n\"Neither the project lead nor the junior engineers _____ aware of the server outage last night.\"",
    correct: "were",
    distractors: ["was", "is", "has been"],
    tfTrue:
      "In 'neither ... nor' constructions, the verb agrees in number with the subject closer to it ('engineers' → plural 'were').",
    tfFalse:
      "In 'neither the manager nor the employees...', the verb must always be singular regardless of noun order.",
    fillPrompt:
      "Complete with the correct past-tense verb: 'Neither the captain nor the players _____ informed of the delay.'",
    fillAnswers: ["were"],
    hint: "With 'neither A nor B', match the verb to the nearer subject B ('engineers' / 'players').",
    explanation:
      "By the proximity rule for correlative conjunctions ('neither...nor', 'either...or'), the verb agrees with the subject closest to it ('engineers', plural past → 'were').",
  },
  {
    subtopic: "Vocabulary — Precision Antonyms & Synonyms",
    difficulty: "hard",
    question:
      "Which word is closest in meaning to 'EPHEMERAL'?",
    correct: "Short-lived and fleeting",
    distractors: [
      "Permanent and indestructible",
      "Bitterly sarcastic in tone",
      "Universally mandatory",
    ],
    tfTrue:
      "'Ephemeral' describes something lasting for a very brief time, derived from Greek 'ephemeros' (lasting a day).",
    tfFalse:
      "'Ephemeral' means eternal and unchanging across centuries.",
    fillPrompt:
      "Something lasting only a very brief, transitory period of time is described as _____ (starts with 'ephem').",
    fillAnswers: ["ephemeral"],
    hint: "Think of mayflies (Ephemeroptera) that live for barely a day.",
    explanation:
      "'Ephemeral' means transitory, fleeting, or short-lived (antonym: perennial, permanent, enduring).",
  },
  {
    subtopic: "Active & Passive Voice",
    difficulty: "beginner",
    question:
      "Select the accurate passive-voice transformation of:\n\"The committee reviewed all forty proposals before noon.\"",
    correct: "All forty proposals were reviewed by the committee before noon.",
    distractors: [
      "All forty proposals had been reviewing by the committee before noon.",
      "All forty proposals are being reviewed by the committee before noon.",
      "All forty proposals has been reviewed by the committee before noon.",
    ],
    tfTrue:
      "Simple past active ('reviewed') converts to 'was/were + past participle' ('were reviewed') in passive voice.",
    tfFalse:
      "Converting simple past active into passive voice changes the tense to future continuous.",
    fillPrompt:
      "Passive form of 'She wrote the report': 'The report _____ written by her.'",
    fillAnswers: ["was"],
    hint: "Preserve simple past tense: plural object + were + past participle.",
    explanation:
      "Active simple past ('reviewed') transforms into plural simple past passive ('were reviewed') to preserve tense and number.",
  },
];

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

function bankItemToQuestion(
  item: FactualBankItem,
  qIndex: number,
  qType: QuestionType,
  diff: QuestionDifficulty
): QuizQuestion {
  const id = `q_fb_${Date.now()}_${qIndex}_${Math.random().toString(36).slice(2, 6)}`;

  if (qType === "fill_blank") {
    return {
      id,
      index: qIndex,
      type: "fill_blank",
      subtopic: item.subtopic,
      difficulty: diff,
      question: item.fillPrompt,
      acceptableAnswers: item.fillAnswers,
      hint: item.hint,
      explanation: item.explanation,
    };
  }

  if (qType === "true_false") {
    const isTrue = qIndex % 2 === 0;
    return {
      id,
      index: qIndex,
      type: "true_false",
      subtopic: item.subtopic,
      difficulty: diff,
      question: isTrue ? item.tfTrue : item.tfFalse,
      options: ["True", "False"],
      correctOptionIndex: isTrue ? 0 : 1,
      hint: item.hint,
      explanation: item.explanation,
    };
  }

  const opts = seededShuffle([item.correct, ...item.distractors], qIndex + 31);
  return {
    id,
    index: qIndex,
    type: qType === "multi_select" ? "mcq" : qType,
    subtopic: item.subtopic,
    difficulty: diff,
    question: item.question,
    options: opts,
    correctOptionIndex: opts.indexOf(item.correct),
    hint: item.hint,
    explanation: item.explanation,
  };
}

/**
 * Extracts structured facts from user-provided study notes / pasted text
 */
function synthesizeFromSourceNotes(
  blueprint: QuizBlueprint,
  batchSize: number,
  startIndex: number
): QuizQuestion[] {
  const raw = (blueprint.sourceText || "").trim();
  const sentences = raw
    .replace(/\r\n/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 360);

  if (sentences.length === 0) return [];

  const stopWords = new Set([
    "which",
    "their",
    "there",
    "these",
    "those",
    "where",
    "while",
    "about",
    "after",
    "before",
    "between",
    "through",
    "because",
    "however",
    "therefore",
    "during",
    "within",
    "without",
    "should",
    "would",
    "could",
    "other",
    "every",
    "first",
    "second",
    "using",
    "under",
  ]);

  const allKeyTerms: string[] = [];
  for (const s of sentences) {
    const words = s.match(/\b[A-Za-z0-9][A-Za-z0-9_-]{3,}\b/g) || [];
    for (const w of words) {
      if (!stopWords.has(w.toLowerCase()) && !allKeyTerms.includes(w)) {
        allKeyTerms.push(w);
      }
    }
  }

  const allowedTypes: QuestionType[] =
    blueprint.questionTypes.length > 0 ? blueprint.questionTypes : ["mcq"];
  const diffs: QuestionDifficulty[] = ["beginner", "intermediate", "hard", "expert"];
  const results: QuizQuestion[] = [];

  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const sent = sentences[qIndex % sentences.length];
    const qType = allowedTypes[qIndex % allowedTypes.length];
    const diff =
      blueprint.difficulty === "adaptive"
        ? diffs[qIndex % diffs.length]
        : blueprint.difficulty;
    const id = `q_notes_${Date.now()}_${qIndex}_${Math.random().toString(36).slice(2, 6)}`;

    const sentWords = (sent.match(/\b[A-Za-z0-9][A-Za-z0-9_-]{3,}\b/g) || []).filter(
      (w) => !stopWords.has(w.toLowerCase())
    );
    const targetTerm =
      sentWords[(qIndex >> 1) % Math.max(1, sentWords.length)] || "concept";

    const blankedSentence = sent.replace(
      new RegExp(`\\b${targetTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`),
      "_____"
    );

    if (qType === "fill_blank" && blankedSentence !== sent) {
      results.push({
        id,
        index: qIndex,
        type: "fill_blank",
        subtopic: "Source Material Analysis",
        difficulty: diff,
        question: `Complete the statement from your study material:\n"${blankedSentence}"`,
        acceptableAnswers: [targetTerm],
        hint: `Starts with "${targetTerm.slice(0, 2)}" (${targetTerm.length} characters).`,
        explanation: `Original passage statement: "${sent}"`,
      });
      continue;
    }

    if (qType === "true_false") {
      const makeTrue = qIndex % 2 === 0;
      const altTerm =
        allKeyTerms.find((t) => t.toLowerCase() !== targetTerm.toLowerCase()) ||
        "an unrelated factor";
      const statement = makeTrue
        ? sent
        : blankedSentence !== sent
        ? blankedSentence.replace("_____", altTerm)
        : `According to the text, ${targetTerm} plays no role in this topic.`;
      results.push({
        id,
        index: qIndex,
        type: "true_false",
        subtopic: "Source Verification",
        difficulty: diff,
        question: `True or False based on your notes:\n"${statement}"`,
        options: ["True", "False"],
        correctOptionIndex: makeTrue ? 0 : 1,
        hint: "Cross-check the exact relationship stated in the source passage.",
        explanation: makeTrue
          ? `Confirmed directly by the text: "${sent}"`
          : `False — the source material actually states: "${sent}"`,
      });
      continue;
    }

    const otherTerms = allKeyTerms.filter(
      (t) => t.toLowerCase() !== targetTerm.toLowerCase()
    );
    const distractors = seededShuffle(
      otherTerms.length >= 3
        ? otherTerms
        : [...otherTerms, "None of these", "Inverse relation", "External baseline"],
      qIndex + 19
    ).slice(0, 3);
    const opts = seededShuffle([targetTerm, ...distractors], qIndex + 31);

    results.push({
      id,
      index: qIndex,
      type: "mcq",
      subtopic: "Key Concept Recall",
      difficulty: diff,
      question: `Which term accurately completes this statement from your study material?\n"${
        blankedSentence !== sent ? blankedSentence : `${sent} (Key focus: _____)`
      }"`,
      options: opts,
      correctOptionIndex: opts.indexOf(targetTerm),
      hint: "Consider the surrounding context in your provided notes.",
      explanation: `From the source notes: "${sent}"`,
    });
  }

  return results;
}

export function generateLocalQuizBatch(
  blueprint: QuizBlueprint,
  batchSize: number,
  startIndex: number
): { title: string; questions: QuizQuestion[] } {
  const topicRaw = (blueprint.topic || "General Knowledge").trim();
  const combinedQuery = `${topicRaw} ${blueprint.customInstructions || ""}`;
  const lower = combinedQuery.toLowerCase();

  // 1. Source Study Notes Mode
  if (blueprint.sourceMode === "notes" && blueprint.sourceText?.trim()) {
    const fromNotes = synthesizeFromSourceNotes(blueprint, batchSize, startIndex);
    if (fromNotes.length > 0) {
      return {
        title: blueprint.title || `${topicRaw || "Study Notes"} Quiz`,
        questions: fromNotes,
      };
    }
  }

  // Deterministic per-quiz variation seed from topic characters + minute bucket
  const sessionSeed =
    topicRaw.split("").reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) %
    100000;

  // 2. Mathematics / Quantitative / Calculus / Algebra / Trig / Geometry / Aptitude
  if (isMathTopicQuery(combinedQuery)) {
    return {
      title: blueprint.title || `${topicRaw} — Precision Mathematics Quiz`,
      questions: generatePrecisionMathBatch({
        topic: topicRaw,
        customInstructions: blueprint.customInstructions,
        questionTypes: blueprint.questionTypes,
        difficulty: blueprint.difficulty,
        batchSize,
        startIndex,
        sessionSeed,
      }),
    };
  }

  // 3. JEE / PCM Combined Exam Mix (Math + Physics + Chemistry!)
  if (/\b(jee|pcm|engineering entrance)\b/.test(lower)) {
    const mixed: QuizQuestion[] = [];
    for (let i = 0; i < batchSize; i++) {
      const qIdx = startIndex + i;
      if (qIdx % 3 === 0) {
        mixed.push(
          ...generatePrecisionMathBatch({
            topic: "Calculus Algebra Trigonometry Matrices",
            questionTypes: blueprint.questionTypes,
            difficulty: blueprint.difficulty,
            batchSize: 1,
            startIndex: qIdx,
            sessionSeed,
          })
        );
      } else if (qIdx % 3 === 1) {
        mixed.push(
          ...generatePhysicsBatch(
            1,
            qIdx,
            blueprint.questionTypes,
            blueprint.difficulty,
            sessionSeed
          )
        );
      } else {
        mixed.push(
          ...generateChemistryBatch(
            1,
            qIdx,
            blueprint.questionTypes,
            blueprint.difficulty,
            sessionSeed
          )
        );
      }
    }
    return {
      title: blueprint.title || `${topicRaw} — JEE PCM Mock Quiz`,
      questions: mixed,
    };
  }

  // 4. Physics
  if (isPhysicsQuery(combinedQuery)) {
    return {
      title: blueprint.title || `${topicRaw} — Physics Quiz`,
      questions: generatePhysicsBatch(
        batchSize,
        startIndex,
        blueprint.questionTypes,
        blueprint.difficulty,
        sessionSeed
      ),
    };
  }

  // 5. Chemistry
  if (isChemistryQuery(combinedQuery)) {
    return {
      title: blueprint.title || `${topicRaw} — Chemistry Quiz`,
      questions: generateChemistryBatch(
        batchSize,
        startIndex,
        blueprint.questionTypes,
        blueprint.difficulty,
        sessionSeed
      ),
    };
  }

  // 6. Biology / NEET
  if (isBiologyQuery(combinedQuery)) {
    return {
      title: blueprint.title || `${topicRaw} — Biology & Genetics Quiz`,
      questions: generateBiologyBatch(
        batchSize,
        startIndex,
        blueprint.questionTypes,
        blueprint.difficulty,
        sessionSeed
      ),
    };
  }

  // 7. Coding / CS / Python / JS / SQL / DSA
  if (isCodingQuery(combinedQuery)) {
    return {
      title: blueprint.title || `${topicRaw} — Technical Coding Quiz`,
      questions: generateCodingBatch(
        combinedQuery,
        batchSize,
        startIndex,
        blueprint.questionTypes,
        blueprint.difficulty,
        sessionSeed
      ),
    };
  }

  // 8. English Grammar & Verbal (ONLY when explicitly requested!)
  const allowedTypes: QuestionType[] =
    blueprint.questionTypes.length > 0 ? blueprint.questionTypes : ["mcq"];
  const diffs: QuestionDifficulty[] = ["beginner", "intermediate", "hard", "expert"];

  if (/\b(english|grammar|vocab|synonym|antonym|idiom|tense|verbal)\b/.test(lower)) {
    const questions: QuizQuestion[] = [];
    for (let i = 0; i < batchSize; i++) {
      const qIndex = startIndex + i;
      const item = ENGLISH_VERBAL_BANK[qIndex % ENGLISH_VERBAL_BANK.length];
      const qType = allowedTypes[qIndex % allowedTypes.length];
      const diff =
        blueprint.difficulty === "adaptive"
          ? diffs[qIndex % diffs.length]
          : blueprint.difficulty;
      questions.push(bankItemToQuestion(item, qIndex, qType, diff));
    }
    return {
      title: blueprint.title || `${topicRaw} — English & Verbal Quiz`,
      questions,
    };
  }

  // 9. History / Polity / Economics / Geography / General Knowledge Interdisciplinary Mix
  const questions: QuizQuestion[] = [];
  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const qType = allowedTypes[qIndex % allowedTypes.length];
    const diff =
      blueprint.difficulty === "adaptive"
        ? diffs[qIndex % diffs.length]
        : blueprint.difficulty;

    if (
      /\b(history|polity|constitution|upsc|civics|econom|geography|world|gk|general knowledge)\b/.test(
        lower
      )
    ) {
      const item =
        HISTORY_POLITY_GEO_BANK[qIndex % HISTORY_POLITY_GEO_BANK.length];
      questions.push(bankItemToQuestion(item, qIndex, qType, diff));
    } else {
      // Multi-domain high-precision Academic Bowl (History/Geo + Science + Quant + CS — zero generic corporate English!)
      const mod = qIndex % 4;
      if (mod === 0) {
        const item =
          HISTORY_POLITY_GEO_BANK[
            Math.floor(qIndex / 4) % HISTORY_POLITY_GEO_BANK.length
          ];
        questions.push(bankItemToQuestion(item, qIndex, qType, diff));
      } else if (mod === 1) {
        questions.push(
          ...generatePhysicsBatch(1, qIndex, [qType], blueprint.difficulty, sessionSeed)
        );
      } else if (mod === 2) {
        questions.push(
          ...generatePrecisionMathBatch({
            topic: "Algebra Probability Number Theory",
            questionTypes: [qType],
            difficulty: blueprint.difficulty,
            batchSize: 1,
            startIndex: qIndex,
            sessionSeed,
          })
        );
      } else {
        questions.push(
          ...generateChemistryBatch(1, qIndex, [qType], blueprint.difficulty, sessionSeed)
        );
      }
    }
  }

  return {
    title: blueprint.title || `${topicRaw} Quiz`,
    questions,
  };
}

export function synthesizeArchitectReplyLocal(userMessage: string): {
  reply: string;
  blueprint: QuizBlueprint;
} {
  const text = userMessage.trim();
  const lower = text.toLowerCase();

  const countMatch =
    text.match(/\b(\d{1,3})\s*(?:questions?|qs?|mcqs?|items?|problems?|numericals?)\b/i) ||
    text.match(/\bof\s+(\d{1,3})\b/i);
  const questionCount = countMatch
    ? Math.max(1, Math.min(500, parseInt(countMatch[1], 10)))
    : 15;

  const endlessMode = /\b(endless|infinite|unlimited|non-stop|never ending)\b/i.test(
    lower
  );

  const types: QuestionType[] = [];
  if (/\b(mcq|multiple choice)\b/i.test(lower)) types.push("mcq");
  if (/\b(multi[- ]?select|select all)\b/i.test(lower))
    types.push("multi_select");
  if (/\b(true\s*\/?\s*false|t\/f)\b/i.test(lower)) types.push("true_false");
  if (/\b(fill|blank|short answer|numerical|integer type)\b/i.test(lower))
    types.push("fill_blank");
  if (/\b(code|coding|scenario|case study|output|debug)\b/i.test(lower))
    types.push("code_scenario");
  if (/\b(mix|all types|variety|varied)\b/i.test(lower)) {
    types.push("mcq", "multi_select", "true_false", "fill_blank");
  }
  if (types.length === 0) types.push("mcq");

  let difficulty: DifficultyLevel = "adaptive";
  if (/\b(beginner|easy|basic|intro|class 6|class 7|class 8)\b/i.test(lower))
    difficulty = "beginner";
  else if (/\b(intermediate|medium|moderate|class 9|class 10)\b/i.test(lower))
    difficulty = "intermediate";
  else if (
    /\b(olympiad|expert|phd|jee advanced|gate|cat|extreme|brutal)\b/i.test(lower)
  )
    difficulty = "expert";
  else if (/\b(hard|tough|challenging|advanced|upsc|jee|neet|class 11|class 12)\b/i.test(lower))
    difficulty = "hard";

  let mode: QuizMode = "practice";
  if (/\b(exam|timed|mock test|test mode)\b/i.test(lower)) mode = "exam";
  else if (/\b(survival|streak|lives)\b/i.test(lower)) mode = "survival";
  else if (/\b(flashcard|flip|rapid review)\b/i.test(lower))
    mode = "flashcards";

  const negativeMarking = /\b(negative mark|minus mark|-1|upsc|jee|neet)\b/i.test(
    lower
  );

  let language = "English";
  const langMap: [RegExp, string][] = [
    [/\bhindi\b/i, "Hindi"],
    [/\bhinglish\b/i, "Hinglish"],
    [/\bspanish\b/i, "Spanish"],
    [/\bfrench\b/i, "French"],
    [/\bgerman\b/i, "German"],
    [/\bjapanese\b/i, "Japanese"],
  ];
  for (const [regex, name] of langMap) {
    if (regex.test(lower)) {
      language = name;
      break;
    }
  }

  const cleanedTopic =
    text
      .replace(
        /\b(make|create|generate|give|build|me|a|an|quiz|test|exam|on|about|for|with|questions?|mcqs?|of)\b/gi,
        " "
      )
      .replace(/\b\d{1,3}\b/g, " ")
      .replace(/\s+/g, " ")
      .trim() || text;

  const blueprint: QuizBlueprint = {
    title: `${cleanedTopic.slice(0, 52)} Quiz`,
    topic: cleanedTopic,
    sourceMode: endlessMode ? "endless" : "topic",
    customInstructions: text,
    language,
    questionCount: endlessMode ? 20 : questionCount,
    endlessMode,
    questionTypes: Array.from(new Set(types)),
    difficulty,
    mode,
    timerType: mode === "exam" ? "total" : "none",
    timeLimitSeconds: mode === "exam" ? questionCount * 60 : 0,
    negativeMarking,
  };

  const domainTag = isMathTopicQuery(cleanedTopic)
    ? "Symbolic Mathematics & Exact Numericals"
    : isPhysicsQuery(cleanedTopic)
    ? "Physics Equations & Numericals"
    : isChemistryQuery(cleanedTopic)
    ? "Chemistry Reactions & Stoichiometry"
    : isCodingQuery(cleanedTopic)
    ? "Executable Code & Complexity"
    : "Domain-Specific Assessment";

  const reply = `I've configured a **${
    endlessMode ? "Endless Stream" : `${questionCount}-question`
  }** quiz on **${cleanedTopic}** (${domainTag}, **${difficulty}** difficulty, **${mode.toUpperCase()}** mode). Click **Launch This Quiz** to start solving right away!`;

  return { reply, blueprint };
}

export function synthesizeTutorReplyLocal(
  question: QuizQuestion,
  userQuestion: string
): string {
  const correctSummary =
    question.type === "fill_blank"
      ? (question.acceptableAnswers || []).join(" / ")
      : question.type === "multi_select"
      ? (question.correctOptionIndices || [])
          .map((i) => question.options?.[i])
          .filter(Boolean)
          .join("; ")
      : question.options?.[question.correctOptionIndex ?? 0] || "";

  return `**Verified Answer (${question.subtopic}):**\n**${correctSummary}**\n\n**Worked Solution & Concept:**\n${question.explanation}\n\n**Problem-Solving Hint:**\n${question.hint}`;
}
