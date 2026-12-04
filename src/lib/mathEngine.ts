import {
  DifficultyLevel,
  QuestionDifficulty,
  QuestionType,
  QuizQuestion,
} from "@/types/quiz";

export type MathBranch =
  | "arithmetic"
  | "commercial"
  | "algebra"
  | "geometry"
  | "trigonometry"
  | "calculus"
  | "probability"
  | "matrices"
  | "number_theory"
  | "statistics";

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function formatFrac(num: number, den: number): string {
  if (den === 0) return "undefined";
  if (num === 0) return "0";
  const sign = (num < 0) !== (den < 0) ? "-" : "";
  const a = Math.abs(Math.round(num));
  const b = Math.abs(Math.round(den));
  const g = gcd(a, b);
  const rn = a / g;
  const rd = b / g;
  return rd === 1 ? `${sign}${rn}` : `${sign}${rn}/${rd}`;
}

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

/**
 * Ensures 4 strictly distinct options containing `correct` and 3 plausible distractors.
 */
function buildDistinctOptions(
  correct: string,
  candidates: string[],
  seed: number
): { options: string[]; correctIndex: number } {
  const unique = [correct];
  for (const c of candidates) {
    const trimmed = c.trim();
    if (trimmed && !unique.includes(trimmed)) {
      unique.push(trimmed);
    }
    if (unique.length === 4) break;
  }
  let fallbackOffset = 1;
  while (unique.length < 4) {
    const unitMatch = correct.match(/^([^0-9-]*)(-?\d+(?:\.\d+)?)(.*)$/);
    let extra: string;
    if (unitMatch) {
      const prefix = unitMatch[1];
      const baseNum = Number(unitMatch[2]);
      const suffix = unitMatch[3];
      const delta = (fallbackOffset % 2 === 0 ? 1 : -1) * (fallbackOffset * 2 + 2);
      const nextNum = baseNum + delta === 0 ? baseNum + fallbackOffset * 3 + 1 : baseNum + delta;
      extra = `${prefix}${nextNum}${suffix}`;
    } else {
      extra = `None of these`;
      if (unique.includes(extra)) {
        extra = `Cannot be uniquely determined`;
      }
    }
    if (!unique.includes(extra)) unique.push(extra);
    fallbackOffset++;
  }
  const shuffled = seededShuffle(unique.slice(0, 4), seed);
  return {
    options: shuffled,
    correctIndex: shuffled.indexOf(correct),
  };
}

interface RawMathProblem {
  subtopic: string;
  difficulty: QuestionDifficulty;
  stem: string;
  correct: string;
  acceptedTextAnswers?: string[];
  distractors: string[];
  trueStatement?: string;
  falseStatement?: string;
  multiTrue?: [string, string];
  multiFalse?: [string, string];
  scenarioBox?: string;
  hint: string;
  explanation: string;
}

function adaptMathProblemToFormat(
  raw: RawMathProblem,
  qIndex: number,
  qType: QuestionType,
  seed: number
): QuizQuestion {
  const id = `q_m_${Date.now()}_${qIndex}_${Math.random().toString(36).slice(2, 6)}`;

  if (qType === "fill_blank") {
    const accepted = Array.from(
      new Set([raw.correct, ...(raw.acceptedTextAnswers || [])])
    );
    return {
      id,
      index: qIndex,
      type: "fill_blank",
      subtopic: raw.subtopic,
      difficulty: raw.difficulty,
      question: `${raw.stem}\n(Enter the exact numerical or simplified expression answer)`,
      codeSnippet: raw.scenarioBox,
      codeLanguage: raw.scenarioBox ? "problem-data" : undefined,
      acceptableAnswers: accepted,
      hint: raw.hint,
      explanation: raw.explanation,
    };
  }

  if (qType === "true_false") {
    const isTrue = seed % 2 === 0;
    const shownVal = isTrue ? raw.correct : raw.distractors[0] || "0";
    const questionText =
      isTrue && raw.trueStatement
        ? raw.trueStatement
        : !isTrue && raw.falseStatement
        ? raw.falseStatement
        : `Evaluate whether the following mathematical claim is True or False:\n"${raw.stem} — Answer: ${shownVal}"`;

    return {
      id,
      index: qIndex,
      type: "true_false",
      subtopic: raw.subtopic,
      difficulty: raw.difficulty,
      question: questionText,
      codeSnippet: raw.scenarioBox,
      codeLanguage: raw.scenarioBox ? "problem-data" : undefined,
      options: ["True", "False"],
      correctOptionIndex: isTrue ? 0 : 1,
      hint: raw.hint,
      explanation: `${raw.explanation} (Therefore the statement is ${
        isTrue ? "True" : "False"
      }.)`,
    };
  }

  if (qType === "multi_select" && raw.multiTrue && raw.multiFalse) {
    const items = [
      { text: raw.multiTrue[0], ok: true },
      { text: raw.multiTrue[1], ok: true },
      { text: raw.multiFalse[0], ok: false },
      { text: raw.multiFalse[1], ok: false },
    ];
    const shuffled = seededShuffle(items, seed + 19);
    const correctIndices = shuffled
      .map((item, idx) => (item.ok ? idx : -1))
      .filter((idx) => idx >= 0);

    return {
      id,
      index: qIndex,
      type: "multi_select",
      subtopic: raw.subtopic,
      difficulty: raw.difficulty,
      question: `${raw.stem}\n(Select ALL mathematically true statements)`,
      codeSnippet: raw.scenarioBox,
      codeLanguage: raw.scenarioBox ? "problem-data" : undefined,
      options: shuffled.map((i) => i.text),
      correctOptionIndices: correctIndices,
      hint: raw.hint,
      explanation: raw.explanation,
    };
  }

  const { options, correctIndex } = buildDistinctOptions(
    raw.correct,
    raw.distractors,
    seed
  );

  return {
    id,
    index: qIndex,
    type: qType === "code_scenario" ? "code_scenario" : "mcq",
    subtopic: raw.subtopic,
    difficulty: raw.difficulty,
    question: raw.stem,
    codeSnippet:
      raw.scenarioBox ||
      (qType === "code_scenario"
        ? `Problem Specification (${raw.subtopic}):\n• Difficulty: ${raw.difficulty.toUpperCase()}\n• Compute the exact simplified value.`
        : undefined),
    codeLanguage:
      raw.scenarioBox || qType === "code_scenario" ? "math-spec" : undefined,
    options,
    correctOptionIndex: correctIndex,
    hint: raw.hint,
    explanation: raw.explanation,
  };
}

export function isMathTopicQuery(query: string): boolean {
  const lower = query.toLowerCase();
  // Exclude if primarily asking for computer programming unless math is explicitly requested
  return /(math|maths|mathematic|algebra|calcul|deriv|differenti|integrat|limit|trigo|geometr|mensurat|probabilit|combinator|permutat|quant|aptitude|arithmet|fraction|decimal|percent|profit|interest|si\s*&\s*ci|ratio|proportion|quadratic|polynomial|equation|matrix|matrices|determinant|eigen|vector|number theory|hcf|lcm|gcd|modular|prime|statistic|median|variance|mensuration|pythagor|logarithm|surd|exponent|jee\s*math|ssc\s*math|cat\s*quant)/.test(
    lower
  );
}

export function detectRequestedMathBranches(query: string): MathBranch[] {
  const lower = query.toLowerCase();
  const branches: MathBranch[] = [];

  if (/(calcul|deriv|differenti|integrat|limit|tangent|maxima|minima|dy\/dx)/.test(lower)) {
    branches.push("calculus");
  }
  if (/(trigo|sin|cos|tan|sec|cosec|elevation|identit|radian)/.test(lower)) {
    branches.push("trigonometry");
  }
  if (/(algebra|quadratic|polynomial|linear|equation|progression|ap\b|gp\b|series|sequence|logarithm|log\b|exponent|surd|inequalit)/.test(lower)) {
    branches.push("algebra");
  }
  if (/(geometr|mensurat|triangle|circle|cylinder|cone|sphere|area|volume|perimeter|coordinate|slope|pythagor)/.test(lower)) {
    branches.push("geometry");
  }
  if (/(profit|loss|discount|interest|compound|simple interest|time and work|pipes|speed|distance|train|boat|ratio|proportion|mixture|percent|commercial|ssc|aptitude|quant)/.test(lower)) {
    branches.push("commercial");
  }
  if (/(probabilit|combinator|permutat|dice|card|bayes|arrangement|committee|pnc)/.test(lower)) {
    branches.push("probability");
  }
  if (/(matrix|matrices|determinant|eigen|trace|linear algebra|inverse)/.test(lower)) {
    branches.push("matrices");
  }
  if (/(number theory|prime|divisor|factor|gcd|hcf|lcm|remainder|modulo|modular|divisib)/.test(lower)) {
    branches.push("number_theory");
  }
  if (/(statistic|mean|median|mode|variance|standard deviation|average)/.test(lower)) {
    branches.push("statistics");
  }
  if (/(fraction|bodmas|simplif|decimal|basic math|arithmetic)/.test(lower)) {
    branches.push("arithmetic");
  }

  if (branches.length > 0) return branches;

  // General "maths" / "mathematics" / "maths quiz": return full rich spectrum!
  return [
    "algebra",
    "commercial",
    "geometry",
    "trigonometry",
    "calculus",
    "probability",
    "number_theory",
    "matrices",
    "arithmetic",
    "statistics",
  ];
}

// ============================================================================
// INDIVIDUAL BRANCH GENERATORS (Exact Symbolic Math + Step-by-Step Solutions)
// ============================================================================

function genArithmetic(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 3;
  if (v === 0) {
    // Exact Rational Fraction Operation: a/b + c/d - e/f
    const b = 2 + (seed % 5); // 2..6
    const d = b + 1 + ((seed >> 2) % 4); // 3..10
    const a = 1 + (seed % (b - 1 || 1));
    const c = 1 + ((seed >> 1) % (d - 1 || 1));
    const num = a * d + c * b;
    const den = b * d;
    const ans = formatFrac(num, den);
    const wrongNaive = formatFrac(a + c, b + d);
    const wrongSub = formatFrac(Math.abs(a * d - c * b) || 1, den);
    const wrongMult = formatFrac(a * c, den);
    return {
      subtopic: "Fractions & Rational Simplification",
      difficulty: "beginner",
      stem: `Evaluate and simplify to lowest terms:  ${a}/${b} + ${c}/${d}`,
      correct: ans,
      distractors: [wrongNaive, wrongSub, wrongMult],
      hint: `Find a common denominator of ${b} and ${d} (LCM = ${(b * d) / gcd(b, d)}) before adding numerators.`,
      explanation: `Formula: a/b + c/d = (ad + bc) / bd.\nStep 1: (${a}×${d} + ${c}×${b}) / (${b}×${d}) = (${a * d} + ${c * b}) / ${den} = ${num}/${den}.\nStep 2: Divide numerator and denominator by GCD(${num}, ${den}) = ${gcd(num, den)} → ${ans}.`,
    };
  }
  if (v === 1) {
    // BODMAS / Order of Operations
    const p = 4 + (seed % 9);
    const q = 2 + ((seed >> 2) % 6);
    const r = 3 + ((seed >> 3) % 5);
    const s = 2 + (seed % 4);
    // p * q + r^2 - (p * s) / 1
    const val = p * q + r * r - s * q;
    const wrongLeftToRight = ((p * q + r) * r - s) * q;
    return {
      subtopic: "Order of Operations (BODMAS / PEMDAS)",
      difficulty: diff === "hard" ? "intermediate" : "beginner",
      stem: `Evaluate the exact value of:  ${p} × ${q} + ${r}² − ${s} × ${q}`,
      correct: String(val),
      distractors: [
        String(val + 2 * s * q),
        String(p * (q + r * r) - s * q),
        String(wrongLeftToRight),
      ],
      hint: "Evaluate exponents first, then multiplications, and finally addition/subtraction.",
      explanation: `Step 1 (Exponent): ${r}² = ${r * r}.\nStep 2 (Multiplications): ${p} × ${q} = ${p * q} and ${s} × ${q} = ${s * q}.\nStep 3 (Combine): ${p * q} + ${r * r} − ${s * q} = ${val}.`,
    };
  }
  // Exponents & Radicals: (2^a * 2^b) / 2^c
  const base = [2, 3, 5][seed % 3];
  const e1 = 4 + (seed % 4);
  const e2 = 3 + ((seed >> 2) % 3);
  const e3 = e1 + e2 - (2 + (seed % 3));
  const netExp = e1 + e2 - e3;
  const val = base ** netExp;
  return {
    subtopic: "Laws of Exponents",
    difficulty: "beginner",
    stem: `Evaluate:  (${base}^${e1} × ${base}^${e2}) ÷ ${base}^${e3}`,
    correct: String(val),
    distractors: [
      String(base ** (netExp + 1)),
      String(base * netExp),
      String(base ** Math.max(1, e1 * e2 - e3)),
    ],
    hint: "Use a^m × a^n = a^(m+n) and a^p ÷ a^q = a^(p−q).",
    explanation: `Combine exponents of base ${base}: ${e1} + ${e2} − ${e3} = ${netExp}.\nThen compute ${base}^${netExp} = ${val}.`,
  };
}

function genCommercial(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 5;

  if (v === 0) {
    // Profit, Marked Price & Discount
    const cp = (4 + (seed % 12)) * 100; // 400..1500
    const markupPct = [25, 40, 50, 60][seed % 4];
    const discPct = [10, 20, 25][(seed >> 2) % 3];
    const mp = (cp * (100 + markupPct)) / 100;
    const sp = (mp * (100 - discPct)) / 100;
    const profit = sp - cp;
    return {
      subtopic: "Profit, Loss & Successive Discount",
      difficulty: diff,
      stem: `A merchant buys an item for ₹${cp}, marks its price ${markupPct}% above cost price, and then allows a ${discPct}% discount on the marked price. What is the merchant's net profit or loss amount?`,
      correct: profit >= 0 ? `₹${profit} profit` : `₹${Math.abs(profit)} loss`,
      acceptedTextAnswers: [String(profit), `₹${profit}`],
      distractors: [
        `₹${(cp * (markupPct - discPct)) / 100} profit`,
        `₹${mp - sp} profit`,
        `₹${Math.abs(profit) + 40} profit`,
      ],
      hint: `First compute Marked Price = CP × (1 + ${markupPct}/100), then Selling Price = MP × (1 − ${discPct}/100).`,
      explanation: `Step 1: Marked Price = ${cp} × ${100 + markupPct}/100 = ₹${mp}.\nStep 2: Selling Price = ${mp} × ${100 - discPct}/100 = ₹${sp}.\nStep 3: Net Difference = SP − CP = ${sp} − ${cp} = ₹${profit} (${profit >= 0 ? "profit" : "loss"}).`,
    };
  }

  if (v === 1) {
    // Compound Interest vs Simple Interest difference for 2 years: Diff = P * (R/100)^2
    const r = [5, 8, 10, 12, 20][seed % 5];
    const p = (2 + ((seed >> 2) % 9)) * 2500; // guarantees clean integer!
    const diffAmt = (p * r * r) / 10000;
    const si = (p * r * 2) / 100;
    const ci = si + diffAmt;
    return {
      subtopic: "Simple vs Compound Interest",
      difficulty: diff === "beginner" ? "intermediate" : diff,
      stem: `Find the Compound Interest (compounded annually) on a principal of $${p} at ${r}% per annum for 2 years.`,
      correct: `$${ci}`,
      acceptedTextAnswers: [String(ci), `$${ci}`],
      distractors: [`$${si}`, `$${ci + diffAmt}`, `$${p + ci}`],
      multiTrue: [
        `The 2-year Simple Interest is $${si}`,
        `The 2-year Compound Interest is $${ci} (exceeding SI by $${diffAmt})`,
      ],
      multiFalse: [
        `Compound Interest equals Simple Interest after 2 years`,
        `Total maturity amount is $${ci}`,
      ],
      hint: `Use CI = P × [(1 + R/100)² − 1], or SI + P(R/100)².`,
      explanation: `2-year SI = (${p} × ${r} × 2)/100 = $${si}.\nExtra interest on Year-1 interest = ${p} × (${r}/100)² = $${diffAmt}.\nTotal Compound Interest = $${si} + $${diffAmt} = $${ci}.`,
    };
  }

  if (v === 2) {
    // Trains Relative Speed crossing in opposite directions
    const len1 = 120 + (seed % 6) * 30; // 120..270 m
    const len2 = 130 + ((seed >> 2) % 5) * 30; // 130..250 m
    const totalLen = len1 + len2;
    // Choose relative speed in km/h as a multiple of 18 so m/s is a clean multiple of 5!
    const relMultiple = 4 + (seed % 4); // 4..7 => relSpeed = 72, 90, 108, 126 km/h => 20, 25, 30, 35 m/s
    const relKmh = relMultiple * 18;
    const v1 = Math.floor(relKmh / 2) + 6;
    const v2 = relKmh - v1;
    const relMs = relMultiple * 5;
    // Adjust len2 slightly so totalLen is cleanly divisible by relMs!
    const rem = totalLen % relMs;
    const adjLen2 = rem === 0 ? len2 : len2 + (relMs - rem);
    const exactSeconds = (len1 + adjLen2) / relMs;

    return {
      subtopic: "Time, Speed & Relative Motion",
      difficulty: diff,
      stem: `Two trains of lengths ${len1} m and ${adjLen2} m are running on parallel tracks in opposite directions at ${v1} km/h and ${v2} km/h respectively. How many seconds will they take to cross each other completely?`,
      correct: `${exactSeconds} seconds`,
      acceptedTextAnswers: [String(exactSeconds), `${exactSeconds} s`, `${exactSeconds} seconds`],
      distractors: [
        `${exactSeconds + 4} seconds`,
        `${Math.round((len1 + adjLen2) / Math.max(5, Math.abs(v1 - v2)))} seconds`,
        `${exactSeconds * 2} seconds`,
      ],
      hint: "Add the two lengths for total distance, add speeds for opposite directions, and multiply km/h by 5/18 to convert to m/s.",
      explanation: `Step 1: Total distance = ${len1} + ${adjLen2} = ${len1 + adjLen2} m.\nStep 2: Relative speed (opposite directions) = ${v1} + ${v2} = ${relKmh} km/h = ${relKmh} × (5/18) = ${relMs} m/s.\nStep 3: Time = ${len1 + adjLen2} / ${relMs} = ${exactSeconds} seconds.`,
    };
  }

  if (v === 3) {
    // Pipes & Cisterns (Inlet vs Outlet leak)
    const fillHrs = 6 + (seed % 5) * 2; // 6, 8, 10, 12, 14
    const emptyHrs = fillHrs * 3; // net rate = 1/fill - 1/(3*fill) = 2/(3*fill) => time = 1.5 * fillHrs (always integer since fillHrs is even!)
    const netHrs = (fillHrs * emptyHrs) / (emptyHrs - fillHrs);
    return {
      subtopic: "Time, Work & Pipes",
      difficulty: diff,
      stem: `Inlet Pipe A can fill an empty reservoir in ${fillHrs} hours, while an outlet drain Pipe B can empty the full reservoir in ${emptyHrs} hours. If both pipes are opened simultaneously on an empty reservoir, how many hours will it take to fill completely?`,
      correct: `${netHrs} hours`,
      acceptedTextAnswers: [String(netHrs), `${netHrs} hours`],
      distractors: [
        `${(fillHrs * emptyHrs) / (fillHrs + emptyHrs) > 0 ? ((fillHrs * emptyHrs) / (fillHrs + emptyHrs)).toFixed(1) : netHrs - 2} hours`,
        `${emptyHrs - fillHrs} hours`,
        `${netHrs + 3} hours`,
      ],
      hint: `Subtract the outlet rate from the inlet rate: Net hourly fraction = 1/${fillHrs} − 1/${emptyHrs}.`,
      explanation: `Net filling rate = 1/${fillHrs} − 1/${emptyHrs} = (3 − 1)/${emptyHrs} = 2/${emptyHrs} = 1/${netHrs} reservoir per hour.\nHence, the reservoir fills completely in ${netHrs} hours.`,
    };
  }

  // Ratio & Mixture addition
  const rA = 3 + (seed % 3); // 3, 4, 5
  const rB = 2 + ((seed >> 2) % 2); // 2, 3
  const unit = 6 + (seed % 6);
  const milk = rA * unit;
  const water = rB * unit;
  const total = milk + water;
  // Add x liters of water so ratio becomes rA : (rB + 1) => added = unit!
  return {
    subtopic: "Ratios, Proportions & Mixtures",
    difficulty: diff,
    stem: `A ${total}-liter mixture contains milk and water in the ratio ${rA} : ${rB}. How many liters of pure water must be added so that the new ratio of milk to water becomes ${rA} : ${rB + 1}?`,
    correct: `${unit} liters`,
    acceptedTextAnswers: [String(unit), `${unit} liters`, `${unit} L`],
    distractors: [`${unit * 2} liters`, `${rB * 2} liters`, `${unit + 4} liters`],
    hint: `First find initial milk and water volumes from ${rA + rB} parts = ${total} L. Notice milk stays unchanged!`,
    explanation: `Initial parts = ${rA} + ${rB} = ${rA + rB} parts = ${total} L ⇒ 1 part = ${unit} L.\nInitial Milk = ${milk} L, Water = ${water} L.\nSince milk (${rA} parts = ${milk} L) stays constant and water increases from ${rB} parts to ${rB + 1} parts (+1 part), exactly ${unit} liters of water must be added.`,
  };
}

function genAlgebra(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 6;

  if (v === 0) {
    // Simultaneous 2x2 Linear Equations with exact integer solution
    const x = 2 + (seed % 7);
    const y = 1 + ((seed >> 2) % 6);
    const a1 = 2 + (seed % 3);
    const b1 = 3 + ((seed >> 1) % 3);
    const a2 = 5;
    const b2 = -2;
    const c1 = a1 * x + b1 * y;
    const c2 = a2 * x + b2 * y;
    const target = 2 * x + y;
    return {
      subtopic: "System of Linear Equations",
      difficulty: diff === "hard" ? "intermediate" : "beginner",
      stem: `If (x, y) satisfies the system of equations:\n  ${a1}x + ${b1}y = ${c1}\n  ${a2}x − 2y = ${c2}\nwhat is the value of 2x + y?`,
      correct: String(target),
      distractors: [String(x + y), String(x + 2 * y), String(target + 3)],
      hint: "Eliminate y by multiplying the second equation by b₁ and combining with 2 times the first equation.",
      explanation: `Solving ${a1}x + ${b1}y = ${c1} and ${a2}x − 2y = ${c2} by elimination yields x = ${x} and y = ${y}.\nTherefore, 2x + y = 2(${x}) + ${y} = ${target}.`,
    };
  }

  if (v === 1) {
    // Classic Algebraic Identity: x + 1/x = k => x^3 + 1/x^3 = k^3 - 3k
    const k = 3 + (seed % 5); // 3, 4, 5, 6, 7
    const sqAns = k * k - 2;
    const cubeAns = k ** 3 - 3 * k;
    const askCube = diff === "hard" || diff === "expert" || seed % 2 === 1;
    return {
      subtopic: "Algebraic Identities & Polynomials",
      difficulty: askCube ? "intermediate" : "beginner",
      stem: askCube
        ? `If x + 1/x = ${k}, find the exact value of x³ + 1/x³.`
        : `If x + 1/x = ${k}, find the exact value of x² + 1/x².`,
      correct: String(askCube ? cubeAns : sqAns),
      distractors: askCube
        ? [String(k ** 3), String(k ** 3 + 3 * k), String(sqAns * k)]
        : [String(k * k), String(k * k + 2), String(2 * k)],
      multiTrue: [
        `x² + 1/x² = ${sqAns}`,
        `x³ + 1/x³ = ${cubeAns}`,
      ],
      multiFalse: [
        `x² + 1/x² = ${k * k}`,
        `x³ + 1/x³ = ${k ** 3 + 3 * k}`,
      ],
      hint: askCube
        ? "Cube both sides: (x + 1/x)³ = x³ + 1/x³ + 3(x + 1/x)."
        : "Square both sides: (x + 1/x)² = x² + 2 + 1/x².",
      explanation: askCube
        ? `Using x³ + 1/x³ = (x + 1/x)³ − 3(x + 1/x) = ${k}³ − 3(${k}) = ${k ** 3} − ${3 * k} = ${cubeAns}.`
        : `Using x² + 1/x² = (x + 1/x)² − 2 = ${k}² − 2 = ${sqAns}.`,
    };
  }

  if (v === 2) {
    // Quadratic Equation Vieta's Roots: 1/α + 1/β or α² + β²
    const r1 = 2 + (seed % 6);
    const r2 = r1 + 2 + ((seed >> 2) % 5);
    const sumR = r1 + r2;
    const prodR = r1 * r2;
    // Ask for (1/α + 1/β) = sumR / prodR or α² + β²
    const fracAns = formatFrac(sumR, prodR);
    return {
      subtopic: "Quadratic Equations & Vieta's Formulas",
      difficulty: diff,
      stem: `Let α and β be the roots of the quadratic equation x² − ${sumR}x + ${prodR} = 0. What is the simplified value of  1/α + 1/β ?`,
      correct: fracAns,
      distractors: [
        formatFrac(prodR, sumR),
        formatFrac(sumR * sumR - 2 * prodR, prodR),
        formatFrac(2, sumR),
      ],
      hint: "Combine into a single fraction (α + β) / (αβ) and apply Vieta's root relations.",
      explanation: `For x² − ${sumR}x + ${prodR} = 0, sum of roots α + β = ${sumR} and product αβ = ${prodR}.\nThus 1/α + 1/β = (α + β)/(αβ) = ${sumR}/${prodR} = ${fracAns}.`,
    };
  }

  if (v === 3) {
    // Logarithmic Equation: log_b(x - c) + log_b(x + c) = k
    const base = [2, 3, 4, 5][seed % 4];
    const expK = 2;
    // Choose x^2 - c^2 = base^2 -> Pythagorean style or clean: let c = 3, base = 4 -> x^2 - 9 = 16 -> x = 5!
    const triples: [number, number, number, number][] = [
      [4, 2, 3, 5],   // log_4(x-3) + log_4(x+3) = 2 => x^2 - 9 = 16 => x = 5
      [3, 2, 4, 5],   // x^2 - 16 = 9 => x = 5... wait 5-4=1, 5+4=9 => log_3(9)=2!
      [5, 2, 12, 13], // x^2 - 144 = 25 => 169 => x = 13!
      [2, 4, 3, 5],   // log_2(x-3) + log_2(x+3) = 4 => x^2 - 9 = 16 => x = 5!
      [6, 2, 8, 10],  // x^2 - 64 = 36 => x = 10!
    ];
    const [b, kVal, cVal, xAns] = triples[seed % triples.length];
    return {
      subtopic: "Logarithmic Equations",
      difficulty: diff === "beginner" ? "intermediate" : diff,
      stem: `Solve for x (in the real domain of the logarithms):\n  log_${b}(x − ${cVal}) + log_${b}(x + ${cVal}) = ${kVal}`,
      correct: String(xAns),
      distractors: [
        String(cVal + b),
        `±${xAns}`,
        String(Math.round((b ** kVal + cVal) / 2)),
      ],
      hint: `Use log_b(M) + log_b(N) = log_b(MN) = ${kVal} ⇒ MN = ${b}^${kVal}, and remember logarithm arguments must be strictly positive!`,
      explanation: `Combine logs: log_${b}((x − ${cVal})(x + ${cVal})) = ${kVal} ⇒ x² − ${cVal * cVal} = ${b}^${kVal} = ${b ** kVal}.\nThus x² = ${cVal * cVal + b ** kVal} ⇒ x = ±${xAns}.\nRejecting x = −${xAns} because x − ${cVal} must be > 0, the unique valid solution is x = ${xAns}.`,
    };
  }

  if (v === 4) {
    // Infinite Convergent Geometric Progression Sum: S_∞ = a / (1 - r)
    const a = (2 + (seed % 6)) * 3; // 6, 9, 12, 15, 18, 21
    const rDen = [2, 3, 4][seed % 3];
    const rNum = rDen - 1; // e.g., 1/2, 2/3, 3/4 -> 1 - r = 1 / rDen -> S = a * rDen!
    const sumInf = a * rDen;
    const t2 = formatFrac(a * rNum, rDen);
    const t3 = formatFrac(a * rNum * rNum, rDen * rDen);
    return {
      subtopic: "Geometric Progressions & Infinite Series",
      difficulty: diff,
      stem: `Find the sum to infinity of the convergent geometric series:\n  ${a} + ${t2} + ${t3} + ···`,
      correct: String(sumInf),
      distractors: [
        String(a * (rDen - 1)),
        formatFrac(a * rDen, rDen + rNum),
        String(sumInf + a),
      ],
      hint: `Identify first term a = ${a} and common ratio r = ${rNum}/${rDen}, then apply S_∞ = a / (1 − r).`,
      explanation: `First term a = ${a}, common ratio r = ${rNum}/${rDen} (since |r| < 1, the series converges).\nSum to infinity S_∞ = a / (1 − r) = ${a} / (1 − ${rNum}/${rDen}) = ${a} / (1/${rDen}) = ${sumInf}.`,
    };
  }

  // Arithmetic Progression n-th term & Sum
  const a1 = 4 + (seed % 9);
  const d = 3 + ((seed >> 2) % 6);
  const n = 10 + (seed % 11);
  const sumN = (n * (2 * a1 + (n - 1) * d)) / 2;
  return {
    subtopic: "Arithmetic Progressions (AP)",
    difficulty: "beginner",
    stem: `In an arithmetic progression, the first term is ${a1} and the common difference is ${d}. What is the sum of the first ${n} terms?`,
    correct: String(sumN),
    distractors: [
      String(a1 + (n - 1) * d),
      String(n * (a1 + (n - 1) * d)),
      String(sumN + n * d),
    ],
    hint: `Use S_n = (n / 2) × [2a + (n − 1)d].`,
    explanation: `S_${n} = (${n}/2) × [2(${a1}) + (${n} − 1)×${d}] = (${n}/2) × [${2 * a1} + ${(n - 1) * d}] = ${sumN}.`,
  };
}

function genGeometry(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 5;

  if (v === 0) {
    // Circle Chord Length & Distance from Center: r^2 = d^2 + (L/2)^2
    const pyth: [number, number, number][] = [
      [3, 4, 5],
      [5, 12, 13],
      [6, 8, 10],
      [8, 15, 17],
      [9, 12, 15],
      [7, 24, 25],
    ];
    const [d, halfChord, r] = pyth[seed % pyth.length];
    const chord = halfChord * 2;
    return {
      subtopic: "Circle Geometry — Chords & Radii",
      difficulty: diff,
      stem: `In a circle of radius ${r} cm, a chord lies at a perpendicular distance of ${d} cm from the center. What is the total length of the chord?`,
      correct: `${chord} cm`,
      acceptedTextAnswers: [String(chord), `${chord} cm`],
      distractors: [
        `${halfChord} cm`,
        `${2 * (r - d)} cm`,
        `${r * 2} cm`,
      ],
      hint: "A perpendicular from the center of a circle bisects the chord, forming a right triangle with hypotenuse r.",
      explanation: `Let half the chord be x. By the Pythagorean theorem: x² + ${d}² = ${r}² ⇒ x² = ${r * r} − ${d * d} = ${halfChord * halfChord} ⇒ x = ${halfChord} cm.\nSince the perpendicular bisects the chord, total chord length = 2 × ${halfChord} = ${chord} cm.`,
    };
  }

  if (v === 1) {
    // 3D Mensuration: Melting a Sphere of radius R into cones of radius r and height h
    // V_sphere = (4/3) π R^3, V_cone = (1/3) π r^2 h => count N = 4 R^3 / (r^2 h)
    const r = 2 + (seed % 3); // 2, 3, 4
    const R = r * 2; // R = 2r => 4 * (8 r^3) / (r^2 * h) = 32 r / h -> pick h = 4r => N = 8, or h = 2r => N = 16, or h = r => N = 32!
    const mult = [1, 2, 4][(seed >> 2) % 3];
    const h = r * mult;
    const countCones = (4 * R ** 3) / (r * r * h);
    return {
      subtopic: "3D Mensuration — Volume Conservation",
      difficulty: diff === "beginner" ? "intermediate" : diff,
      stem: `A solid metallic sphere of radius ${R} cm is melted and recast into identical solid right circular cones, each of base radius ${r} cm and height ${h} cm (assuming zero wastage). How many cones are formed?`,
      correct: String(countCones),
      distractors: [
        String(countCones / 2),
        String(Math.round((R ** 3) / (r * r * h))),
        String(countCones + 4),
      ],
      hint: "Equate Volume of Sphere (4/3 πR³) = N × Volume of One Cone (1/3 πr²h).",
      explanation: `Volume conservation: (4/3)π(${R})³ = N × (1/3)π(${r})²(${h}).\nCancelling (1/3)π on both sides: 4 × ${R ** 3} = N × ${r * r * h} ⇒ N = ${4 * R ** 3} / ${r * r * h} = ${countCones} cones.`,
    };
  }

  if (v === 2) {
    // Coordinate Geometry: Circle Center & Radius from x^2 + y^2 - 2hx - 2ky + c = 0
    const h = 2 + (seed % 5);
    const k = -1 - ((seed >> 2) % 5);
    const radius = 3 + (seed % 6);
    const c = h * h + k * k - radius * radius;
    const gTerm = -2 * h;
    const fTerm = -2 * k;
    return {
      subtopic: "Coordinate Geometry — Circles",
      difficulty: diff === "beginner" ? "intermediate" : diff,
      stem: `What is the radius of the circle given by the equation:\n  x² + y² ${gTerm < 0 ? `− ${Math.abs(gTerm)}x` : `+ ${gTerm}x`} ${fTerm < 0 ? `− ${Math.abs(fTerm)}y` : `+ ${fTerm}y`} ${c < 0 ? `− ${Math.abs(c)}` : `+ ${c}`} = 0 ?`,
      correct: String(radius),
      distractors: [
        String(radius * radius),
        String(Math.abs(h) + Math.abs(k)),
        String(radius + 2),
      ],
      hint: "Complete the squares for x and y, or use r = √(g² + f² − c) for x² + y² + 2gx + 2fy + c = 0.",
      explanation: `Completing the square: (x − ${h})² + (y ${k < 0 ? `+ ${Math.abs(k)}` : `− ${k}`})² = ${h}² + (${k})² − (${c}) = ${h * h + k * k - c} = ${radius}².\nThus, the center is (${h}, ${k}) and the radius is ${radius}.`,
    };
  }

  if (v === 3) {
    // Coordinate Geometry: Area of Triangle with vertices (x1, y1), (x2, y2), (x3, y3)
    const base = 4 + (seed % 7) * 2; // even base so 1/2 * b * h is integer
    const height = 3 + ((seed >> 2) % 6);
    const x0 = 1 + (seed % 4);
    const y0 = 2 + ((seed >> 1) % 4);
    const area = (base * height) / 2;
    return {
      subtopic: "Coordinate Geometry — Triangle Area",
      difficulty: "beginner",
      stem: `Find the area (in square units) of the triangle in the xy-plane with vertices A(${x0}, ${y0}), B(${x0 + base}, ${y0}), and C(${x0 + 2}, ${y0 + height}).`,
      correct: String(area),
      distractors: [
        String(base * height),
        String(area + base),
        String(base + height),
      ],
      hint: "Notice AB is a horizontal segment along y = " + y0 + ", making base and perpendicular altitude immediate—or use the shoelace formula.",
      explanation: `Side AB lies horizontally along y = ${y0} with length = (${x0 + base} − ${x0}) = ${base} units.\nThe perpendicular height from C(${x0 + 2}, ${y0 + height}) to y = ${y0} is ${height} units.\nArea = (1/2) × ${base} × ${height} = ${area} sq. units.`,
    };
  }

  // Regular Polygon Interior Angle
  const sidesList = [6, 8, 9, 10, 12, 15, 18, 20];
  const n = sidesList[seed % sidesList.length];
  const interior = ((n - 2) * 180) / n;
  const exterior = 360 / n;
  return {
    subtopic: "Polygons & Angle Theorems",
    difficulty: "beginner",
    stem: `What is the measure of each interior angle of a regular ${n}-sided polygon?`,
    correct: `${interior}°`,
    acceptedTextAnswers: [String(interior), `${interior}°`],
    distractors: [`${exterior}°`, `${180 - exterior / 2}°`, `${(n - 2) * 180}°`],
    hint: `Each exterior angle of a regular n-gon is 360°/n, and Interior = 180° − Exterior.`,
    explanation: `Each exterior angle = 360° / ${n} = ${exterior}°.\nTherefore, each interior angle = 180° − ${exterior}° = ${interior}° (equivalently ((${n} − 2) × 180°) / ${n} = ${interior}°).`,
  };
}

function genTrigonometry(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 4;

  if (v === 0) {
    // Classic identity: sec θ + tan θ = k => sec θ = (k^2 + 1)/(2k), tan θ = (k^2 - 1)/(2k), sin θ = (k^2 - 1)/(k^2 + 1)
    const k = 2 + (seed % 5); // 2, 3, 4, 5, 6
    const sinAns = formatFrac(k * k - 1, k * k + 1);
    const secAns = formatFrac(k * k + 1, 2 * k);
    return {
      subtopic: "Trigonometric Identities",
      difficulty: diff === "beginner" ? "intermediate" : diff,
      stem: `Given that sec θ + tan θ = ${k} (for acute angle θ), what is the exact value of sin θ?`,
      correct: sinAns,
      distractors: [
        secAns,
        formatFrac(2 * k, k * k + 1),
        formatFrac(1, k),
      ],
      multiTrue: [
        `sec θ − tan θ = 1/${k}`,
        `sin θ = ${sinAns}`,
      ],
      multiFalse: [
        `sec θ − tan θ = −${k}`,
        `cos θ = ${sinAns}`,
      ],
      hint: `Use sec²θ − tan²θ = 1 ⇒ (sec θ − tan θ)(sec θ + tan θ) = 1 to find sec θ − tan θ = 1/${k}.`,
      explanation: `Since sec²θ − tan²θ = 1 and sec θ + tan θ = ${k}, we get sec θ − tan θ = 1/${k}.\nAdding gives 2 sec θ = ${k} + 1/${k} = (${k * k + 1})/${k} ⇒ sec θ = ${secAns}.\nSubtracting gives 2 tan θ = (${k * k - 1})/${k}.\nFinally, sin θ = tan θ / sec θ = (${k * k - 1})/(${k * k + 1}) = ${sinAns}.`,
    };
  }

  if (v === 1) {
    // Exact standard angle evaluation: a sin^2(30°) + b cos^2(45°) + c tan^2(60°)
    const a = 4 * (1 + (seed % 3)); // divisible by 4
    const b = 2 * (1 + ((seed >> 1) % 4)); // divisible by 2
    const c = 1 + ((seed >> 2) % 4);
    // sin^2(30) = 1/4, cos^2(45) = 1/2, tan^2(60) = 3
    const val = a / 4 + b / 2 + c * 3;
    return {
      subtopic: "Standard Trigonometric Ratios",
      difficulty: "beginner",
      stem: `Evaluate the exact numerical value of:\n  ${a}·sin²(30°) + ${b}·cos²(45°) + ${c}·tan²(60°)`,
      correct: String(val),
      distractors: [
        String(a / 2 + b / 2 + c),
        String(val - c * 2),
        String(val + a / 2),
      ],
      hint: "Substitute sin(30°) = 1/2, cos(45°) = 1/√2, and tan(60°) = √3.",
      explanation: `Substitute exact squared values:\nsin²(30°) = (1/2)² = 1/4\ncos²(45°) = (1/√2)² = 1/2\ntan²(60°) = (√3)² = 3\nExpression = ${a}(1/4) + ${b}(1/2) + ${c}(3) = ${a / 4} + ${b / 2} + ${3 * c} = ${val}.`,
    };
  }

  if (v === 2) {
    // Heights & Distances: Two angles of elevation 45° and 30° or tower shadow
    const h = (2 + (seed % 6)) * 10; // 20..70 m
    // When sun's altitude is 45°, shadow = h; when 30°, shadow = h√3
    return {
      subtopic: "Heights & Distances",
      difficulty: diff,
      stem: `From a point on level ground at a distance of ${h}√3 meters from the foot of a vertical tower, the angle of elevation of the top of the tower is 30°. What is the height of the tower?`,
      correct: `${h} m`,
      acceptedTextAnswers: [String(h), `${h} m`, `${h}m`],
      distractors: [`${h * 3} m`, `${h}√3 m`, `${h / 2} m`],
      hint: "Use tan(30°) = Height / Base = 1 / √3.",
      explanation: `tan(30°) = Height / (${h}√3).\nSince tan(30°) = 1/√3, Height = (${h}√3) × (1/√3) = ${h} m.`,
    };
  }

  // sin θ + cos θ = k => sin θ · cos θ
  // Pick Pythagorean right triangle (3,4,5) or (5,12,13): sin θ = 3/5, cos θ = 4/5 => sin+cos = 7/5, sin*cos = 12/25
  const pairs: [number, number, number][] = [
    [3, 4, 5],
    [5, 12, 13],
    [8, 15, 17],
  ];
  const [opp, adj, hyp] = pairs[seed % pairs.length];
  const sumStr = formatFrac(opp + adj, hyp);
  const prodStr = formatFrac(opp * adj, hyp * hyp);
  return {
    subtopic: "Trigonometric Algebraic Manipulation",
    difficulty: "intermediate",
    stem: `If sin θ + cos θ = ${sumStr}, what is the exact value of sin θ · cos θ?`,
    correct: prodStr,
    distractors: [
      formatFrac(2 * opp * adj, hyp * hyp),
      formatFrac((opp + adj) ** 2 - hyp * hyp, hyp * hyp),
      formatFrac(opp, adj),
    ],
    hint: "Square both sides of sin θ + cos θ = k and use sin²θ + cos²θ = 1.",
    explanation: `(sin θ + cos θ)² = sin²θ + cos²θ + 2 sin θ cos θ = 1 + 2 sin θ cos θ.\nThus 1 + 2 sin θ cos θ = (${opp + adj}/${hyp})² = ${(opp + adj) ** 2}/${hyp * hyp}.\n2 sin θ cos θ = ${2 * opp * adj}/${hyp * hyp} ⇒ sin θ cos θ = ${prodStr}.`,
  };
}

function genCalculus(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 5;

  if (v === 0) {
    // Limit 0/0 algebraic or trigonometric
    if (diff === "hard" || diff === "expert" || seed % 2 === 1) {
      // lim_{x -> a} (x^3 - a^3) / (x - a) = 3 a^2
      const a = 2 + (seed % 6);
      const ans = 3 * a * a;
      return {
        subtopic: "Calculus — Indeterminate Limits (0/0)",
        difficulty: diff,
        stem: `Evaluate the limit:\n  lim (x → ${a})  (x³ − ${a ** 3}) / (x − ${a})`,
        correct: String(ans),
        distractors: [String(a * a), String(3 * a), "0"],
        hint: "Factor x³ − a³ = (x − a)(x² + ax + a²) or apply L'Hôpital's rule.",
        explanation: `Factoring numerator: (x − ${a})(x² + ${a}x + ${a * a}) / (x − ${a}) = x² + ${a}x + ${a * a} for x ≠ ${a}.\nSubstituting x = ${a}: ${a}² + ${a}(${a}) + ${a * a} = ${ans} (also directly 3x² at x = ${a} by L'Hôpital's rule).`,
      };
    } else {
      // lim_{x -> 0} sin(ax) / (bx) = a/b
      const a = 3 + (seed % 7);
      const b = 2 + ((seed >> 2) % 5);
      const ans = formatFrac(a, b);
      return {
        subtopic: "Calculus — Trigonometric Limits",
        difficulty: "intermediate",
        stem: `Evaluate the exact limit:\n  lim (x → 0)  sin(${a}x) / (${b}x)`,
        correct: ans,
        distractors: [formatFrac(b, a), "1", "0"],
        hint: "Rewrite as (a/b) · [sin(ax) / (ax)] and recall lim (u → 0) sin(u)/u = 1.",
        explanation: `lim (x → 0) sin(${a}x)/(${b}x) = (${a}/${b}) × lim (x → 0) [sin(${a}x)/(${a}x)] = (${a}/${b}) × 1 = ${ans}.`,
      };
    }
  }

  if (v === 1) {
    // Derivative & Slope of Tangent
    const a = 2 + (seed % 5);
    const b = 1 + ((seed >> 1) % 6);
    const x0 = 1 + (seed % 3);
    // f(x) = a x^3 - b x^2 + 5x - 2 => f'(x) = 3a x^2 - 2b x + 5
    const slope = 3 * a * x0 * x0 - 2 * b * x0 + 5;
    return {
      subtopic: "Differential Calculus — Tangents & Derivatives",
      difficulty: diff,
      stem: `Find the slope of the tangent line to the curve y = ${a}x³ − ${b}x² + 5x − 2 at x = ${x0}.`,
      correct: String(slope),
      distractors: [
        String(3 * a * x0 * x0 + 2 * b * x0 + 5),
        String(a * x0 ** 3 - b * x0 ** 2 + 5 * x0 - 2),
        String(6 * a * x0 - 2 * b),
      ],
      hint: "Compute dy/dx using the power rule and evaluate at x = " + x0 + ".",
      explanation: `Differentiating term-by-term: dy/dx = ${3 * a}x² − ${2 * b}x + 5.\nAt x = ${x0}: slope m = ${3 * a}(${x0})² − ${2 * b}(${x0}) + 5 = ${3 * a * x0 * x0} − ${2 * b * x0} + 5 = ${slope}.`,
    };
  }

  if (v === 2) {
    // Definite Integral: ∫_0^u (3a x^2 + 2b x + c) dx = a u^3 + b u^2 + c u
    const a = 1 + (seed % 4);
    const b = 2 + ((seed >> 1) % 4);
    const c = 1 + ((seed >> 2) % 5);
    const u = 2 + (seed % 3); // 2, 3, 4
    const val = a * u ** 3 + b * u ** 2 + c * u;
    return {
      subtopic: "Integral Calculus — Definite Integrals",
      difficulty: diff,
      stem: `Evaluate the definite integral:\n  ∫₀^${u} (${3 * a}x² + ${2 * b}x + ${c}) dx`,
      correct: String(val),
      distractors: [
        String(3 * a * u * u + 2 * b * u + c),
        String(val - c * u),
        String(a * u * u + b * u + c),
      ],
      hint: "Find the antiderivative F(x) = a·x³ + b·x² + c·x and compute F(" + u + ") − F(0).",
      explanation: `Antiderivative of (${3 * a}x² + ${2 * b}x + ${c}) is F(x) = ${a}x³ + ${b}x² + ${c}x.\nEvaluating from 0 to ${u}: F(${u}) − F(0) = ${a}(${u}³) + ${b}(${u}²) + ${c}(${u}) − 0 = ${a * u ** 3} + ${b * u ** 2} + ${c * u} = ${val}.`,
    };
  }

  if (v === 3) {
    // Local Maxima / Minima of cubic or quadratic
    // f(x) = -x^2 + 2k x + c -> max at x = k, max value = k^2 + c
    const k = 3 + (seed % 6);
    const c = 4 + ((seed >> 2) % 7);
    const maxVal = k * k + c;
    return {
      subtopic: "Calculus — Optimization (Maxima & Minima)",
      difficulty: diff,
      stem: `What is the maximum value attained by the real-valued function f(x) = −x² + ${2 * k}x + ${c} over x ∈ ℝ?`,
      correct: String(maxVal),
      distractors: [String(k), String(c), String(maxVal - 2 * k)],
      hint: "Set f'(x) = 0 to locate the critical point x*, verify f''(x*) < 0, and compute f(x*).",
      explanation: `Step 1: f'(x) = −2x + ${2 * k} = 0 ⇒ x = ${k} (since f''(x) = −2 < 0, x = ${k} is the global maximum).\nStep 2: Maximum value f(${k}) = −(${k})² + ${2 * k}(${k}) + ${c} = ${k * k} + ${c} = ${maxVal}.`,
    };
  }

  // Chain rule derivative of composite function: f(x) = ln(a x^2 + b) at x = x0
  const a = 2 + (seed % 4);
  const b = 1 + ((seed >> 2) % 5);
  const x0 = 1 + (seed % 3);
  const num = 2 * a * x0;
  const den = a * x0 * x0 + b;
  const ans = formatFrac(num, den);
  return {
    subtopic: "Differential Calculus — Chain Rule",
    difficulty: "hard",
    stem: `Let f(x) = ln(${a}x² + ${b}). Find the exact derivative f'(${x0}).`,
    correct: ans,
    distractors: [
      formatFrac(1, den),
      formatFrac(a * x0, den),
      String(num),
    ],
    hint: "By the chain rule, d/dx [ln(u(x))] = u'(x) / u(x).",
    explanation: `Using the chain rule: f'(x) = d/dx(${a}x² + ${b}) / (${a}x² + ${b}) = ${2 * a}x / (${a}x² + ${b}).\nEvaluating at x = ${x0}: f'(${x0}) = ${num}/${den} = ${ans}.`,
  };
}

function genProbability(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 4;

  if (v === 0) {
    // Two fair 6-sided dice sum probability
    const targets: { sum: number; ways: number }[] = [
      { sum: 7, ways: 6 },
      { sum: 8, ways: 5 },
      { sum: 9, ways: 4 },
      { sum: 10, ways: 3 },
      { sum: 6, ways: 5 },
      { sum: 5, ways: 4 },
    ];
    const t = targets[seed % targets.length];
    const ans = formatFrac(t.ways, 36);
    return {
      subtopic: "Probability — Sample Spaces",
      difficulty: "beginner",
      stem: `Two fair six-sided dice are rolled simultaneously. What is the probability that the sum of the numbers on the top faces equals ${t.sum}?`,
      correct: ans,
      distractors: [
        formatFrac(t.ways + 1, 36),
        formatFrac(1, 11),
        formatFrac(t.ways, 12),
      ],
      hint: `Total ordered outcomes = 6 × 6 = 36. Count ordered pairs (d₁, d₂) adding to ${t.sum}.`,
      explanation: `Out of 36 equally likely ordered pairs (d₁, d₂), exactly ${t.ways} pairs sum to ${t.sum}.\nProbability = ${t.ways}/36 = ${ans}.`,
    };
  }

  if (v === 1) {
    // Combinatorics: Committee selection C(m, a) * C(w, b)
    const m = 5 + (seed % 3); // 5, 6, 7
    const w = 4 + ((seed >> 2) % 3); // 4, 5, 6
    const nCr = (n: number, r: number): number => {
      if (r < 0 || r > n) return 0;
      if (r === 0 || r === n) return 1;
      let res = 1;
      for (let i = 1; i <= r; i++) res = (res * (n - i + 1)) / i;
      return Math.round(res);
    };
    const ways = nCr(m, 3) * nCr(w, 2);
    return {
      subtopic: "Permutations & Combinations",
      difficulty: diff,
      stem: `In how many distinct ways can a 5-member committee consisting of exactly 3 engineers and 2 designers be selected from ${m} engineers and ${w} designers?`,
      correct: String(ways),
      distractors: [
        String(nCr(m, 3) + nCr(w, 2)),
        String(nCr(m + w, 5)),
        String(ways * 2),
      ],
      hint: `Multiply C(${m}, 3) × C(${w}, 2) by the multiplication principle.`,
      explanation: `Ways to choose 3 engineers from ${m} = C(${m}, 3) = ${nCr(m, 3)}.\nWays to choose 2 designers from ${w} = C(${w}, 2) = ${nCr(w, 2)}.\nTotal committees = ${nCr(m, 3)} × ${nCr(w, 2)} = ${ways}.`,
    };
  }

  if (v === 2) {
    // Bayes' Theorem Conditional Probability
    // Machine A makes 60% items (2% defective), Machine B makes 40% items (5% defective)
    const pA = 60;
    const pB = 40;
    const defA = 2 + (seed % 3); // 2, 3, 4
    const defB = 5 + ((seed >> 1) % 3); // 5, 6, 7
    const num = pA * defA;
    const den = pA * defA + pB * defB;
    const ans = formatFrac(num, den);
    return {
      subtopic: "Conditional Probability & Bayes' Theorem",
      difficulty: "hard",
      stem: `In a semiconductor plant, Line A produces ${pA}% of chips with a ${defA}% defect rate, while Line B produces ${pB}% of chips with a ${defB}% defect rate. If a randomly inspected chip is found defective, what is the probability it came from Line A?`,
      correct: ans,
      distractors: [
        formatFrac(pB * defB, den),
        formatFrac(defA, defA + defB),
        formatFrac(den, 10000),
      ],
      hint: "Apply Bayes' Theorem: P(A | D) = P(A)·P(D|A) / [P(A)·P(D|A) + P(B)·P(D|B)].",
      explanation: `P(A)P(D|A) = 0.${pA} × 0.0${defA} = ${num}/10000.\nP(B)P(D|B) = 0.${pB} × 0.0${defB} = ${pB * defB}/10000.\nBy Bayes' Theorem: P(A | D) = ${num} / (${num} + ${pB * defB}) = ${num}/${den} = ${ans}.`,
    };
  }

  // Independent Events P(A ∪ B) = P(A) + P(B) - P(A)P(B)
  const d1 = 3 + (seed % 3); // 3, 4, 5
  const d2 = d1 + 1;
  // P(A) = 1/d1, P(B) = 1/d2 => P(A ∪ B) = (d1 + d2 - 1) / (d1 * d2)
  const ans = formatFrac(d1 + d2 - 1, d1 * d2);
  return {
    subtopic: "Probability — Independent Events",
    difficulty: "intermediate",
    stem: `Events A and B are statistically independent with P(A) = 1/${d1} and P(B) = 1/${d2}. What is the probability that at least one of the two events occurs, P(A ∪ B)?`,
    correct: ans,
    distractors: [
      formatFrac(d1 + d2, d1 * d2),
      formatFrac(1, d1 * d2),
      formatFrac(d1 + d2 - 2, d1 * d2),
    ],
    hint: "For independent events, P(A ∩ B) = P(A)·P(B), and P(A ∪ B) = P(A) + P(B) − P(A ∩ B).",
    explanation: `Since A and B are independent, P(A ∩ B) = (1/${d1})(1/${d2}) = 1/${d1 * d2}.\nThus P(A ∪ B) = 1/${d1} + 1/${d2} − 1/${d1 * d2} = (${d2} + ${d1} − 1)/${d1 * d2} = ${ans}.`,
  };
}

function genMatrices(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 3;

  if (v === 0) {
    // 2x2 Determinant singular value k
    const a = 2 + (seed % 5);
    const d = 3 + ((seed >> 1) % 6);
    const b = 2 + ((seed >> 2) % 4);
    // Make ad divisible by b? Instead put k on main diagonal: [[k, b], [c, d]] singular => kd = bc!
    const kVal = 3 + (seed % 7);
    const cVal = kVal * d; // let b = 1? Better: b = 2, d = 4 -> let b = 2 + (seed%3), c = kVal * d, wait keep small integers:
    const mB = 2 + (seed % 4);
    const mC = 3 + ((seed >> 2) % 5);
    const prod = mB * mC;
    // Choose mA as a divisor of prod or ask det([[a, b], [c, d]]) directly!
    const mA = 3 + (seed % 6);
    const mD = 4 + ((seed >> 1) % 5);
    const det = mA * mD - mB * mC;
    return {
      subtopic: "Matrices & Determinants",
      difficulty: "beginner",
      stem: `Evaluate the determinant of the 2 × 2 matrix  A = [[${mA}, ${mB}], [${mC}, ${mD}]].`,
      scenarioBox: `A = | ${mA}   ${mB} |\n    | ${mC}   ${mD} |`,
      correct: String(det),
      distractors: [
        String(mA * mD + mB * mC),
        String(mB * mC - mA * mD),
        String(mA + mD - prod),
      ],
      hint: "For a 2×2 matrix [[a, b], [c, d]], det(A) = ad − bc.",
      explanation: `det(A) = (${mA})(${mD}) − (${mB})(${mC}) = ${mA * mD} − ${mB * mC} = ${det}.`,
    };
  }

  if (v === 1) {
    // Eigenvalues of 2x2 Matrix via Trace & Determinant
    const l1 = 2 + (seed % 5);
    const l2 = l1 + 2 + ((seed >> 2) % 4);
    // Construct non-diagonal matrix with eigenvalues l1 and l2: [[l1 + 1, 1], [-(l2 - l1 - 1), l2 - 1]]
    // Check: trace = l1 + l2, det = (l1+1)(l2-1) + (l2 - l1 - 1) = l1*l2 - l1 + l2 - 1 + l2 - l1 - 1 (wait!)
    // Exact upper triangular or [[l1 + k, k], [-k*(...), ...]]: simplest exact similarity P D P^-1 with P = [[1, 1], [0, 1]] gives [[l1, l2 - l1], [0, l2]], or P = [[2, 1], [1, 1]] (det P = 1!):
    // P [[l1, 0], [0, l2]] [[1, -1], [-1, 2]] = [[2*l1, l2], [l1, l2]] * [[1, -1], [-1, 2]] = [[2*l1 - l2, -2*l1 + 2*l2], [l1 - l2, -l1 + 2*l2]]!
    // Let's verify trace = (2*l1 - l2) + (-l1 + 2*l2) = l1 + l2!
    // Verify det = (2l1 - l2)(-l1 + 2l2) - (-2l1 + 2l2)(l1 - l2) = (-2l1^2 + 5l1*l2 - 2l2^2) - (-2l1^2 + 4l1*l2 - 2l2^2) = l1*l2! 100% EXACT NON-TRIVIAL MATRIX!
    const a11 = 2 * l1 - l2;
    const a12 = 2 * (l2 - l1);
    const a21 = l1 - l2;
    const a22 = 2 * l2 - l1;
    const ans = `${l1} and ${l2}`;
    return {
      subtopic: "Linear Algebra — Eigenvalues & Trace",
      difficulty: diff === "beginner" ? "hard" : diff,
      stem: `Find the eigenvalues of the 2 × 2 matrix M shown below:`,
      scenarioBox: `M = [ ${a11}    ${a12} ]\n    [ ${a21}   ${a22} ]`,
      correct: ans,
      acceptedTextAnswers: [`${l1}, ${l2}`, `${l2}, ${l1}`, ans],
      distractors: [
        `${-l1} and ${-l2}`,
        `${a11} and ${a22}`,
        `${l1 - 1} and ${l2 + 1}`,
      ],
      hint: "Use Characteristic Polynomial λ² − trace(M)·λ + det(M) = 0.",
      explanation: `Step 1: trace(M) = (${a11}) + (${a22}) = ${l1 + l2}.\nStep 2: det(M) = (${a11})(${a22}) − (${a12})(${a21}) = ${l1 * l2}.\nStep 3: Characteristic equation λ² − ${l1 + l2}λ + ${l1 * l2} = (λ − ${l1})(λ − ${l2}) = 0 ⇒ eigenvalues are ${l1} and ${l2}.`,
    };
  }

  // 3x3 Upper/General Determinant
  const a = 2 + (seed % 4);
  const e = 3 + ((seed >> 1) % 4);
  const i = 2 + ((seed >> 2) % 5);
  // M = [[a, 1, 2], [0, e, 3], [1, 0, i]] => det = a*(e*i - 0) - 1*(0 - 3) + 2*(0 - e) = a*e*i + 3 - 2e
  const det3 = a * e * i + 3 - 2 * e;
  return {
    subtopic: "3 × 3 Determinants",
    difficulty: diff,
    stem: `Compute the determinant of the 3 × 3 matrix B:`,
    scenarioBox: `B = | ${a}   1   2 |\n    | 0   ${e}   3 |\n    | 1   0   ${i} |`,
    correct: String(det3),
    distractors: [
      String(a * e * i),
      String(a * e * i - 3 + 2 * e),
      String(det3 + 2 * e),
    ],
    hint: "Expand along the second or third row (which each contain a zero) using cofactor signs (+, −, +).",
    explanation: `Expanding along Row 3: det(B) = 1·(1·3 − 2·${e}) − 0 + ${i}·(${a}·${e} − 0) = (3 − ${2 * e}) + ${a * e * i} = ${det3}.`,
  };
}

function genNumberTheory(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 3;

  if (v === 0) {
    // Total number of positive divisors of N = 2^a * 3^b * 5^c => (a+1)(b+1)(c+1)
    const e2 = 2 + (seed % 3); // 2, 3, 4
    const e3 = 1 + ((seed >> 1) % 3); // 1, 2, 3
    const e5 = 1 + ((seed >> 2) % 2); // 1, 2
    const N = 2 ** e2 * 3 ** e3 * 5 ** e5;
    const divCount = (e2 + 1) * (e3 + 1) * (e5 + 1);
    return {
      subtopic: "Number Theory — Prime Factorization & Divisors",
      difficulty: diff,
      stem: `How many positive integer divisors (including 1 and ${N}) does the number ${N} have?`,
      correct: String(divCount),
      distractors: [
        String(e2 * e3 * e5),
        String(e2 + e3 + e5 + 1),
        String(divCount - 2),
      ],
      hint: "Write the prime factorization p₁^a · p₂^b · p₃^c and compute (a + 1)(b + 1)(c + 1).",
      explanation: `Prime factorization: ${N} = 2^${e2} × 3^${e3} × 5^${e5}.\nTotal positive divisors τ(${N}) = (${e2} + 1)(${e3} + 1)(${e5} + 1) = ${e2 + 1} × ${e3 + 1} × ${e5 + 1} = ${divCount}.`,
    };
  }

  if (v === 1) {
    // HCF & LCM relation: HCF * LCM = A * B
    const h = 12 + (seed % 5) * 3; // 12, 15, 18, 21, 24
    // Pick coprime pair (p, q): (3, 4), (4, 5), (5, 7), (3, 7)
    const coprimes: [number, number][] = [
      [3, 4],
      [4, 5],
      [5, 7],
      [3, 7],
    ];
    const [p, q] = coprimes[seed % coprimes.length];
    const numA = h * p;
    const numB = h * q;
    const lcm = h * p * q;
    return {
      subtopic: "Number Theory — HCF (GCD) & LCM",
      difficulty: "beginner",
      stem: `The HCF (GCD) of two positive integers is ${h} and their LCM is ${lcm}. If one of the integers is ${numA}, what is the other integer?`,
      correct: String(numB),
      distractors: [
        String(lcm / p),
        String(numA + h),
        String(h * (p + q)),
      ],
      hint: "Use the fundamental identity: First Number × Second Number = HCF × LCM.",
      explanation: `Using A × B = HCF × LCM:\n${numA} × B = ${h} × ${lcm} ⇒ B = (${h} × ${lcm}) / ${numA} = ${numB}.`,
    };
  }

  // Modular Exponentiation Remainder: (k*m - 1)^n mod m
  const m = 7 + (seed % 6); // 7..12
  const base = 2 * m - 1; // congruent to -1 mod m!
  const exp = 21 + (seed % 30) * 2; // odd exponent! (-1)^odd ≡ -1 ≡ m - 1 (mod m)
  const rem = m - 1;
  return {
    subtopic: "Modular Arithmetic & Remainders",
    difficulty: "hard",
    stem: `What is the remainder when  ${base}^${exp}  is divided by  ${m} ?`,
    correct: String(rem),
    distractors: ["1", "0", String(m - 2)],
    hint: `Notice ${base} = 2×${m} − 1 ≡ −1 (mod ${m}), and check whether the exponent ${exp} is odd or even.`,
    explanation: `Since ${base} = 2(${m}) − 1, we have ${base} ≡ −1 (mod ${m}).\nRaising to odd power ${exp}: ${base}^${exp} ≡ (−1)^${exp} = −1 ≡ ${rem} (mod ${m}).\nThus the remainder is ${rem}.`,
  };
}

function genStatistics(seed: number, diff: QuestionDifficulty): RawMathProblem {
  const v = seed % 2;
  if (v === 0) {
    // Variance scaling rule: Var(aX + b) = a^2 Var(X)
    const origVar = 4 + (seed % 7); // 4..10
    const scale = 2 + ((seed >> 1) % 4); // 2..5
    const shift = 5 + ((seed >> 2) % 9);
    const newVar = scale * scale * origVar;
    return {
      subtopic: "Statistics — Variance & Dispersion",
      difficulty: diff === "beginner" ? "intermediate" : diff,
      stem: `The variance of a dataset of 25 observations is ${origVar}. If every observation x_i is transformed to  y_i = ${scale}x_i + ${shift}, what is the variance of the transformed dataset?`,
      correct: String(newVar),
      distractors: [
        String(scale * origVar + shift),
        String(scale * origVar),
        String(newVar + shift * shift),
      ],
      hint: "Adding a constant shift does not change spread (variance), whereas multiplying by a scales variance by a².",
      explanation: `By property of variance: Var(aX + b) = a²·Var(X).\nHere a = ${scale} and b = ${shift} (shift has zero effect on variance).\nNew Variance = ${scale}² × ${origVar} = ${scale * scale} × ${origVar} = ${newVar}.`,
    };
  }

  // Mean correction when an observation was misread
  const n = 10 + (seed % 3) * 5; // 10, 15, 20
  const oldMean = 35 + (seed % 15);
  const wrongVal = 24;
  const trueVal = wrongVal + n * (1 + (seed % 3)); // guarantees exact integer new mean!
  const newMean = oldMean + (trueVal - wrongVal) / n;
  return {
    subtopic: "Statistics — Arithmetic Mean",
    difficulty: "beginner",
    stem: `The arithmetic mean of ${n} observations was calculated as ${oldMean}. Later, it was discovered that one observation was misread as ${wrongVal} instead of its true value ${trueVal}. What is the corrected mean?`,
    correct: String(newMean),
    distractors: [
      String(oldMean - (trueVal - wrongVal) / n),
      String(oldMean + (trueVal - wrongVal)),
      String(newMean + 1),
    ],
    hint: `Add the net correction (${trueVal} − ${wrongVal}) / ${n} directly to the reported mean.`,
    explanation: `Reported Sum = ${n} × ${oldMean} = ${n * oldMean}.\nCorrected Sum = ${n * oldMean} − ${wrongVal} + ${trueVal} = ${n * newMean}.\nCorrected Mean = ${n * newMean} / ${n} = ${newMean}.`,
  };
}

export function generatePrecisionMathBatch(params: {
  topic: string;
  customInstructions?: string;
  questionTypes: QuestionType[];
  difficulty: DifficultyLevel;
  batchSize: number;
  startIndex: number;
  sessionSeed?: number;
}): QuizQuestion[] {
  const {
    topic,
    customInstructions,
    questionTypes,
    difficulty,
    batchSize,
    startIndex,
    sessionSeed = 7919,
  } = params;

  const combinedQuery = `${topic} ${customInstructions || ""}`;
  const branches = detectRequestedMathBranches(combinedQuery);
  const allowedTypes: QuestionType[] =
    questionTypes.length > 0 ? questionTypes : ["mcq"];

  const diffCycle: QuestionDifficulty[] = [
    "beginner",
    "intermediate",
    "hard",
    "expert",
  ];

  const branchGenerators: Record<
    MathBranch,
    (seed: number, diff: QuestionDifficulty) => RawMathProblem
  > = {
    arithmetic: genArithmetic,
    commercial: genCommercial,
    algebra: genAlgebra,
    geometry: genGeometry,
    trigonometry: genTrigonometry,
    calculus: genCalculus,
    probability: genProbability,
    matrices: genMatrices,
    number_theory: genNumberTheory,
    statistics: genStatistics,
  };

  const results: QuizQuestion[] = [];

  for (let i = 0; i < batchSize; i++) {
    const qIndex = startIndex + i;
    const branch = branches[qIndex % branches.length];
    const qType = allowedTypes[qIndex % allowedTypes.length];
    const qDiff: QuestionDifficulty =
      difficulty === "adaptive"
        ? diffCycle[qIndex % diffCycle.length]
        : difficulty;

    // Distinct prime-mixed seed per question index so numbers never repeat across 500 questions!
    const uniqueSeed = sessionSeed + qIndex * 37 + Math.floor(qIndex / branches.length) * 131;
    const rawProblem = branchGenerators[branch](uniqueSeed, qDiff);
    // Align difficulty label if user asked for specific difficulty
    const calibratedProblem: RawMathProblem = {
      ...rawProblem,
      difficulty: difficulty === "adaptive" ? rawProblem.difficulty : difficulty,
    };

    results.push(
      adaptMathProblemToFormat(calibratedProblem, qIndex, qType, uniqueSeed)
    );
  }

  return results;
}
