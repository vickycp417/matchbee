// ============================================================================
// QUIZ SYSTEM INTERFACES
// ============================================================================

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface UserContext {
  gender: string;
  lookingFor: string[];
  interests: string[];
  ageRange: string;
  preferredModes: string[];
  recentActivity: string[];
}

export interface DailyQuiz {
  id: string;
  userId: string;
  date: Date;
  question: string;
  options: QuizOption[];
  mode: string;
  personalizedFor: UserContext;
  status: 'pending' | 'answered' | 'skipped' | 'expired';
  userAnswer?: string;
  isCorrect?: boolean;
  pointsAwarded: number;
  answeredAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  generatedBy: 'groq' | 'template';
}

export interface QuizResult {
  quizId: string;
  userId: string;
  isCorrect: boolean;
  pointsAwarded: number;
  streakBonus: number;
  newStreak: number;
  explanation?: string;
}

export interface QuizStreak {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastQuizDate: Date;
  skipsUsed: number;
  skipsRemaining: number;
  streakProtections: number;
  totalQuizzesAnswered: number;
  correctAnswers: number;
  accuracy: number;
  streakBonuses: {
    days: number;
    bonus: number;
  }[];
}

export interface QuizHistory {
  date: Date;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  pointsAwarded: number;
  mode: string;
}

export interface QuizTemplate {
  id: string;
  mode: string;
  category: string;
  question: string;
  options: QuizOption[];
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  isActive: boolean;
}

export interface AIQuizPrompt {
  mode: string;
  userContext: UserContext;
  previousQuestions: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  category?: string;
}

// ============================================================================
// QUIZ SERVICE INTERFACES
// ============================================================================

export interface IQuizService {
  generateDailyQuiz(userId: string): Promise<DailyQuiz>;
  submitQuizAnswer(userId: string, quizId: string, answer: string): Promise<QuizResult>;
  getQuizStreak(userId: string): Promise<QuizStreak>;
  skipQuiz(userId: string, quizId: string): Promise<void>;
  getQuizHistory(userId: string, limit?: number): Promise<QuizHistory[]>;
}

export interface IQuizGeneratorService {
  generateAIQuiz(userId: string, userContext: UserContext): Promise<DailyQuiz>;
  generateTemplateQuiz(userId: string, userContext: UserContext): Promise<DailyQuiz>;
  buildAIPrompt(userContext: UserContext, mode: string): Promise<AIQuizPrompt>;
  validateQuizContent(quiz: Partial<DailyQuiz>): boolean;
}

export interface IQuizManagementService {
  getDailyQuiz(userId: string): Promise<DailyQuiz | null>;
  processQuizAnswer(userId: string, quizId: string, answer: string): Promise<QuizResult>;
  updateQuizStreak(userId: string, isCorrect: boolean): Promise<QuizStreak>;
  handleQuizSkip(userId: string, quizId: string): Promise<void>;
  cleanupExpiredQuizzes(): Promise<void>;
}

export interface GroqQuizResponse {
  question: string;
  options: {
    text: string;
    isCorrect: boolean;
  }[];
  explanation?: string;
  difficulty: string;
  category: string;
}