import { BaseGamificationService, InjectService } from '../core/baseService';
import { IPointsService, ISwipeManagementService } from '../core/interfaces';
import { IChallengeService } from '../challenges/interfaces';
import { 
  IEmergencySwipeService, 
  EmergencySwipeReward, 
  EmergencyOption, 
  UsageLimits 
} from './interfaces';
import UserGamification from '../../../models/UserGamification';
import AdService from '../../ads/adService';

/**
 * EmergencySwipeService - Provides alternative ways to earn swipes when users run out
 * Implements ad-watching, mini-challenges, content uploads, and referral rewards
 */
export class EmergencySwipeService extends BaseGamificationService implements IEmergencySwipeService {
  @InjectService('PointsService')
  private pointsService!: IPointsService;

  @InjectService('SwipeManagementService')
  private swipeService!: ISwipeManagementService;

  @InjectService('ChallengeService')
  private challengeService!: IChallengeService;

  private adService = AdService;

  // Emergency swipe rewards configuration
  private readonly EMERGENCY_REWARDS = {
    ad: { swipes: 3, pointsEquivalent: 30 },
    mini_challenge: { swipes: 5, pointsEquivalent: 50 },
    content_upload: { swipes: 8, pointsEquivalent: 80 },
    friend_referral: { swipes: 20, pointsEquivalent: 200 }
  };

  // Daily usage limits
  private readonly DAILY_LIMITS = {
    ads: 10,
    miniChallenges: 5,
    contentUploads: 3,
    referrals: 2
  };

  // Cooldown periods (in minutes)
  private readonly COOLDOWNS = {
    ads: 5,
    miniChallenges: 15,
    contentUploads: 30,
    referrals: 60
  };

  constructor() {
    super('EmergencySwipeService');
  }

  /**
   * Award swipes for watching an advertisement
   */
  async watchAdForSwipes(userId: string, adId: string): Promise<EmergencySwipeReward> {
    this.ensureInitialized();
    this.validateRequired({ userId, adId }, ['userId', 'adId']);

    try {
      // Check usage limits and cooldown
      const limits = await this.checkUsageLimits(userId);
      if (limits.ads.remaining <= 0) {
        throw new Error('Daily ad limit reached');
      }

      const userGamification = await UserGamification.findOne({ userId });
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }

      // Check cooldown
      const now = new Date();
      const adUsage = userGamification.emergencySwipeUsage.ads;
      if (adUsage.cooldownUntil && adUsage.cooldownUntil > now) {
        const remainingMinutes = Math.ceil((adUsage.cooldownUntil.getTime() - now.getTime()) / (1000 * 60));
        throw new Error(`Ad cooldown active. Try again in ${remainingMinutes} minutes`);
      }

      // Track ad impression/completion
      await this.adService.trackAdImpression(adId, userId);

      // Award swipes
      const reward = this.EMERGENCY_REWARDS.ad;
      await this.swipeService.addPurchasedSwipes(userId, reward.swipes);

      // Update usage tracking
      const cooldownUntil = new Date(now.getTime() + this.COOLDOWNS.ads * 60 * 1000);
      await UserGamification.updateOne(
        { userId },
        {
          $inc: {
            'emergencySwipeUsage.ads.used': 1,
            'statistics.totalEmergencySwipesUsed': reward.swipes
          },
          $set: {
            'emergencySwipeUsage.ads.lastUsed': now,
            'emergencySwipeUsage.ads.cooldownUntil': cooldownUntil
          }
        }
      );

      const emergencyReward: EmergencySwipeReward = {
        userId,
        method: 'ad',
        swipesAwarded: reward.swipes,
        pointsEquivalent: reward.pointsEquivalent,
        cooldownUntil,
        metadata: { adId }
      };

      this.log('info', `User ${userId} earned ${reward.swipes} swipes by watching ad ${adId}`);
      return emergencyReward;

    } catch (error) {
      throw this.handleError(error, 'watchAdForSwipes');
    }
  }

  /**
   * Award swipes for completing a mini-challenge
   */
  async completeMiniChallenge(userId: string, challengeId: string): Promise<EmergencySwipeReward> {
    this.ensureInitialized();
    this.validateRequired({ userId, challengeId }, ['userId', 'challengeId']);

    try {
      // Check usage limits and cooldown
      const limits = await this.checkUsageLimits(userId);
      if (limits.miniChallenges.remaining <= 0) {
        throw new Error('Daily mini-challenge limit reached');
      }

      const userGamification = await UserGamification.findOne({ userId });
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }

      // Check cooldown
      const now = new Date();
      const challengeUsage = userGamification.emergencySwipeUsage.miniChallenges;
      if (challengeUsage.cooldownUntil && challengeUsage.cooldownUntil > now) {
        const remainingMinutes = Math.ceil((challengeUsage.cooldownUntil.getTime() - now.getTime()) / (1000 * 60));
        throw new Error(`Mini-challenge cooldown active. Try again in ${remainingMinutes} minutes`);
      }

      // Verify challenge completion (this would integrate with actual mini-challenge system)
      const isChallengeValid = await this.validateMiniChallenge(challengeId, userId);
      if (!isChallengeValid) {
        throw new Error('Invalid or incomplete mini-challenge');
      }

      // Award swipes
      const reward = this.EMERGENCY_REWARDS.mini_challenge;
      await this.swipeService.addPurchasedSwipes(userId, reward.swipes);

      // Update usage tracking
      const cooldownUntil = new Date(now.getTime() + this.COOLDOWNS.miniChallenges * 60 * 1000);
      await UserGamification.updateOne(
        { userId },
        {
          $inc: {
            'emergencySwipeUsage.miniChallenges.used': 1,
            'statistics.totalEmergencySwipesUsed': reward.swipes
          },
          $set: {
            'emergencySwipeUsage.miniChallenges.lastUsed': now,
            'emergencySwipeUsage.miniChallenges.cooldownUntil': cooldownUntil
          }
        }
      );

      const emergencyReward: EmergencySwipeReward = {
        userId,
        method: 'mini_challenge',
        swipesAwarded: reward.swipes,
        pointsEquivalent: reward.pointsEquivalent,
        cooldownUntil,
        metadata: { challengeId }
      };

      this.log('info', `User ${userId} earned ${reward.swipes} swipes by completing mini-challenge ${challengeId}`);
      return emergencyReward;

    } catch (error) {
      throw this.handleError(error, 'completeMiniChallenge');
    }
  }

  /**
   * Award swipes for uploading content
   */
  async uploadContentForSwipes(userId: string, contentId: string): Promise<EmergencySwipeReward> {
    this.ensureInitialized();
    this.validateRequired({ userId, contentId }, ['userId', 'contentId']);

    try {
      // Check usage limits and cooldown
      const limits = await this.checkUsageLimits(userId);
      if (limits.contentUploads.remaining <= 0) {
        throw new Error('Daily content upload limit reached');
      }

      const userGamification = await UserGamification.findOne({ userId });
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }

      // Check cooldown
      const now = new Date();
      const contentUsage = userGamification.emergencySwipeUsage.contentUploads;
      if (contentUsage.cooldownUntil && contentUsage.cooldownUntil > now) {
        const remainingMinutes = Math.ceil((contentUsage.cooldownUntil.getTime() - now.getTime()) / (1000 * 60));
        throw new Error(`Content upload cooldown active. Try again in ${remainingMinutes} minutes`);
      }

      // Verify content upload (this would integrate with actual content system)
      const isContentValid = await this.validateContentUpload(contentId, userId);
      if (!isContentValid) {
        throw new Error('Invalid or failed content upload');
      }

      // Award swipes
      const reward = this.EMERGENCY_REWARDS.content_upload;
      await this.swipeService.addPurchasedSwipes(userId, reward.swipes);

      // Update usage tracking
      const cooldownUntil = new Date(now.getTime() + this.COOLDOWNS.contentUploads * 60 * 1000);
      await UserGamification.updateOne(
        { userId },
        {
          $inc: {
            'emergencySwipeUsage.contentUploads.used': 1,
            'statistics.totalEmergencySwipesUsed': reward.swipes
          },
          $set: {
            'emergencySwipeUsage.contentUploads.lastUsed': now,
            'emergencySwipeUsage.contentUploads.cooldownUntil': cooldownUntil
          }
        }
      );

      const emergencyReward: EmergencySwipeReward = {
        userId,
        method: 'content_upload',
        swipesAwarded: reward.swipes,
        pointsEquivalent: reward.pointsEquivalent,
        cooldownUntil,
        metadata: { contentId }
      };

      this.log('info', `User ${userId} earned ${reward.swipes} swipes by uploading content ${contentId}`);
      return emergencyReward;

    } catch (error) {
      throw this.handleError(error, 'uploadContentForSwipes');
    }
  }

  /**
   * Award swipes for successful friend referral
   */
  async referFriendForSwipes(userId: string, referredUserId: string): Promise<EmergencySwipeReward> {
    this.ensureInitialized();
    this.validateRequired({ userId, referredUserId }, ['userId', 'referredUserId']);

    try {
      // Check usage limits
      const limits = await this.checkUsageLimits(userId);
      if (limits.referrals.remaining <= 0) {
        throw new Error('Daily referral limit reached');
      }

      const userGamification = await UserGamification.findOne({ userId });
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }

      // Check cooldown
      const now = new Date();
      const referralUsage = userGamification.emergencySwipeUsage.referrals;
      if (referralUsage.cooldownUntil && referralUsage.cooldownUntil > now) {
        const remainingMinutes = Math.ceil((referralUsage.cooldownUntil.getTime() - now.getTime()) / (1000 * 60));
        throw new Error(`Referral cooldown active. Try again in ${remainingMinutes} minutes`);
      }

      // Verify referral (this would integrate with actual referral system)
      const isReferralValid = await this.validateReferral(userId, referredUserId);
      if (!isReferralValid) {
        throw new Error('Invalid referral or user already exists');
      }

      // Award swipes
      const reward = this.EMERGENCY_REWARDS.friend_referral;
      await this.swipeService.addPurchasedSwipes(userId, reward.swipes);

      // Update usage tracking
      const cooldownUntil = new Date(now.getTime() + this.COOLDOWNS.referrals * 60 * 1000);
      await UserGamification.updateOne(
        { userId },
        {
          $inc: {
            'emergencySwipeUsage.referrals.used': 1,
            'emergencySwipeUsage.referrals.totalReferrals': 1,
            'statistics.totalEmergencySwipesUsed': reward.swipes
          },
          $set: {
            'emergencySwipeUsage.referrals.lastUsed': now,
            'emergencySwipeUsage.referrals.cooldownUntil': cooldownUntil
          }
        }
      );

      const emergencyReward: EmergencySwipeReward = {
        userId,
        method: 'friend_referral',
        swipesAwarded: reward.swipes,
        pointsEquivalent: reward.pointsEquivalent,
        cooldownUntil,
        metadata: { referredUserId }
      };

      this.log('info', `User ${userId} earned ${reward.swipes} swipes by referring user ${referredUserId}`);
      return emergencyReward;

    } catch (error) {
      throw this.handleError(error, 'referFriendForSwipes');
    }
  }

  /**
   * Get available emergency options for a user
   */
  async getEmergencyOptions(userId: string): Promise<EmergencyOption[]> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const limits = await this.checkUsageLimits(userId);
      const userGamification = await UserGamification.findOne({ userId });
      
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }

      const now = new Date();
      const options: EmergencyOption[] = [];

      // Ad option
      const adCooldown = this.getCooldownRemaining(userGamification.emergencySwipeUsage.ads.cooldownUntil, now);
      options.push({
        method: 'ad',
        swipesAwarded: this.EMERGENCY_REWARDS.ad.swipes,
        pointsEquivalent: this.EMERGENCY_REWARDS.ad.pointsEquivalent,
        available: limits.ads.remaining > 0 && adCooldown === 0,
        cooldownRemaining: adCooldown,
        description: `Watch a 30-second ad to earn ${this.EMERGENCY_REWARDS.ad.swipes} swipes`,
        requirements: ['Watch full advertisement']
      });

      // Mini-challenge option
      const challengeCooldown = this.getCooldownRemaining(userGamification.emergencySwipeUsage.miniChallenges.cooldownUntil, now);
      options.push({
        method: 'mini_challenge',
        swipesAwarded: this.EMERGENCY_REWARDS.mini_challenge.swipes,
        pointsEquivalent: this.EMERGENCY_REWARDS.mini_challenge.pointsEquivalent,
        available: limits.miniChallenges.remaining > 0 && challengeCooldown === 0,
        cooldownRemaining: challengeCooldown,
        description: `Complete a quick challenge to earn ${this.EMERGENCY_REWARDS.mini_challenge.swipes} swipes`,
        requirements: ['Complete mini-challenge task']
      });

      // Content upload option
      const contentCooldown = this.getCooldownRemaining(userGamification.emergencySwipeUsage.contentUploads.cooldownUntil, now);
      options.push({
        method: 'content_upload',
        swipesAwarded: this.EMERGENCY_REWARDS.content_upload.swipes,
        pointsEquivalent: this.EMERGENCY_REWARDS.content_upload.pointsEquivalent,
        available: limits.contentUploads.remaining > 0 && contentCooldown === 0,
        cooldownRemaining: contentCooldown,
        description: `Upload new photo/video to earn ${this.EMERGENCY_REWARDS.content_upload.swipes} swipes`,
        requirements: ['Upload quality content']
      });

      // Friend referral option
      const referralCooldown = this.getCooldownRemaining(userGamification.emergencySwipeUsage.referrals.cooldownUntil, now);
      options.push({
        method: 'friend_referral',
        swipesAwarded: this.EMERGENCY_REWARDS.friend_referral.swipes,
        pointsEquivalent: this.EMERGENCY_REWARDS.friend_referral.pointsEquivalent,
        available: limits.referrals.remaining > 0 && referralCooldown === 0,
        cooldownRemaining: referralCooldown,
        description: `Invite a friend to join and earn ${this.EMERGENCY_REWARDS.friend_referral.swipes} swipes`,
        requirements: ['Friend must complete registration']
      });

      return options;

    } catch (error) {
      throw this.handleError(error, 'getEmergencyOptions');
    }
  }

  /**
   * Check usage limits for all emergency methods
   */
  async checkUsageLimits(userId: string): Promise<UsageLimits> {
    this.ensureInitialized();
    this.validateRequired({ userId }, ['userId']);

    try {
      const userGamification = await UserGamification.findOne({ userId });
      if (!userGamification) {
        throw new Error('User gamification profile not found');
      }

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

      const usage = userGamification.emergencySwipeUsage;

      // Reset daily counters if it's a new day
      const shouldReset = {
        ads: !usage.ads.lastUsed || usage.ads.lastUsed < todayStart,
        miniChallenges: !usage.miniChallenges.lastUsed || usage.miniChallenges.lastUsed < todayStart,
        contentUploads: !usage.contentUploads.lastUsed || usage.contentUploads.lastUsed < todayStart,
        referrals: !usage.referrals.lastUsed || usage.referrals.lastUsed < todayStart
      };

      const limits: UsageLimits = {
        ads: {
          used: shouldReset.ads ? 0 : usage.ads.used,
          limit: this.DAILY_LIMITS.ads,
          remaining: shouldReset.ads ? this.DAILY_LIMITS.ads : Math.max(0, this.DAILY_LIMITS.ads - usage.ads.used),
          resetTime: tomorrowStart
        },
        miniChallenges: {
          used: shouldReset.miniChallenges ? 0 : usage.miniChallenges.used,
          limit: this.DAILY_LIMITS.miniChallenges,
          remaining: shouldReset.miniChallenges ? this.DAILY_LIMITS.miniChallenges : Math.max(0, this.DAILY_LIMITS.miniChallenges - usage.miniChallenges.used),
          resetTime: tomorrowStart
        },
        contentUploads: {
          used: shouldReset.contentUploads ? 0 : usage.contentUploads.used,
          limit: this.DAILY_LIMITS.contentUploads,
          remaining: shouldReset.contentUploads ? this.DAILY_LIMITS.contentUploads : Math.max(0, this.DAILY_LIMITS.contentUploads - usage.contentUploads.used),
          resetTime: tomorrowStart
        },
        referrals: {
          used: shouldReset.referrals ? 0 : usage.referrals.used,
          limit: this.DAILY_LIMITS.referrals,
          remaining: shouldReset.referrals ? this.DAILY_LIMITS.referrals : Math.max(0, this.DAILY_LIMITS.referrals - usage.referrals.used),
          resetTime: tomorrowStart
        }
      };

      // Reset counters if needed
      if (shouldReset.ads || shouldReset.miniChallenges || shouldReset.contentUploads || shouldReset.referrals) {
        const updateFields: any = {};
        if (shouldReset.ads) updateFields['emergencySwipeUsage.ads.used'] = 0;
        if (shouldReset.miniChallenges) updateFields['emergencySwipeUsage.miniChallenges.used'] = 0;
        if (shouldReset.contentUploads) updateFields['emergencySwipeUsage.contentUploads.used'] = 0;
        if (shouldReset.referrals) updateFields['emergencySwipeUsage.referrals.used'] = 0;

        await UserGamification.updateOne({ userId }, { $set: updateFields });
      }

      return limits;

    } catch (error) {
      throw this.handleError(error, 'checkUsageLimits');
    }
  }

  /**
   * Get remaining cooldown time in minutes
   */
  private getCooldownRemaining(cooldownUntil: Date | undefined, now: Date): number {
    if (!cooldownUntil || cooldownUntil <= now) {
      return 0;
    }
    return Math.ceil((cooldownUntil.getTime() - now.getTime()) / (1000 * 60));
  }

  /**
   * Validate mini-challenge completion
   * This would integrate with the actual challenge system
   */
  private async validateMiniChallenge(challengeId: string, userId: string): Promise<boolean> {
    try {
      // This is a placeholder - would integrate with actual mini-challenge system
      // For now, assume all challenges are valid
      this.log('info', `Validating mini-challenge ${challengeId} for user ${userId}`);
      return true;
    } catch (error) {
      this.log('error', `Failed to validate mini-challenge ${challengeId}`, error);
      return false;
    }
  }

  /**
   * Validate content upload
   * This would integrate with the actual content system
   */
  private async validateContentUpload(contentId: string, userId: string): Promise<boolean> {
    try {
      // This is a placeholder - would integrate with actual content system
      // Would check if content exists, belongs to user, and meets quality standards
      this.log('info', `Validating content upload ${contentId} for user ${userId}`);
      return true;
    } catch (error) {
      this.log('error', `Failed to validate content upload ${contentId}`, error);
      return false;
    }
  }

  /**
   * Validate friend referral
   * This would integrate with the actual referral system
   */
  private async validateReferral(userId: string, referredUserId: string): Promise<boolean> {
    try {
      // This is a placeholder - would integrate with actual referral system
      // Would check if referred user is new, completed registration, etc.
      this.log('info', `Validating referral from ${userId} to ${referredUserId}`);
      return true;
    } catch (error) {
      this.log('error', `Failed to validate referral from ${userId} to ${referredUserId}`, error);
      return false;
    }
  }

  /**
   * Service-specific initialization
   */
  protected async onInitialize(): Promise<void> {
    this.log('info', 'Initializing EmergencySwipeService');
    // Any specific initialization logic would go here
  }

  /**
   * Service-specific health check
   */
  protected async onHealthCheck(): Promise<boolean> {
    try {
      // Check if we can access the UserGamification model
      await UserGamification.findOne().limit(1);
      return true;
    } catch (error) {
      this.log('error', 'Health check failed', error);
      return false;
    }
  }
}

export default EmergencySwipeService;