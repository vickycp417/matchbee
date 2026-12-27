// ============================================================================
// CONTENT REWARD SYSTEM INTERFACES
// ============================================================================

export type ContentType = 'photo' | 'video' | 'story_photo' | 'story_video';
export type EngagementType = 'view' | 'like' | 'comment' | 'share' | 'feature' | 'trending';

export interface ContentMetadata {
  contentId?: string;
  contentType: ContentType;
  url?: string;
  fileSize?: number;
  duration?: number; // For videos
  resolution?: string;
  uploadTime?: Date;
  mode: string;
  isFirstOfDay?: boolean;
  dailyUploadCount?: number;
  isProfilePicture?: boolean;
  isFirstUpload?: boolean;
  isStory?: boolean;
}

export interface ContentReward {
  userId: string;
  contentId: string;
  contentType: ContentType;
  basePoints: number;
  qualityBonus: number;
  dailyBonus: number;
  firstUploadBonus: number;
  totalPoints: number;
  reason: string;
  metadata: ContentMetadata;
  qualityAnalysis?: {
    qualityScore: number;
    factors: string[];
    bonusEligible: boolean;
    bonusAmount: number;
  };
}

export interface EngagementReward {
  userId: string;
  contentId: string;
  engagementType: EngagementType;
  engagementCount: number;
  pointsAwarded: number;
  bonusMultiplier: number;
  timestamp: Date;
}

export interface UploadLimits {
  photos: {
    uploaded: number;
    limit: number;
    remaining: number;
    nextResetTime: Date;
  };
  videos: {
    uploaded: number;
    limit: number;
    remaining: number;
    nextResetTime: Date;
  };
  stories: {
    uploaded: number;
    limit: number;
    remaining: number;
    nextResetTime: Date;
  };
}

export interface QualityAnalysis {
  contentId: string;
  qualityScore: number; // 0-100
  factors: {
    lighting: number;
    clarity: number;
    composition: number;
    authenticity: number;
  };
  bonusEligible: boolean;
  bonusAmount: number;
  feedback?: string[];
}

export interface ContentPerformance {
  contentId: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  engagementRate: number;
  isFeatured: boolean;
  isTrending: boolean;
  performanceScore: number;
}

export interface ContentStreak {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastUploadDate: Date;
  streakType: 'daily_upload' | 'quality_content' | 'engagement';
  bonusMultiplier: number;
  nextMilestone: number;
}

// ============================================================================
// CONTENT SERVICE INTERFACES
// ============================================================================

export interface IContentRewardService {
  awardUploadReward(userId: string, contentType: ContentType, metadata: ContentMetadata): Promise<ContentReward>;
  awardEngagementReward(userId: string, contentId: string, engagementType: EngagementType, count: number): Promise<EngagementReward>;
  checkDailyUploadLimits(userId: string): Promise<UploadLimits>;
  analyzeContentQuality(contentUrl: string, contentType: ContentType): Promise<QualityAnalysis>;
  updateContentStreak(userId: string, contentType: ContentType): Promise<ContentStreak>;
}

export interface IEngagementRewardService {
  trackContentEngagement(contentId: string, engagementType: EngagementType, userId?: string): Promise<void>;
  calculateEngagementRewards(contentId: string): Promise<EngagementReward[]>;
  awardPerformanceBonus(contentId: string, performance: ContentPerformance): Promise<EngagementReward>;
  getFeaturedContentRewards(userId: string): Promise<EngagementReward[]>;
  getTrendingContentRewards(userId: string): Promise<EngagementReward[]>;
}

export interface IContentQualityService {
  analyzeImageQuality(imageUrl: string): Promise<QualityAnalysis>;
  analyzeVideoQuality(videoUrl: string): Promise<QualityAnalysis>;
  detectContentAuthenticity(contentUrl: string, contentType: ContentType): Promise<boolean>;
  calculateQualityBonus(qualityScore: number): number;
}

export interface EmergencySwipeReward {
  userId: string;
  method: 'ad' | 'mini_challenge' | 'content_upload' | 'friend_referral';
  swipesAwarded: number;
  pointsEquivalent: number;
  cooldownUntil?: Date;
  metadata?: {
    adId?: string;
    challengeId?: string;
    contentId?: string;
    referredUserId?: string;
  };
}

export interface EmergencyOption {
  method: 'ad' | 'mini_challenge' | 'content_upload' | 'friend_referral';
  swipesAwarded: number;
  pointsEquivalent: number;
  available: boolean;
  cooldownRemaining?: number;
  description: string;
  requirements?: string[];
}

export interface UsageLimits {
  ads: {
    used: number;
    limit: number;
    remaining: number;
    resetTime: Date;
  };
  miniChallenges: {
    used: number;
    limit: number;
    remaining: number;
    resetTime: Date;
  };
  contentUploads: {
    used: number;
    limit: number;
    remaining: number;
    resetTime: Date;
  };
  referrals: {
    used: number;
    limit: number;
    remaining: number;
    resetTime: Date;
  };
}

export interface IEmergencySwipeService {
  watchAdForSwipes(userId: string, adId: string): Promise<EmergencySwipeReward>;
  completeMiniChallenge(userId: string, challengeId: string): Promise<EmergencySwipeReward>;
  uploadContentForSwipes(userId: string, contentId: string): Promise<EmergencySwipeReward>;
  referFriendForSwipes(userId: string, referredUserId: string): Promise<EmergencySwipeReward>;
  getEmergencyOptions(userId: string): Promise<EmergencyOption[]>;
  checkUsageLimits(userId: string): Promise<UsageLimits>;
}