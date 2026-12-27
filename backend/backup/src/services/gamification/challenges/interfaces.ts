// ============================================================================
// CHALLENGE SYSTEM INTERFACES
// ============================================================================

export interface ChallengeRequirement {
  action: string;
  target: number;
  timeframe: string;
}

export interface ChallengeProgress {
  requirement: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface Challenge {
  id: string;
  type: 'daily' | 'weekly' | 'mega';
  mode: 'swipesizzle' | 'ninja' | 'backdoor' | 'room' | 'universal';
  title: string;
  description: string;
  requirements: ChallengeRequirement[];
  reward: number;
  difficulty: 'easy' | 'medium' | 'hard';
  expiresAt: Date;
  progress?: ChallengeProgress[];
}

export interface MegaChallenge extends Challenge {
  type: 'mega';
  weeklyBonus?: number;
  championBonus?: number;
}

export interface UserChallenges {
  daily: Challenge[];
  weekly: Challenge[];
  mega: MegaChallenge[];
  completedToday: number;
  completedThisWeek: number;
}

export interface ChallengeCompletion {
  challengeId: string;
  userId: string;
  pointsAwarded: number;
  streakBonus: number;
  completedAt: Date;
  newStreak: number;
}

export interface ChallengeStreak {
  current: number;
  longest: number;
  lastCompletionDate: Date;
  bonusMultiplier: number;
  nextMilestone: number;
  milestoneRewards: {
    days: number;
    bonus: number;
  }[];
}

export interface ChallengeTemplate {
  id: string;
  type: 'daily' | 'weekly' | 'mega';
  mode: string;
  title: string;
  description: string;
  requirements: ChallengeRequirement[];
  baseReward: number;
  difficulty: 'easy' | 'medium' | 'hard';
  prerequisites?: string[];
  isActive: boolean;
  weight: number; // For random selection
}

// ============================================================================
// CHALLENGE SERVICE INTERFACES
// ============================================================================

export interface IChallengeService {
  generateDailyCharlenges(userId: string): Promise<Challenge[]>;
  generateWeeklyMegaChallenges(userId: string): Promise<MegaChallenge[]>;
  updateChallengeProgress(userId: string, challengeId: string, progress: ChallengeProgress): Promise<void>;
  completeChallenge(userId: string, challengeId: string): Promise<ChallengeCompletion>;
  getUserChallenges(userId: string): Promise<UserChallenges>;
  getChallengeStreak(userId: string): Promise<ChallengeStreak>;
}

export interface IChallengeGeneratorService {
  generateDailyChallenges(userId: string, count: number): Promise<Challenge[]>;
  generateWeeklyChallenges(userId: string, count: number): Promise<MegaChallenge[]>;
  getPersonalizedTemplates(userId: string): Promise<ChallengeTemplate[]>;
  validateChallengeRequirements(challenge: Challenge): boolean;
}

export interface IChallengeProgressService {
  trackProgress(userId: string, action: string, metadata?: any): Promise<void>;
  updateChallengeProgress(userId: string, challengeId: string, progress: Partial<ChallengeProgress>): Promise<void>;
  checkChallengeCompletion(userId: string, challengeId: string): Promise<boolean>;
  awardChallengeReward(userId: string, challengeId: string): Promise<ChallengeCompletion>;
}

export interface ChallengeActionMetadata {
  mode?: string;
  contentType?: string;
  matchId?: string;
  messageId?: string;
  profileId?: string;
  [key: string]: any;
}