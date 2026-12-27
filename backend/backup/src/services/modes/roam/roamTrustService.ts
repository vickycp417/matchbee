import { RoamProfile, IRoamProfile } from '../../../models/RoamProfile';
import User from '../../../models/User';
import mongoose from 'mongoose';

export interface TrustScoreComponents {
  activityReliability: number;
  communicationQuality: number;
  safetyRecord: number;
  communityContribution: number;
}

export interface VerificationRequest {
  userId: string;
  type: 'identity' | 'phone' | 'email' | 'social' | 'activity_host' | 'long_term_user';
  verificationData: any;
}

export class RoamTrustService {

  /**
   * Calculate comprehensive trust score based on user activity and behavior
   */
  async calculateTrustScore(userId: string): Promise<TrustScoreComponents> {
    const roamProfile = await RoamProfile.findOne({ userId }).populate('userId');
    if (!roamProfile) {
      throw new Error('Roam profile not found');
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Calculate activity reliability (0-100)
    const activityReliability = this.calculateActivityReliability(roamProfile);

    // Calculate communication quality (0-100)
    const communicationQuality = this.calculateCommunicationQuality(roamProfile);

    // Calculate safety record (0-100)
    const safetyRecord = this.calculateSafetyRecord(roamProfile);

    // Calculate community contribution (0-100)
    const communityContribution = this.calculateCommunityContribution(roamProfile);

    return {
      activityReliability,
      communicationQuality,
      safetyRecord,
      communityContribution
    };
  }

  /**
   * Update trust score in the database
   */
  async updateTrustScore(userId: string): Promise<IRoamProfile> {
    const components = await this.calculateTrustScore(userId);

    // Calculate overall score with weighted average
    const overall = Math.round(
      (components.activityReliability * 0.3) +
      (components.communicationQuality * 0.25) +
      (components.safetyRecord * 0.35) +
      (components.communityContribution * 0.1)
    );

    const updatedProfile = await RoamProfile.findOneAndUpdate(
      { userId },
      {
        $set: {
          'trustScore.overall': overall,
          'trustScore.activityReliability': components.activityReliability,
          'trustScore.communicationQuality': components.communicationQuality,
          'trustScore.safetyRecord': components.safetyRecord,
          'trustScore.communityContribution': components.communityContribution,
          'trustScore.lastCalculated': new Date()
        }
      },
      { new: true }
    );

    if (!updatedProfile) {
      throw new Error('Failed to update trust score');
    }

    return updatedProfile;
  }

  /**
   * Process verification request
   */
  async processVerification(request: VerificationRequest): Promise<boolean> {
    const { userId, type, verificationData } = request;

    let isVerified = false;
    let verificationMethod = '';

    switch (type) {
      case 'phone':
        isVerified = await this.verifyPhone(verificationData);
        verificationMethod = 'SMS verification';
        break;
      case 'email':
        isVerified = await this.verifyEmail(verificationData);
        verificationMethod = 'Email verification';
        break;
      case 'identity':
        isVerified = await this.verifyIdentity(verificationData);
        verificationMethod = 'Document verification';
        break;
      case 'social':
        isVerified = await this.verifySocialMedia(verificationData);
        verificationMethod = 'Social media verification';
        break;
      case 'activity_host':
        isVerified = await this.verifyActivityHost(userId);
        verificationMethod = 'Activity completion verification';
        break;
      case 'long_term_user':
        isVerified = await this.verifyLongTermUser(userId);
        verificationMethod = 'Account age verification';
        break;
    }

    if (isVerified) {
      await this.addVerificationBadge(userId, type, verificationMethod);
      await this.updateTrustScore(userId); // Recalculate trust score
    }

    return isVerified;
  }

  /**
   * Add verification badge to user profile
   */
  private async addVerificationBadge(
    userId: string,
    type: string,
    method: string
  ): Promise<void> {
    const updateField = `verificationBadges.${type}Verified`;

    await RoamProfile.findOneAndUpdate(
      { userId },
      {
        $set: { [updateField]: true },
        $push: {
          verificationHistory: {
            type,
            verifiedAt: new Date(),
            verificationMethod: method,
            expiresAt: type === 'identity' ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) : undefined // Identity expires in 1 year
          }
        }
      }
    );
  }

  /**
   * Calculate activity reliability score
   */
  private calculateActivityReliability(profile: IRoamProfile): number {
    const stats = profile.activityStats;

    if (stats.totalActivities === 0) {
      return 50; // Neutral score for new users
    }

    // Base score from completion rate
    let score = stats.completionRate;

    // Bonus for consistent high ratings
    if (stats.averageRating >= 4.5) {
      score += 10;
    } else if (stats.averageRating >= 4.0) {
      score += 5;
    }

    // Bonus for activity volume (shows commitment)
    if (stats.totalActivities >= 20) {
      score += 10;
    } else if (stats.totalActivities >= 10) {
      score += 5;
    }

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Calculate communication quality score
   */
  private calculateCommunicationQuality(profile: IRoamProfile): number {
    // Base score from activity feedback
    let score = 50;

    const positiveKeywords = ['friendly', 'responsive', 'clear', 'helpful', 'fun'];
    const negativeKeywords = ['rude', 'unresponsive', 'confusing', 'difficult'];

    let positiveCount = 0;
    let negativeCount = 0;
    let totalFeedback = 0;

    profile.activityHistory.forEach(activity => {
      if (activity.feedback) {
        totalFeedback++;
        const feedback = activity.feedback.toLowerCase();

        positiveKeywords.forEach(keyword => {
          if (feedback.includes(keyword)) positiveCount++;
        });

        negativeKeywords.forEach(keyword => {
          if (feedback.includes(keyword)) negativeCount++;
        });
      }
    });

    if (totalFeedback > 0) {
      const positiveRatio = positiveCount / totalFeedback;
      const negativeRatio = negativeCount / totalFeedback;

      score = 50 + (positiveRatio * 40) - (negativeRatio * 30);
    }

    return Math.min(100, Math.max(0, Math.round(score)));
  }

  /**
   * Calculate safety record score
   */
  private calculateSafetyRecord(profile: IRoamProfile): number {
    let score = 100; // Start with perfect score

    const unresolvedFlags = profile.safetyFlags.filter(flag => !flag.resolved);
    const resolvedFlags = profile.safetyFlags.filter(flag => flag.resolved);

    // Deduct points for unresolved safety flags
    unresolvedFlags.forEach(flag => {
      switch (flag.type) {
        case 'harassment':
          score -= 40;
          break;
        case 'safety_violation':
          score -= 30;
          break;
        case 'inappropriate_behavior':
          score -= 20;
          break;
        case 'no_show':
          score -= 10;
          break;
        case 'minor_concern':
          score -= 5;
          break;
      }
    });

    // Smaller deduction for resolved flags (shows improvement)
    resolvedFlags.forEach(flag => {
      switch (flag.type) {
        case 'harassment':
          score -= 10;
          break;
        case 'safety_violation':
          score -= 8;
          break;
        case 'inappropriate_behavior':
          score -= 5;
          break;
        case 'no_show':
          score -= 3;
          break;
        case 'minor_concern':
          score -= 1;
          break;
      }
    });

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Calculate community contribution score
   */
  private calculateCommunityContribution(profile: IRoamProfile): number {
    let score = 50; // Base score

    // Count activities where user was the organizer/host
    const hostedActivities = profile.activityHistory.filter(activity =>
      activity.tags.includes('organized') || activity.tags.includes('hosted')
    ).length;

    // Bonus for hosting activities
    score += Math.min(30, hostedActivities * 3);

    // Bonus for helping newcomers (activities with users who have < 3 total activities)
    // This would require additional data, so we'll use a simplified approach
    const helpfulActivities = profile.activityHistory.filter(activity =>
      activity.tags.includes('helpful') || activity.tags.includes('mentoring')
    ).length;

    score += Math.min(20, helpfulActivities * 5);

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Verification methods (simplified implementations)
   */
  private async verifyPhone(data: any): Promise<boolean> {
    // In a real implementation, this would integrate with SMS verification service
    return data.code && data.code.length === 6;
  }

  private async verifyEmail(data: any): Promise<boolean> {
    // In a real implementation, this would verify email confirmation
    return data.confirmed === true;
  }

  private async verifyIdentity(data: any): Promise<boolean> {
    // In a real implementation, this would integrate with ID verification service
    return data.documentType && data.documentNumber;
  }

  private async verifySocialMedia(data: any): Promise<boolean> {
    // In a real implementation, this would verify social media accounts
    return data.platform && data.verified === true;
  }

  private async verifyActivityHost(userId: string): Promise<boolean> {
    const profile = await RoamProfile.findOne({ userId });
    if (!profile) return false;

    // User must have completed at least 5 activities with average rating >= 4.0
    return profile.activityStats.completedActivities >= 5 &&
      profile.activityStats.averageRating >= 4.0;
  }

  private async verifyLongTermUser(userId: string): Promise<boolean> {
    const user = await User.findById(userId);
    if (!user) return false;

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    return user.createdAt <= sixMonthsAgo;
  }

  /**
   * Get trust indicators for display in companion discovery
   */
  async getTrustIndicators(userId: string): Promise<{
    trustScore: number;
    verificationBadges: string[];
    safetyStatus: 'excellent' | 'good' | 'fair' | 'poor';
  }> {
    const profile = await RoamProfile.findOne({ userId });
    if (!profile) {
      throw new Error('Profile not found');
    }

    const badges = [];
    if (profile.verificationBadges.identityVerified) badges.push('identity');
    if (profile.verificationBadges.phoneVerified) badges.push('phone');
    if (profile.verificationBadges.activityHostVerified) badges.push('host');
    if (profile.verificationBadges.longTermUserVerified) badges.push('veteran');

    let safetyStatus: 'excellent' | 'good' | 'fair' | 'poor';
    const safetyScore = profile.trustScore.safetyRecord;

    if (safetyScore >= 90) safetyStatus = 'excellent';
    else if (safetyScore >= 75) safetyStatus = 'good';
    else if (safetyScore >= 60) safetyStatus = 'fair';
    else safetyStatus = 'poor';

    return {
      trustScore: profile.trustScore.overall,
      verificationBadges: badges,
      safetyStatus
    };
  }
}

export const roamTrustService = new RoamTrustService();