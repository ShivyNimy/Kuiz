import {
  DifficultyLevel,
  QuestionDifficulty,
  QuestionType,
  QuizQuestion,
} from "@/types/quiz";

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = Math.abs((seed * 1664525 + 1013904223) % 4294967296);
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function makeQuestionFromSpec(
  spec: {
    subtopic: string;
    difficulty: QuestionDifficulty;
    stem: string;
    codeSnippet?: string;
    codeLanguage?: string;
    correct: string;
    acceptedText?: string[];
    distractors: [string, string, string];
    tfTrue?: string;
    tfFalse?: string;
    hint: string;
    explanation: string;
  },
  qIndex: number,
  qType: QuestionType,
  seed: number
): QuizQuestion {
  const id = `q_pd_${Date.now()}_${qIndex}_${Math.random().toString(36).slice(2, 6)}`;

  if (qType === "fill_blank") {
    return {
      id,
      index: qIndex,
      type: "fill_blank",
      subtopic: spec.subtopic,
      difficulty: spec.difficulty,
      question: spec.stem,
      codeSnippet: spec.codeSnippet,
      codeLanguage: spec.codeLanguage,
      acceptableAnswers: [spec.correct, ...(spec.acceptedText || [])],
      hint: spec.hint,
      explanation: spec.explanation,
    };
  }

  if (qType === "true_false") {
    const isTrue = seed % 2 === 0;
    const text = isTrue
      ? spec.tfTrue || `${spec.stem} — Answer: ${spec.correct}`
      : spec.tfFalse || `${spec.stem} — Answer: ${spec.distractors[0]}`;
    return {
      id,
      index: qIndex,
      type: "true_false",
      subtopic: spec.subtopic,
      difficulty: spec.difficulty,
      question: text,
      codeSnippet: spec.codeSnippet,
      codeLanguage: spec.codeLanguage,
      options: ["True", "False"],
      correctOptionIndex: isTrue ? 0 : 1,
      hint: spec.hint,
      explanation: `${spec.explanation} (Statement is ${isTrue ? "True" : "False"}.)`,
    };
  }

  const allOpts = Array.from(new Set([spec.correct, ...spec.distractors]));
  const fallbacks = ["None of the above", "Cannot be determined", "Zero"];
  let fbIdx = 0;
  while (allOpts.length < 4 && fbIdx < fallbacks.length) {
    if (!allOpts.includes(fallbacks[fbIdx])) allOpts.push(fallbacks[fbIdx]);
    fbIdx++;
  }
  const shuffled = seededShuffle(allOpts.slice(0, 4), seed);

  if (qType === "multi_select") {
    const mItems = [
      { t: `Correct result: ${spec.correct}`, ok: true },
      { t: spec.hint.replace(/\.$/, ""), ok: true },
      { t: `Correct result: ${spec.distractors[0]}`, ok: false },
      { t: `Correct result: ${spec.distractors[1]}`, ok: false },
    ];
    const mShuffled = seededShuffle(mItems, seed + 13);
    return {
      id,
      index: qIndex,
      type: "multi_select",
      subtopic: spec.subtopic,
      difficulty: spec.difficulty,
      question: `${spec.stem}\n(Select ALL accurate statements)`,
      codeSnippet: spec.codeSnippet,
      codeLanguage: spec.codeLanguage,
      options: mShuffled.map((x) => x.t),
      correctOptionIndices: mShuffled
        .map((x, idx) => (x.ok ? idx : -1))
        .filter((idx) => idx >= 0),
      hint: spec.hint,
      explanation: spec.explanation,
    };
  }

  return {
    id,
    index: qIndex,
    type: qType === "code_scenario" ? "code_scenario" : "mcq",
    subtopic: spec.subtopic,
    difficulty: spec.difficulty,
    question: spec.stem,
    codeSnippet: spec.codeSnippet,
    codeLanguage: spec.codeLanguage,
    options: shuffled,
    correctOptionIndex: shuffled.indexOf(spec.correct),
    hint: spec.hint,
    explanation: spec.explanation,
  };
}

// ============================================================================
// 1. PHYSICS PROCEDURAL + CONCEPTUAL ENGINE
// ============================================================================
export function isPhysicsQuery(q: string): boolean {
  return /(physic|kinematic|projectile|newton|mechanic|gravitat|thermodynamic|carnot|optic|lens|mirror|circuit|ohm|resistor|capacit|electrostat|magnet|wave|doppler|quantum|relativit|jee\s*physic|neet\s*physic)/.test(
    q.toLowerCase()
  );
}

export function generatePhysicsBatch(
  batchSize: number,
  startIndex: number,
  questionTypes: QuestionType[],
  difficulty: DifficultyLevel,
  sessionSeed = 3571
): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  const types: QuestionType[] = questionTypes.length ? questionTypes : ["mcq"];

  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const seed = sessionSeed + qIndex * 43;
    const qType = types[qIndex % types.length];
    const diff: QuestionDifficulty =
      difficulty === "adaptive"
        ? (["beginner", "intermediate", "hard", "expert"] as const)[qIndex % 4]
        : difficulty;
    const variant = qIndex % 6;

    if (variant === 0) {
      // Kinematics: s = u*t + 1/2 a t^2
      const u = 4 + (seed % 8) * 2;
      const a = 2 + ((seed >> 2) % 4) * 2;
      const t = 3 + (seed % 5);
      const s = u * t + 0.5 * a * t * t;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Kinematics — Uniform Acceleration",
            difficulty: diff,
            stem: `A particle starts with an initial velocity of ${u} m/s and accelerates uniformly at ${a} m/s² along a straight line. What distance does it cover in ${t} seconds?`,
            correct: `${s} m`,
            acceptedText: [String(s), `${s} m`],
            distractors: [
              `${u * t + a * t * t} m`,
              `${u + a * t} m`,
              `${Math.abs(u * t - 0.5 * a * t * t)} m`,
            ],
            hint: "Apply the second equation of motion: s = ut + ½at².",
            explanation: `Using s = ut + ½at²:\ns = (${u})(${t}) + ½(${a})(${t}²) = ${u * t} + ${0.5 * a * t * t} = ${s} m.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (variant === 1) {
      // DC Circuits: Parallel + Series Resistors & Current I = V / R_eq
      const rPar = [6, 12, 18, 24][seed % 4];
      // Two parallel resistors R1 = rPar, R2 = rPar * 2 => R_p = (2/3) * rPar (exact integer!)
      const r1 = rPar;
      const r2 = rPar * 2;
      const rp = (r1 * r2) / (r1 + r2);
      const rSeries = 2 + (seed % 5) * 2;
      const rEq = rp + rSeries;
      const currentA = 2 + (seed % 4);
      const voltage = currentA * rEq;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Current Electricity — DC Circuits",
            difficulty: diff,
            stem: `Two resistors of ${r1} Ω and ${r2} Ω are connected in parallel, and this combination is connected in series with a ${rSeries} Ω resistor across an ideal ${voltage} V battery. What is the total current drawn from the battery?`,
            correct: `${currentA} A`,
            acceptedText: [String(currentA), `${currentA} A`],
            distractors: [
              `${(voltage / (r1 + r2 + rSeries)).toFixed(2)} A`,
              `${currentA * 2} A`,
              `${rEq} A`,
            ],
            hint: "First compute R_parallel = (R₁·R₂)/(R₁ + R₂), add R_series for R_eq, then use I = V / R_eq.",
            explanation: `Step 1: R_parallel = (${r1} × ${r2}) / (${r1} + ${r2}) = ${rp} Ω.\nStep 2: Total equivalent resistance R_eq = ${rp} + ${rSeries} = ${rEq} Ω.\nStep 3: Total current I = V / R_eq = ${voltage} / ${rEq} = ${currentA} A.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (variant === 2) {
      // Projectile Motion Maximum Height: H = u^2 sin^2(θ) / (2g), take g = 10 m/s^2, θ = 30°
      const u = (2 + (seed % 5)) * 20; // 40, 60, 80, 100, 120 m/s
      // sin(30°) = 1/2 => sin^2(30°) = 1/4 => H = u^2 / (4 * 20) = u^2 / 80 -> exact integer!
      const H = (u * u) / 80;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Projectile Motion",
            difficulty: diff,
            stem: `A projectile is launched from ground level with speed u = ${u} m/s at an angle of 30° above the horizontal (take g = 10 m/s² and neglect air resistance). What is the maximum vertical height reached?`,
            correct: `${H} m`,
            acceptedText: [String(H), `${H} m`],
            distractors: [
              `${(u * u) / 20} m`,
              `${H * 2} m`,
              `${(u * u * 3) / 80} m`,
            ],
            hint: "Use H_max = (u² sin²θ) / (2g) with sin(30°) = 1/2.",
            explanation: `H_max = (u² sin²30°) / (2g) = (${u}² × 1/4) / (2 × 10) = ${u * u} / 80 = ${H} m.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (variant === 3) {
      // Ray Optics — Convex Lens Formula: 1/v - 1/u = 1/f
      const f = 10 + (seed % 4) * 5; // 10, 15, 20, 25 cm
      const uMag = 3 * f; // object at u = -3f => 1/v = 1/f - 1/(3f) = 2/(3f) -> pick f divisible by 2 so v = 1.5*f is integer!
      const fEven = 10 + (seed % 4) * 4; // 10, 14, 18, 22
      const objDist = 3 * fEven;
      const vImg = (3 * fEven) / 2;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Ray Optics — Thin Lens Formula",
            difficulty: diff,
            stem: `An object is placed ${objDist} cm in front of a thin converging (convex) lens of focal length ${fEven} cm. At what distance behind the lens is the real image formed?`,
            correct: `${vImg} cm`,
            acceptedText: [String(vImg), `${vImg} cm`],
            distractors: [
              `${2 * fEven} cm`,
              `${objDist} cm`,
              `${(3 * fEven) / 4} cm`,
            ],
            hint: "Apply the thin lens equation 1/v − 1/u = 1/f with u = −" + objDist + " cm and f = +" + fEven + " cm.",
            explanation: `Using sign convention (u = −${objDist} cm, f = +${fEven} cm):\n1/v = 1/f + 1/u = 1/${fEven} − 1/${objDist} = (3 − 1)/${objDist} = 2/${objDist} = 1/${vImg}.\nThus v = +${vImg} cm (real image behind the lens).`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (variant === 4) {
      // Thermodynamics Carnot Engine Efficiency: η = 1 - Tc / Th
      const tc = 300;
      const ratios = [2, 4, 5][seed % 3]; // Th = 600K (50%), 1200K (75%), 1500K... wait let's do clean percentages!
      const thList = [500, 600, 750, 1000, 1200];
      const th = thList[seed % thList.length];
      const effPct = Math.round((1 - tc / th) * 100);
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Thermodynamics — Carnot Cycle",
            difficulty: diff,
            stem: `An ideal Carnot heat engine operates between a hot source at ${th} K and a cold sink at ${tc} K. What is its maximum theoretical thermal efficiency?`,
            correct: `${effPct}%`,
            acceptedText: [String(effPct), `${effPct}%`],
            distractors: [
              `${100 - effPct}%`,
              `${Math.min(99, effPct + 15)}%`,
              `${Math.round((tc / th) * 50)}%`,
            ],
            hint: "Use Carnot efficiency η = (1 − T_cold / T_hot) × 100% with Kelvin temperatures.",
            explanation: `η = (1 − ${tc}/${th}) × 100% = (${th - tc}/${th}) × 100% = ${effPct}%.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else {
      // Work-Energy & Kinetic Energy Momentum Relation: KE = p^2 / (2m)
      // If momentum increases by 100% (doubles), KE increases by 300% (quadruples)! Or exact KE = 1/2 m v^2
      const m = 2 + (seed % 6);
      const v = 4 + ((seed >> 1) % 7) * 2;
      const ke = 0.5 * m * v * v;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Work, Energy & Momentum",
            difficulty: "beginner",
            stem: `A body of mass ${m} kg moves with a speed of ${v} m/s. What is its translational kinetic energy?`,
            correct: `${ke} J`,
            acceptedText: [String(ke), `${ke} J`],
            distractors: [
              `${m * v * v} J`,
              `${m * v} J`,
              `${ke / 2} J`,
            ],
            hint: "Compute KE = ½ m v².",
            explanation: `KE = ½ × ${m} × ${v}² = ½ × ${m} × ${v * v} = ${ke} Joules.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    }
  }

  return out;
}

// ============================================================================
// 2. CHEMISTRY PROCEDURAL + CONCEPTUAL ENGINE
// ============================================================================
export function isChemistryQuery(q: string): boolean {
  return /(chemist|molarit|stoichiometr|periodic|acid|base|\bph\b|redox|oxidation|organic|iupac|alkane|alkene|hybridiz|mole\b|avogadro|gas law|electrochem|jee\s*chem|neet\s*chem)/.test(
    q.toLowerCase()
  );
}

export function generateChemistryBatch(
  batchSize: number,
  startIndex: number,
  questionTypes: QuestionType[],
  difficulty: DifficultyLevel,
  sessionSeed = 4999
): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  const types: QuestionType[] = questionTypes.length ? questionTypes : ["mcq"];

  const oxCompounds: { formula: string; elem: string; ox: string; steps: string }[] = [
    { formula: "KMnO₄", elem: "Mn", ox: "+7", steps: "+1 + x + 4(−2) = 0 ⇒ x = +7" },
    { formula: "K₂Cr₂O₇", elem: "Cr", ox: "+6", steps: "2(+1) + 2x + 7(−2) = 0 ⇒ 2x = 12 ⇒ x = +6" },
    { formula: "H₂SO₄", elem: "S", ox: "+6", steps: "2(+1) + x + 4(−2) = 0 ⇒ x = +6" },
    { formula: "Na₂S₂O₃", elem: "S (average)", ox: "+2", steps: "2(+1) + 2x + 3(−2) = 0 ⇒ 2x = 4 ⇒ x = +2" },
    { formula: "HNO₃", elem: "N", ox: "+5", steps: "+1 + x + 3(−2) = 0 ⇒ x = +5" },
    { formula: "H₃PO₄", elem: "P", ox: "+5", steps: "3(+1) + x + 4(−2) = 0 ⇒ x = +5" },
  ];

  const hybridMolecules: { mol: string; hyb: string; geom: string }[] = [
    { mol: "CH₄ (Methane)", hyb: "sp³", geom: "Tetrahedral (109.5°)" },
    { mol: "BF₃ (Boron trifluoride)", hyb: "sp²", geom: "Trigonal planar (120°)" },
    { mol: "CO₂ (Carbon dioxide)", hyb: "sp", geom: "Linear (180°)" },
    { mol: "SF₆ (Sulfur hexafluoride)", hyb: "sp³d²", geom: "Octahedral (90°)" },
    { mol: "PCl₅ (Phosphorus pentachloride)", hyb: "sp³d", geom: "Trigonal bipyramidal" },
  ];

  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const seed = sessionSeed + qIndex * 53;
    const qType = types[qIndex % types.length];
    const diff: QuestionDifficulty =
      difficulty === "adaptive"
        ? (["beginner", "intermediate", "hard", "expert"] as const)[qIndex % 4]
        : difficulty;
    const v = qIndex % 4;

    if (v === 0) {
      // Molarity Calculation: NaOH (Molar mass = 40 g/mol)
      const moles = (1 + (seed % 5)) * 0.5; // 0.5, 1.0, 1.5, 2.0, 2.5 mol
      const massG = moles * 40;
      const volMl = [250, 500, 1000, 2000][seed % 4];
      const volL = volMl / 1000;
      const molarity = Number((moles / volL).toFixed(2));
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Stoichiometry & Solution Molarity",
            difficulty: diff,
            stem: `What is the molarity (M) of an aqueous solution prepared by dissolving ${massG} g of NaOH (molar mass = 40 g/mol) to a final solution volume of ${volMl} mL?`,
            correct: `${molarity} M`,
            acceptedText: [String(molarity), `${molarity} M`],
            distractors: [
              `${Number((molarity / 2).toFixed(2))} M`,
              `${Number((massG / volL).toFixed(1))} M`,
              `${Number((molarity * 2).toFixed(2))} M`,
            ],
            hint: "Compute moles n = mass / 40, convert mL to Liters (÷ 1000), and apply M = n / V(L).",
            explanation: `Step 1: Moles of NaOH = ${massG} g / 40 g·mol⁻¹ = ${moles} mol.\nStep 2: Volume in liters = ${volMl} / 1000 = ${volL} L.\nStep 3: Molarity M = ${moles} / ${volL} = ${molarity} M.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (v === 1) {
      // Oxidation State
      const item = oxCompounds[seed % oxCompounds.length];
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Redox Reactions & Oxidation States",
            difficulty: diff,
            stem: `Determine the oxidation state of ${item.elem} in ${item.formula}.`,
            correct: item.ox,
            acceptedText: [item.ox, item.ox.replace("+", "")],
            distractors: ["+4", "+3", "−2"].filter((x) => x !== item.ox).concat(["+8"]).slice(0, 3) as [string, string, string],
            hint: "Assign +1 to alkali metals / H and −2 to oxygen, then set total charge equal to 0.",
            explanation: `For neutral ${item.formula}: ${item.steps}. Thus the oxidation state of ${item.elem} is ${item.ox}.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (v === 2) {
      // pH Calculation of Strong Acid / Strong Base
      const exp = 2 + (seed % 4); // 10^-2 to 10^-5 M
      const isBase = seed % 2 === 1;
      const ph = isBase ? 14 - exp : exp;
      const species = isBase ? "KOH (strong monoprotic base)" : "HCl (strong monoprotic acid)";
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Ionic Equilibrium — pH & pOH",
            difficulty: diff,
            stem: `Calculate the pH at 25°C of a 1.0 × 10⁻${exp} M aqueous solution of ${species}.`,
            correct: String(ph),
            distractors: [
              String(isBase ? exp : 14 - exp),
              String(ph + 1),
              String(Math.max(1, ph - 2)),
            ],
            hint: isBase
              ? `First find pOH = −log₁₀[OH⁻] = ${exp}, then use pH + pOH = 14 at 25°C.`
              : `For complete dissociation of strong acid HCl, [H⁺] = 10⁻${exp} M and pH = −log₁₀[H⁺].`,
            explanation: isBase
              ? `[OH⁻] = 1.0 × 10⁻${exp} M ⇒ pOH = ${exp}. At 25°C, pH = 14 − pOH = 14 − ${exp} = ${ph}.`
              : `[H⁺] = 1.0 × 10⁻${exp} M ⇒ pH = −log₁₀(10⁻${exp}) = ${ph}.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else {
      // Hybridization & VSEPR Geometry
      const hItem = hybridMolecules[seed % hybridMolecules.length];
      const wrongHybs = ["sp", "sp²", "sp³", "sp³d", "sp³d²"].filter(
        (x) => x !== hItem.hyb
      ) as [string, string, string];
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Chemical Bonding — Hybridization & VSEPR",
            difficulty: diff,
            stem: `What is the hybridization of the central atom in ${hItem.mol}?`,
            correct: hItem.hyb,
            distractors: [wrongHybs[0], wrongHybs[1], wrongHybs[2]],
            hint: `Count total sigma bonds + lone pairs (steric number) around the central atom (${hItem.geom}).`,
            explanation: `${hItem.mol} has ${hItem.geom} electron-domain geometry, corresponding to ${hItem.hyb} hybridization.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    }
  }

  return out;
}

// ============================================================================
// 3. CODING / COMPUTER SCIENCE LANGUAGE-SPECIFIC ENGINE
// ============================================================================
export function isCodingQuery(q: string): boolean {
  return /(\bcode\b|coding|program|python|javascript|typescript|\bjs\b|\bts\b|react|c\+\+|\bcpp\b|\bjava\b|\bsql\b|database|algorithm|\bdsa\b|data structure|array|linked list|binary tree|leetcode)/.test(
    q.toLowerCase()
  );
}

export function generateCodingBatch(
  topic: string,
  batchSize: number,
  startIndex: number,
  questionTypes: QuestionType[],
  difficulty: DifficultyLevel,
  sessionSeed = 6151
): QuizQuestion[] {
  const lower = topic.toLowerCase();
  const wantPython = /python/.test(lower) || (!/javascript|\bjs\b|\bsql\b|c\+\+/.test(lower));
  const wantJS = /javascript|typescript|\bjs\b|\bts\b|react/.test(lower);
  const wantSQL = /\bsql\b|database|postgres|mysql/.test(lower);

  const types: QuestionType[] = questionTypes.length ? questionTypes : ["mcq"];
  const out: QuizQuestion[] = [];

  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const seed = sessionSeed + qIndex * 61;
    const qType = types[qIndex % types.length];
    const diff: QuestionDifficulty =
      difficulty === "adaptive"
        ? (["beginner", "intermediate", "hard", "expert"] as const)[qIndex % 4]
        : difficulty;

    if (wantSQL && (!wantPython || qIndex % 2 === 0)) {
      const minOrd = 2 + (seed % 4);
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "SQL — Aggregation & HAVING vs WHERE",
            difficulty: diff,
            stem: `Which SQL clause correctly filters grouped results so only customers with at least ${minOrd} completed orders are returned?`,
            codeSnippet: `SELECT customer_id, COUNT(*) AS order_count\nFROM orders\nWHERE status = 'COMPLETED'\nGROUP BY customer_id\n/* Which clause goes here? */;`,
            codeLanguage: "sql",
            correct: `HAVING COUNT(*) >= ${minOrd}`,
            distractors: [
              `WHERE COUNT(*) >= ${minOrd}`,
              `GROUP BY COUNT(*) >= ${minOrd}`,
              `ORDER BY COUNT(*) >= ${minOrd}`,
            ],
            hint: "WHERE filters individual rows before grouping; HAVING filters aggregated groups after GROUP BY.",
            explanation: `Aggregate functions such as COUNT(*) cannot appear inside a row-level WHERE clause. \`HAVING COUNT(*) >= ${minOrd}\` filters groups produced by \`GROUP BY customer_id\`.`,
          },
          qIndex,
          qType,
          seed
        )
      );
      continue;
    }

    if (wantJS && (! /python/.test(lower) || qIndex % 2 === 1)) {
      const v = qIndex % 3;
      if (v === 0) {
        const mult = 2 + (seed % 4);
        const arr = [1, 2, 3, 4];
        const res = arr.filter((x) => x % 2 === 0).reduce((acc, x) => acc + x * mult, 0);
        out.push(
          makeQuestionFromSpec(
            {
              subtopic: "JavaScript — Array Higher-Order Methods",
              difficulty: diff,
              stem: "What exact value is logged to the console when the following JavaScript code runs?",
              codeSnippet: `const nums = [1, 2, 3, 4];\nconst result = nums\n  .filter(n => n % 2 === 0)\n  .reduce((acc, n) => acc + n * ${mult}, 0);\nconsole.log(result);`,
              codeLanguage: "javascript",
              correct: String(res),
              distractors: [
                String(10 * mult),
                `[${2 * mult}, ${4 * mult}]`,
                String(res + mult),
              ],
              hint: "First filter keeps even numbers [2, 4], then reduce sums n * " + mult + " starting from 0.",
              explanation: `\`.filter(n => n % 2 === 0)\` produces \`[2, 4]\`. Then \`.reduce\` computes \`0 + 2*${mult} + 4*${mult} = ${res}\`.`,
            },
            qIndex,
            qType,
            seed
          )
        );
      } else if (v === 1) {
        const base = 5 + (seed % 6);
        out.push(
          makeQuestionFromSpec(
            {
              subtopic: "JavaScript — Closures & Lexical Scope",
              difficulty: diff,
              stem: "What is printed by the JavaScript snippet below?",
              codeSnippet: `function makeAdder(x) {\n  return (y) => x + y;\n}\nconst add = makeAdder(${base});\nconsole.log(add(3), add(7));`,
              codeLanguage: "javascript",
              correct: `${base + 3} ${base + 7}`,
              distractors: [
                `${base + 3} ${base + 10}`,
                `undefined undefined`,
                `3 7`,
              ],
              hint: "Each call `add(y)` reads the closed-over immutable parameter `x = " + base + "` without mutating `x`.",
              explanation: "`makeAdder(" + base + ")` returns a closure where `x` remains `" + base + "`. Thus `add(3)` returns `" + (base + 3) + "` and `add(7)` returns `" + (base + 7) + "`.",
            },
            qIndex,
            qType,
            seed
          )
        );
      } else {
        out.push(
          makeQuestionFromSpec(
            {
              subtopic: "JavaScript — Async Event Loop Order",
              difficulty: "intermediate",
              stem: "In what exact order are the labels printed to the console?",
              codeSnippet: `console.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));\nconsole.log("D");`,
              codeLanguage: "javascript",
              correct: "A, D, C, B",
              distractors: ["A, B, C, D", "A, C, D, B", "A, D, B, C"],
              hint: "Synchronous call stack runs first, then all Promise microtasks, then macrotasks (setTimeout).",
              explanation: "`A` and `D` run synchronously on the call stack. Next, the microtask queue drains `C` (`Promise.then`), and finally the macrotask queue runs `B` (`setTimeout`).",
            },
            qIndex,
            qType,
            seed
          )
        );
      }
      continue;
    }

    // Parameterized Python Output & DSA Problems
    const pyVar = qIndex % 4;
    if (pyVar === 0) {
      const step = 2 + (seed % 2); // 2 or 3
      const nums = [10, 20, 30, 40, 50, 60];
      const sliced = nums.filter((_, idx) => idx % step === 1); // nums[1::step]
      const formatted = `[${sliced.join(", ")}]`;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Python — List Slicing Semantics",
            difficulty: diff,
            stem: "What is the exact output of the following Python 3 snippet?",
            codeSnippet: `data = [10, 20, 30, 40, 50, 60]\nprint(data[1::${step}])`,
            codeLanguage: "python",
            correct: formatted,
            distractors: [
              `[${nums.filter((_, idx) => idx % step === 0).join(", ")}]`,
              `[20, 30]`,
              `[60, 40, 20]`,
            ],
            hint: `Slice syntax data[start:stop:step] starts at index 1 (value 20) and advances by index +${step}.`,
            explanation: `Starting at index 1 (\`20\`) and stepping by \`${step}\` selects indices ${nums
              .map((_, idx) => idx)
              .filter((idx) => idx % step === 1)
              .join(", ")}, printing \`${formatted}\`.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (pyVar === 1) {
      const n = 4 + (seed % 3); // 4, 5, 6
      // List comprehension: [x*x for x in range(n) if x % 2 == 1]
      const res: number[] = [];
      for (let x = 0; x < n; x++) {
        if (x % 2 === 1) res.push(x * x);
      }
      const ans = `[${res.join(", ")}]`;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Python — List Comprehensions",
            difficulty: "beginner",
            stem: "What does the following Python code print?",
            codeSnippet: `squares = [x * x for x in range(${n}) if x % 2 == 1]\nprint(squares)`,
            codeLanguage: "python",
            correct: ans,
            distractors: [
              `[0, 4${n > 4 ? ", 16" : ""}]`,
              `[1, 4, 9${n > 4 ? ", 16" : ""}]`,
              `[${res.join(", ")}, ${n * n}]`,
            ],
            hint: `range(${n}) produces 0..${n - 1} (excluding ${n}), keeping only odd x.`,
            explanation: `\`range(${n})\` yields integers \`0\` through \`${n - 1}\`. Filtering \`x % 2 == 1\` keeps odd numbers and squares them: \`${ans}\`.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (pyVar === 2) {
      const k = 3 + (seed % 5);
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Python — Mutable Default Arguments",
            difficulty: "intermediate",
            stem: "What is printed when this Python function is called twice without passing the second argument?",
            codeSnippet: `def push(val, bucket=[]):\n    bucket.append(val)\n    return len(bucket)\n\nprint(push(${k}), push(${k + 1}))`,
            codeLanguage: "python",
            correct: "1 2",
            distractors: ["1 1", "0 1", "TypeError"],
            hint: "Python evaluates default parameter expressions once when `def` executes, not on each call.",
            explanation: "Because `bucket=[]` is created once at function definition time, both calls mutate the exact same list (`[" + k + "]` -> length 1, then `[" + k + ", " + (k + 1) + "]` -> length 2), printing `1 2`.",
          },
          qIndex,
          qType,
          seed
        )
      );
    } else {
      // Binary Search / Merge Sort Recurrence Complexity
      const arrLen = 2 ** (8 + (seed % 5)); // 256, 512, 1024, 2048, 4096
      const maxComp = Math.log2(arrLen) + 1;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Algorithms — Binary Search Comparisons",
            difficulty: diff,
            stem: `In the worst case (when the target is absent), at most how many element comparisons does standard iterative binary search perform on a sorted array of ${arrLen} elements?`,
            correct: String(maxComp),
            distractors: [
              String(arrLen / 2),
              String(Math.log2(arrLen) - 1),
              String(maxComp * 2),
            ],
            hint: `Compute ⌊log₂(${arrLen})⌋ + 1 since ${arrLen} = 2^${Math.log2(arrLen)}.`,
            explanation: `Since ${arrLen} = 2^${Math.log2(arrLen)}, halving the search interval takes at most ⌊log₂(${arrLen})⌋ + 1 = ${Math.log2(arrLen)} + 1 = ${maxComp} comparisons in the worst case.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    }
  }

  return out;
}

// ============================================================================
// 4. BIOLOGY / NEET GENETICS & PHYSIOLOGY ENGINE
// ============================================================================
export function isBiologyQuery(q: string): boolean {
  return /(biolog|genetic|dna|rna|cell|mitochondri|photosynthes|anatom|physiolog|mendel|evolution|ecology|enzyme|hormone|neet\s*bio|botany|zoology)/.test(
    q.toLowerCase()
  );
}

export function generateBiologyBatch(
  batchSize: number,
  startIndex: number,
  questionTypes: QuestionType[],
  difficulty: DifficultyLevel,
  sessionSeed = 7723
): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  const types: QuestionType[] = questionTypes.length ? questionTypes : ["mcq"];

  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const seed = sessionSeed + qIndex * 47;
    const qType = types[qIndex % types.length];
    const diff: QuestionDifficulty =
      difficulty === "adaptive"
        ? (["beginner", "intermediate", "hard", "expert"] as const)[qIndex % 4]
        : difficulty;
    const v = qIndex % 3;

    if (v === 0) {
      // Chargaff's Rule Numericals! %A = %T, %G = %C, A+T+G+C = 100%
      const adenine = 14 + (seed % 20); // 14%..33%
      const cytosine = 50 - adenine;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Molecular Genetics — Chargaff's Rule",
            difficulty: diff,
            stem: `In a double-stranded B-DNA sample, Adenine (A) constitutes ${adenine}% of the total nitrogenous bases. What percentage of the bases in this DNA molecule is Cytosine (C)?`,
            correct: `${cytosine}%`,
            acceptedText: [String(cytosine), `${cytosine}%`],
            distractors: [
              `${adenine}%`,
              `${100 - adenine}%`,
              `${2 * cytosine}%`,
            ],
            hint: "By Chargaff's base-pairing rules in dsDNA, %A = %T and %G = %C, so %A + %C = 50%.",
            explanation: `In double-stranded DNA, %A = %T = ${adenine}%, accounting for ${2 * adenine}% of total bases.\nRemaining %G + %C = 100% − ${2 * adenine}% = ${2 * cytosine}%.\nSince %G = %C, Cytosine = ${2 * cytosine}% / 2 = ${cytosine}%.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else if (v === 1) {
      // Hardy-Weinberg Equilibrium Numericals: q^2 -> 2pq heterozygous carrier frequency!
      const qVals = [0.1, 0.2, 0.3, 0.4];
      const q = qVals[seed % qVals.length];
      const qSqPct = Math.round(q * q * 100);
      const p = Number((1 - q).toFixed(1));
      const heteroPct = Math.round(2 * p * q * 100);
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Population Genetics — Hardy-Weinberg Principle",
            difficulty: "hard",
            stem: `In a large randomly mating population in Hardy-Weinberg equilibrium, ${qSqPct}% of individuals express an autosomal recessive trait (aa). What percentage of the population are heterozygous carriers (Aa)?`,
            correct: `${heteroPct}%`,
            acceptedText: [String(heteroPct), `${heteroPct}%`],
            distractors: [
              `${Math.round(p * p * 100)}%`,
              `${Math.round(q * 100)}%`,
              `${100 - qSqPct}%`,
            ],
            hint: "Take √(q²) to find recessive allele frequency q, compute p = 1 − q, and evaluate 2pq × 100%.",
            explanation: `Given homozygous recessive frequency q² = ${qSqPct}/100 = ${(q * q).toFixed(2)} ⇒ q = ${q}.\nDominant allele frequency p = 1 − ${q} = ${p}.\nHeterozygous carrier frequency 2pq = 2(${p})(${q}) = ${(2 * p * q).toFixed(2)} = ${heteroPct}%.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    } else {
      // Mitosis / Ploidy / ATP yield
      const divisions = 3 + (seed % 4); // 3, 4, 5, 6 mitotic generations -> 2^n cells!
      const totalCells = 2 ** divisions;
      out.push(
        makeQuestionFromSpec(
          {
            subtopic: "Cell Cycle & Mitotic Division",
            difficulty: "beginner",
            stem: `Starting from a single somatic cell, how many daughter cells are produced after ${divisions} successive rounds of normal mitotic division?`,
            correct: String(totalCells),
            distractors: [
              String(divisions * 2),
              String(2 ** (divisions - 1)),
              String(divisions * 4),
            ],
            hint: "Each mitotic generation doubles the cell count: N = 2^n.",
            explanation: `Each round of mitosis divides every cell into 2 genetically identical daughter cells. After ${divisions} generations: 2^${divisions} = ${totalCells} cells.`,
          },
          qIndex,
          qType,
          seed
        )
      );
    }
  }

  return out;
}
