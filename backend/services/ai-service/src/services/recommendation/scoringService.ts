import Logger from '../../utils/logger';

const logger = new Logger('ScoringService');

/**
 * Scoring Service
 * Handles mode-specific scoring adjustments and scoring algorithms
 */
export class ScoringService {
  /**
   * Apply mode-specific scoring adjustments
   * Different modes prioritize different factors
   */
  static applyModeSpecificAdjustments(
    baseScore: number,
    currentUser: any,
    candidate: any,
    mode: string
  ): number {
    let adjustment = 0;

    switch (mode) {
      case 'ninja':
        adjustment = this.applyNinjaAdjustments(baseScore, currentUser, candidate);
        break;

      case 'roam':
        adjustment = this.applyRoamAdjustments(baseScore, currentUser, candidate);
        break;

      case 'backdoor':
        adjustment = this.applyBackdoorAdjustments(baseScore, currentUser, candidate);
        break;

      case 'swipeSizzle':
      default:
        adjustment = this.applySwipeSizzleAdjustments(baseScore, currentUser, candidate);
        break;
    }

    logger.debug(`[AI Service] Mode ${mode} adjustment: ${adjustment} points`);
    return adjustment;
  }

  /**
   * Ninja mode adjustments
   * Prioritizes anonymity and mystery
   */
  private static applyNinjaAdjustments(baseScore: number, currentUser: any, candidate: any): number {
    let adjustment = 0;

    // Boost for mystery (minimal profile info)
    const profileCompleteness = this.calculateProfileCompleteness(candidate);
    if (profileCompleteness < 40) {
      adjustment += 8; // Strong bonus for mystery
    } else if (profileCompleteness < 60) {
      adjustment += 4; // Moderate bonus
    }

    // Boost if candidate is also in ninja mode
    if (candidate.mode === 'ninja') {
      adjustment += 5;
    }

    // Boost if candidate has privacy settings enabled
    if (candidate.privacySettings?.anonymousMode) {
      adjustment += 3;
    }

    // Penalty for overly complete profiles (less mysterious)
    if (profileCompleteness > 90) {
      adjustment -= 2;
    }

    return Math.min(adjustment, 15); // Cap adjustment at 15 points
  }

  /**
   * Roam mode adjustments
   * Prioritizes activity compatibility and shared interests
   */
  private static applyRoamAdjustments(baseScore: number, currentUser: any, candidate: any): number {
    let adjustment = 0;

    // Boost for activity interest compatibility
    if (currentUser.interests && candidate.interests) {
      const commonActivities = currentUser.interests.filter((interest: string) =>
        candidate.interests.includes(interest)
      );

      if (commonActivities.length >= 3) {
        adjustment += 8;
      } else if (commonActivities.length >= 1) {
        adjustment += 4;
      }
    }

    // Boost if candidate is also in roam mode
    if (candidate.mode === 'roam') {
      adjustment += 5;
    }

    // Boost for active users (high activity score)
    const activityScore = this.calculateActivityScore(candidate);
    if (activityScore > 80) {
      adjustment += 4;
    } else if (activityScore > 60) {
      adjustment += 2;
    }

    // Boost for users with adventure/travel interests
    if (candidate.interests?.some((interest: string) =>
      ['travel', 'adventure', 'hiking', 'sports', 'outdoor'].includes(interest.toLowerCase())
    )) {
      adjustment += 3;
    }

    return Math.min(adjustment, 15); // Cap adjustment at 15 points
  }

  /**
   * Backdoor mode adjustments
   * Prioritizes discretion and casual compatibility
   */
  private static applyBackdoorAdjustments(baseScore: number, currentUser: any, candidate: any): number {
    let adjustment = 0;

    // Boost for privacy-conscious users
    if (candidate.privacySettings?.discreteMode) {
      adjustment += 8;
    }

    // Boost if candidate is also in backdoor mode
    if (candidate.mode === 'backdoor') {
      adjustment += 5;
    }

    // Boost for users with casual relationship goals
    if (candidate.lookingFor === 'casual' || candidate.lookingFor === 'friends-with-benefits') {
      adjustment += 6;
    }

    // Boost for users with minimal public profile
    const profileCompleteness = this.calculateProfileCompleteness(candidate);
    if (profileCompleteness < 50) {
      adjustment += 4;
    }

    // Boost for users with verified identity (trust factor)
    if (candidate.faceMatching === true) {
      adjustment += 3;
    }

    // Penalty for overly public profiles
    if (profileCompleteness > 85) {
      adjustment -= 2;
    }

    return Math.min(adjustment, 15); // Cap adjustment at 15 points
  }

  /**
   * SwipeSizzle mode adjustments
   * Standard compatibility scoring with relationship goal alignment
   */
  private static applySwipeSizzleAdjustments(baseScore: number, currentUser: any, candidate: any): number {
    let adjustment = 0;

    // Boost for complete profiles
    const completeness = this.calculateProfileCompleteness(candidate);
    if (completeness > 80) {
      adjustment += 5;
    } else if (completeness > 60) {
      adjustment += 2;
    }

    // Boost for relationship goal alignment
    if (currentUser.lookingFor === candidate.lookingFor) {
      adjustment += 6;
    }

    // Boost for verified users
    if (candidate.faceMatching === true) {
      adjustment += 4;
    }

    // Boost for active users
    const activityScore = this.calculateActivityScore(candidate);
    if (activityScore > 80) {
      adjustment += 3;
    }

    // Boost for users with shared interests
    if (currentUser.interests && candidate.interests) {
      const commonInterests = currentUser.interests.filter((interest: string) =>
        candidate.interests.includes(interest)
      );
      if (commonInterests.length >= 2) {
        adjustment += 3;
      }
    }

    return Math.min(adjustment, 15); // Cap adjustment at 15 points
  }

  /**
   * Calculate profile completeness score (0-100)
   */
  static calculateProfileCompleteness(user: any): number {
    const fields = ['name', 'bio', 'interests', 'profilePictures', 'hometown', 'job', 'education'];
    let completedFields = 0;

    fields.forEach((field) => {
      if (user[field]) {
        if (Array.isArray(user[field]) && user[field].length > 0) {
          completedFields++;
        } else if (typeof user[field] === 'string' && user[field].trim().length > 0) {
          completedFields++;
        }
      }
    });

    return (completedFields / fields.length) * 100;
  }

  /**
   * Calculate activity score based on last active time (0-100)
   */
  static calculateActivityScore(user: any): number {
    if (!user.lastActive) return 0;

    const now = new Date();
    const lastActive = new Date(user.lastActive);
    const hoursSinceActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);

    if (hoursSinceActive < 1) return 100;
    if (hoursSinceActive < 24) return 80;
    if (hoursSinceActive < 72) return 60;
    if (hoursSinceActive < 168) return 40;
    return 20;
  }

  /**
   * Calculate age from date of birth
   */
  static calculateAge(dateOfBirth: Date): number {
    if (!dateOfBirth) return 0;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  /**
   * Calculate distance between two coordinates (in km)
   */
  static calculateDistance(coords1: number[], coords2: number[]): number {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(coords2[1] - coords1[1]);
    const dLon = this.toRad(coords2[0] - coords1[0]);
    const lat1 = this.toRad(coords1[1]);
    const lat2 = this.toRad(coords2[1]);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Convert degrees to radians
   */
  private static toRad(value: number): number {
    return (value * Math.PI) / 180;
  }

  /**
   * Normalize score to 0-100 range
   */
  static normalizeScore(score: number): number {
    return Math.min(100, Math.max(0, Math.round(score)));
  }

  /**
   * Calculate weighted average of multiple scores
   */
  static calculateWeightedAverage(
    scores: Array<{ value: number; weight: number }>
  ): number {
    const totalWeight = scores.reduce((sum, item) => sum + item.weight, 0);
    if (totalWeight === 0) return 50;

    const weightedSum = scores.reduce((sum, item) => sum + item.value * item.weight, 0);
    return weightedSum / totalWeight;
  }
}

export default ScoringService;
