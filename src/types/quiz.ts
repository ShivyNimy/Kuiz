export type QuestionType =
  | "mcq"
  | "multi_select"
  | "true_false"
  | "fill_blank"
  | "code_scenario";

export type DifficultyLevel =
  | "adaptive"
  | "beginner"
  | "intermediate"
  | "hard"
  | "expert";

export type QuestionDifficulty = "beginner" | "intermediate" | "hard" | "expert";

export type QuizMode = "practice" | "exam" | "survival" | "flashcards";

export type SourceMode = "topic" | "notes" | "endless";

export type TimerType = "none" | "total" | "per_question";

export type AIProviderType =
  | "auto"
  | "gemini"
  | "groq"
  | "openai"
  | "openrouter"
  | "custom"
  | "local";

export interface AIProviderConfig {
  provider: AIProviderType;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface QuizBlueprint {
  title?: string;
  topic: string;
  sourceMode: SourceMode;
  sourceText?: string;
  customInstructions?: string;
  language: string;
  questionCount: number;
  endlessMode?: boolean;
  questionTypes: QuestionType[];
  difficulty: DifficultyLevel;
  mode: QuizMode;
  timerType: TimerType;
  timeLimitSeconds: number; // total seconds if 'total', or seconds per question if 'per_question'
  negativeMarking: boolean;
}

export interface QuizQuestion {
  id: string;
  index: number;
  type: QuestionType;
  subtopic: string;
  difficulty: QuestionDifficulty;
  question: string;
  codeSnippet?: string;
  codeLanguage?: string;
  options?: string[];
  correctOptionIndex?: number;
  correctOptionIndices?: number[];
  acceptableAnswers?: string[];
  hint: string;
  explanation: string;
}

export interface UserAnswer {
  questionId: string;
  selectedOptionIndex?: number;
  selectedOptionIndices?: number[];
  textAnswer?: string;
  isCorrect: boolean;
  isSubmitted: boolean;
  timeSpentMs: number;
  hintUsed?: boolean;
}

export interface SavedQuizSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  blueprint: QuizBlueprint;
  questions: QuizQuestion[];
  targetQuestionCount: number;
  answers: Record<string, UserAnswer>;
  flaggedIds: string[];
  currentIndex: number;
  status: "in_progress" | "completed";
  elapsedSeconds: number;
  livesRemaining: number;
  currentStreak: number;
  bestStreak: number;
  engineUsed: string;
}

export interface ArchitectChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  suggestedBlueprint?: QuizBlueprint;
}

export interface TutorMessage {
  role: "user" | "assistant";
  content: string;
}
