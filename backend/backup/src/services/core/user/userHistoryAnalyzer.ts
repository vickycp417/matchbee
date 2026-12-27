import mongoose from 'mongoose';
import User from '../../../models/User';
import Match from '../../../models/Match';
import { UserPreferenceProfile } from '../../../models/UserPreferenceProfile';

export interface SwipePattern {
  totalSwipes: number;
  likeRate: number;
  passRate: number;
  averageSessionLength: number;
  peakActivityHours: number[];
  swipeVelocity: number;
  consecutivePassThreshold: number;
}

export interface PreferencePattern {
  agePreferences: {
    preferredRange: { min: number; max: number };
    confidence: number;
    trend: 'stable' | 'increasing' | 'decreasing';
  };
  interestPreferences: {
    topInterests: { interest: string; affinity: number }[];
    diversityScore: number;
    consistencyScore: number;
  };
  lifestylePreferences: {
    preferences: { trait: string; value: string; strength: number }[];
    flexibilityScore: number;
  };
  physicalPreferences: {
    patterns: { trait: string; preference: any; confidence: number }[];
    consistencyScore: number;
  };
}

export interface BehavioralPattern {
  engagementPatterns: {
    averageViewTime: number;
    quickSwipeRate: number;
    thoughtfulSwipeRate: number;
    profileCompletionPreference: number;
  };
  temporalPatterns: {
    activeHours: number[];
    sessionFrequency: number;
    weekdayVsWeekendActivity: { weekday: number; weekend: number };
  };
  interactionPatterns: {
    chatInitiationRate: number;
    responseRate: number;
    conversationLength: number;
    meetupRate: number;
  };
}

export interface SuccessPattern {
  matchSuccessRate: number;
  chatSuccessRate: number;
  longTermEngagementRate: number;
  preferenceEvolution: {
    hasEvolved: boolean;
    evolutionDirection: string[];
    stabilityScore: number;
  };
}

export class UserHistoryAnalyzer {
  
  /**
   * Analyze comprehensive swipe patterns for preference learning
   */
  async analyzeSwipePatterns(userId: string, mode: string = 'swipeSizzle'): Promise<SwipePattern> {
    try {
      const swipeHistory = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      })
      .sort({ createdAt: -1 })
      .limit(500); // Analyze last 500 swipes

      if (swipeHistory.length === 0) {
        return this.getDefaultSwipePattern();
      }

      const totalSwipes = swipeHistory.length;
      const likes = swipeHistory.filter(swipe => swipe.swipeType === 'like').length;
      const passes = swipeHistory.filter(swipe => swipe.swipeType === 'pass').length;

      const likeRate = (likes / totalSwipes) * 100;
      const passRate = (passes / totalSwipes) * 100;

      // Calculate session patterns
      const sessionData = this.analyzeSessionPatterns(swipeHistory);
      const peakActivityHours = this.calculatePeakActivityHours(swipeHistory);
      const swipeVelocity = this.calculateSwipeVelocity(swipeHistory);

      // Analyze consecutive pass patterns for fatigue detection
      const consecutivePassThreshold = this.analyzeConsecutivePassPatterns(swipeHistory);

      return {
        totalSwipes,
        likeRate,
        passRate,
        averageSessionLength: sessionData.averageSessionLength,
        peakActivityHours,
        swipeVelocity,
        consecutivePassThreshold
      };
    } catch (error) {
      console.error('Error analyzing swipe patterns:', error);
      return this.getDefaultSwipePattern();
    }
  }

  /**
   * Extract preference patterns from historical match data
   */
  async extractPreferencePatterns(userId: string, mode: string = 'swipeSizzle'): Promise<PreferencePattern> {
    try {
      const swipeHistory = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      })
      .populate('targetUserId')
      .sort({ createdAt: -1 })
      .limit(200);

      if (swipeHistory.length < 10) {
        return this.getDefaultPreferencePattern();
      }

      const likedProfiles = swipeHistory
        .filter(swipe => swipe.swipeType === 'like')
        .map(swipe => swipe.targetUserId as any);

      const passedProfiles = swipeHistory
        .filter(swipe => swipe.swipeType === 'pass')
        .map(swipe => swipe.targetUserId as any);

      // Analyze age preferences
      const agePreferences = this.analyzeAgePreferencePatterns(likedProfiles, passedProfiles);

      // Analyze interest preferences
      const interestPreferences = this.analyzeInterestPreferencePatterns(likedProfiles, passedProfiles);

      // Analyze lifestyle preferences
      const lifestylePreferences = this.analyzeLifestylePreferencePatterns(likedProfiles, passedProfiles);

      // Analyze physical preferences
      const physicalPreferences = this.analyzePhysicalPreferencePatterns(likedProfiles, passedProfiles);

      return {
        agePreferences,
        interestPreferences,
        lifestylePreferences,
        physicalPreferences
      };
    } catch (error) {
      console.error('Error extracting preference patterns:', error);
      return this.getDefaultPreferencePattern();
    }
  }

  /**
   * Analyze behavioral patterns beyond fatigue detection
   */
  async analyzeBehavioralPatterns(userId: string, mode: string = 'swipeSizzle'): Promise<BehavioralPattern> {
    try {
      const swipeHistory = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      })
      .sort({ createdAt: -1 })
      .limit(300);

      // Analyze engagement patterns
      const engagementPatterns = await this.analyzeEngagementPatterns(userId, swipeHistory);

      // Analyze temporal patterns
      const temporalPatterns = this.analyzeTemporalPatterns(swipeHistory);

      // Analyze interaction patterns
      const interactionPatterns = await this.analyzeInteractionPatterns(userId, mode);

      return {
        engagementPatterns,
        temporalPatterns,
        interactionPatterns
      };
    } catch (error) {
      console.error('Error analyzing behavioral patterns:', error);
      return this.getDefaultBehavioralPattern();
    }
  }

  /**
   * Analyze success patterns and preference evolution
   */
  async analyzeSuccessPatterns(userId: string, mode: string = 'swipeSizzle'): Promise<SuccessPattern> {
    try {
      // Get match success data
      const matches = await Match.find({
        $or: [
          { userId: new mongoose.Types.ObjectId(userId), isMatch: true },
          { targetUserId: new mongoose.Types.ObjectId(userId), isMatch: true }
        ],
        mode: mode
      }).sort({ createdAt: -1 });

      const totalSwipes = await Match.countDocuments({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      });

      const matchSuccessRate = totalSwipes > 0 ? (matches.length / totalSwipes) * 100 : 0;

      // Analyze chat success (would need chat data - placeholder for now)
      const chatSuccessRate = await this.analyzeChatSuccessRate(userId, matches);

      // Analyze long-term engagement
      const longTermEngagementRate = await this.analyzeLongTermEngagement(userId, matches);

      // Analyze preference evolution
      const preferenceEvolution = await this.analyzePreferenceEvolution(userId, mode);

      return {
        matchSuccessRate,
        chatSuccessRate,
        longTermEngagementRate,
        preferenceEvolution
      };
    } catch (error) {
      console.error('Error analyzing success patterns:', error);
      return this.getDefaultSuccessPattern();
    }
  }

  /**
   * Update user preference profile with analyzed patterns
   */
  async updateUserPreferenceProfile(
    userId: string, 
    mode: string,
    patterns: {
      swipePattern: SwipePattern;
      preferencePattern: PreferencePattern;
      behavioralPattern: BehavioralPattern;
      successPattern: SuccessPattern;
    }
  ): Promise<void> {
    try {
      const { swipePattern, preferencePattern, behavioralPattern, successPattern } = patterns;

      // Find or create user preference profile
      let userProfile = await UserPreferenceProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode as any
      });

      if (!userProfile) {
        userProfile = new UserPreferenceProfile({
          userId: new mongoose.Types.ObjectId(userId),
          mode: mode as any,
          learnedPreferences: {
            agePreference: { min: 18, max: 35, confidence: 0 },
            interestPreferences: [],
            lifestylePreferences: [],
            physicalPreferences: []
          },
          behaviorPatterns: {
            swipeVelocity: 0,
            peakActivityHours: [],
            averageViewDuration: 0,
            chatInitiationRate: 0
          },
          successMetrics: {
            matchRate: 0,
            chatRate: 0,
            meetupRate: 0,
            longTermSuccessRate: 0
          },
          lastUpdated: new Date(),
          confidenceScore: 0
        });
      }

      // Update learned preferences
      userProfile.learnedPreferences.agePreference = {
        min: preferencePattern.agePreferences.preferredRange.min,
        max: preferencePattern.agePreferences.preferredRange.max,
        confidence: preferencePattern.agePreferences.confidence
      };

      userProfile.learnedPreferences.interestPreferences = preferencePattern.interestPreferences.topInterests.map(
        interest => ({
          interest: interest.interest,
          weight: interest.affinity
        })
      );

      userProfile.learnedPreferences.lifestylePreferences = preferencePattern.lifestylePreferences.preferences.map(
        pref => ({
          trait: pref.trait,
          preference: pref.value,
          weight: pref.strength
        })
      );

      // Update behavior patterns
      userProfile.behaviorPatterns = {
        swipeVelocity: swipePattern.swipeVelocity,
        peakActivityHours: swipePattern.peakActivityHours,
        averageViewDuration: behavioralPattern.engagementPatterns.averageViewTime,
        chatInitiationRate: behavioralPattern.interactionPatterns.chatInitiationRate
      };

      // Update success metrics
      userProfile.successMetrics = {
        matchRate: successPattern.matchSuccessRate,
        chatRate: successPattern.chatSuccessRate,
        meetupRate: behavioralPattern.interactionPatterns.meetupRate,
        longTermSuccessRate: successPattern.longTermEngagementRate
      };

      // Calculate confidence score based on data quality and consistency
      userProfile.confidenceScore = this.calculateConfidenceScore(
        swipePattern,
        preferencePattern,
        behavioralPattern,
        successPattern
      );

      userProfile.lastUpdated = new Date();
      await userProfile.save();

    } catch (error) {
      console.error('Error updating user preference profile:', error);
    }
  }

  // Private helper methods

  private analyzeSessionPatterns(swipeHistory: any[]): { averageSessionLength: number } {
    if (swipeHistory.length === 0) return { averageSessionLength: 0 };

    // Group swipes by sessions (swipes within 30 minutes of each other)
    const sessions: any[][] = [];
    let currentSession: any[] = [];
    const sessionGapMinutes = 30;

    swipeHistory.forEach((swipe, index) => {
      if (index === 0) {
        currentSession = [swipe];
      } else {
        const timeDiff = (new Date(swipeHistory[index - 1].createdAt).getTime() - 
                         new Date(swipe.createdAt).getTime()) / (1000 * 60);
        
        if (timeDiff <= sessionGapMinutes) {
          currentSession.push(swipe);
        } else {
          sessions.push([...currentSession]);
          currentSession = [swipe];
        }
      }
    });

    if (currentSession.length > 0) {
      sessions.push(currentSession);
    }

    const averageSessionLength = sessions.length > 0 ? 
      sessions.reduce((sum, session) => sum + session.length, 0) / sessions.length : 0;

    return { averageSessionLength };
  }

  private calculatePeakActivityHours(swipeHistory: any[]): number[] {
    const hourCounts: Record<number, number> = {};

    swipeHistory.forEach(swipe => {
      const hour = new Date(swipe.createdAt).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    // Find hours with above-average activity
    const totalSwipes = swipeHistory.length;
    const averagePerHour = totalSwipes / 24;

    return Object.entries(hourCounts)
      .filter(([_, count]) => count > averagePerHour * 1.5)
      .map(([hour, _]) => parseInt(hour))
      .sort((a, b) => a - b);
  }

  private calculateSwipeVelocity(swipeHistory: any[]): number {
    if (swipeHistory.length < 2) return 0;

    const timeSpan = new Date(swipeHistory[0].createdAt).getTime() - 
                    new Date(swipeHistory[swipeHistory.length - 1].createdAt).getTime();
    
    const hours = timeSpan / (1000 * 60 * 60);
    return hours > 0 ? swipeHistory.length / hours : 0;
  }

  private analyzeConsecutivePassPatterns(swipeHistory: any[]): number {
    let maxConsecutivePasses = 0;
    let currentConsecutivePasses = 0;

    swipeHistory.forEach(swipe => {
      if (swipe.swipeType === 'pass') {
        currentConsecutivePasses++;
        maxConsecutivePasses = Math.max(maxConsecutivePasses, currentConsecutivePasses);
      } else {
        currentConsecutivePasses = 0;
      }
    });

    // Return a threshold based on user's pattern (default to 10 if no clear pattern)
    return Math.max(10, Math.floor(maxConsecutivePasses * 0.8));
  }

  private analyzeAgePreferencePatterns(
    likedProfiles: any[], 
    passedProfiles: any[]
  ): PreferencePattern['agePreferences'] {
    const likedAges = likedProfiles
      .map(profile => this.calculateAge(profile.dateOfBirth))
      .filter(age => age > 0);

    if (likedAges.length === 0) {
      return {
        preferredRange: { min: 18, max: 35 },
        confidence: 0,
        trend: 'stable'
      };
    }

    const minAge = Math.min(...likedAges);
    const maxAge = Math.max(...likedAges);
    const avgAge = likedAges.reduce((sum, age) => sum + age, 0) / likedAges.length;

    // Calculate confidence based on consistency
    const ageVariance = likedAges.reduce((sum, age) => sum + Math.pow(age - avgAge, 2), 0) / likedAges.length;
    const confidence = Math.max(0, Math.min(1, 1 - (ageVariance / 100)));

    // Analyze trend (simplified - could be enhanced with time-series analysis)
    const trend = this.analyzeAgeTrend(likedProfiles);

    return {
      preferredRange: { min: minAge, max: maxAge },
      confidence,
      trend
    };
  }

  private analyzeInterestPreferencePatterns(
    likedProfiles: any[], 
    passedProfiles: any[]
  ): PreferencePattern['interestPreferences'] {
    const interestAffinities: Record<string, { liked: number; passed: number }> = {};

    // Count interests in liked profiles
    likedProfiles.forEach(profile => {
      if (profile.interests) {
        profile.interests.forEach((interest: string) => {
          if (!interestAffinities[interest]) {
            interestAffinities[interest] = { liked: 0, passed: 0 };
          }
          interestAffinities[interest].liked++;
        });
      }
    });

    // Count interests in passed profiles
    passedProfiles.forEach(profile => {
      if (profile.interests) {
        profile.interests.forEach((interest: string) => {
          if (!interestAffinities[interest]) {
            interestAffinities[interest] = { liked: 0, passed: 0 };
          }
          interestAffinities[interest].passed++;
        });
      }
    });

    // Calculate affinity scores
    const topInterests = Object.entries(interestAffinities)
      .map(([interest, counts]) => {
        const total = counts.liked + counts.passed;
        const affinity = total > 0 ? (counts.liked / total) * 100 : 50;
        return { interest, affinity };
      })
      .filter(item => item.affinity > 60)
      .sort((a, b) => b.affinity - a.affinity)
      .slice(0, 10);

    // Calculate diversity score
    const uniqueInterests = Object.keys(interestAffinities).length;
    const diversityScore = Math.min(100, uniqueInterests * 5);

    // Calculate consistency score
    const consistencyScore = topInterests.length > 0 ? 
      topInterests.reduce((sum, item) => sum + item.affinity, 0) / topInterests.length : 0;

    return {
      topInterests,
      diversityScore,
      consistencyScore
    };
  }

  private analyzeLifestylePreferencePatterns(
    likedProfiles: any[], 
    passedProfiles: any[]
  ): PreferencePattern['lifestylePreferences'] {
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'lookingFor', 'kids', 'religion'];
    const preferences: { trait: string; value: string; strength: number }[] = [];

    lifestyleFields.forEach(trait => {
      const valueCounts: Record<string, { liked: number; passed: number }> = {};

      // Count values in liked profiles
      likedProfiles.forEach(profile => {
        const value = profile[trait];
        if (value) {
          if (!valueCounts[value]) {
            valueCounts[value] = { liked: 0, passed: 0 };
          }
          valueCounts[value].liked++;
        }
      });

      // Count values in passed profiles
      passedProfiles.forEach(profile => {
        const value = profile[trait];
        if (value) {
          if (!valueCounts[value]) {
            valueCounts[value] = { liked: 0, passed: 0 };
          }
          valueCounts[value].passed++;
        }
      });

      // Find strongest preference for this trait
      const bestPreference = Object.entries(valueCounts)
        .map(([value, counts]) => {
          const total = counts.liked + counts.passed;
          const strength = total > 0 ? (counts.liked / total) * 100 : 50;
          return { trait, value, strength };
        })
        .filter(item => item.strength > 60)
        .sort((a, b) => b.strength - a.strength)[0];

      if (bestPreference) {
        preferences.push(bestPreference);
      }
    });

    // Calculate flexibility score
    const flexibilityScore = preferences.length > 0 ? 
      100 - (preferences.reduce((sum, pref) => sum + pref.strength, 0) / preferences.length) : 50;

    return {
      preferences,
      flexibilityScore
    };
  }

  private analyzePhysicalPreferencePatterns(
    likedProfiles: any[], 
    passedProfiles: any[]
  ): PreferencePattern['physicalPreferences'] {
    // Placeholder for physical preference analysis
    // This could be enhanced with more sophisticated analysis of height, weight, facial features, etc.
    
    return {
      patterns: [],
      consistencyScore: 50
    };
  }

  private async analyzeEngagementPatterns(
    userId: string, 
    swipeHistory: any[]
  ): Promise<BehavioralPattern['engagementPatterns']> {
    // Analyze view duration patterns (would need additional data tracking)
    const averageViewTime = 5; // Placeholder - would need actual view time data

    // Calculate quick vs thoughtful swipe rates
    const quickSwipes = swipeHistory.filter(swipe => {
      // Placeholder logic - would need actual timing data
      return false; // Quick swipes (< 3 seconds)
    }).length;

    const quickSwipeRate = swipeHistory.length > 0 ? (quickSwipes / swipeHistory.length) * 100 : 0;
    const thoughtfulSwipeRate = 100 - quickSwipeRate;

    // Analyze profile completion preference
    const profileCompletionPreference = await this.analyzeProfileCompletionPreference(userId, swipeHistory);

    return {
      averageViewTime,
      quickSwipeRate,
      thoughtfulSwipeRate,
      profileCompletionPreference
    };
  }

  private analyzeTemporalPatterns(swipeHistory: any[]): BehavioralPattern['temporalPatterns'] {
    const activeHours = this.calculatePeakActivityHours(swipeHistory);
    
    // Calculate session frequency (sessions per week)
    const sessionFrequency = this.calculateSessionFrequency(swipeHistory);

    // Analyze weekday vs weekend activity
    const weekdayVsWeekendActivity = this.analyzeWeekdayVsWeekendActivity(swipeHistory);

    return {
      activeHours,
      sessionFrequency,
      weekdayVsWeekendActivity
    };
  }

  private async analyzeInteractionPatterns(
    userId: string, 
    mode: string
  ): Promise<BehavioralPattern['interactionPatterns']> {
    // These would need additional data from chat/messaging system
    // Placeholder values for now
    
    return {
      chatInitiationRate: 50,
      responseRate: 70,
      conversationLength: 10,
      meetupRate: 5
    };
  }

  private async analyzeChatSuccessRate(userId: string, matches: any[]): Promise<number> {
    // Placeholder - would need chat data integration
    return matches.length > 0 ? 60 : 0;
  }

  private async analyzeLongTermEngagement(userId: string, matches: any[]): Promise<number> {
    // Placeholder - would need long-term engagement tracking
    return matches.length > 0 ? 30 : 0;
  }

  private async analyzePreferenceEvolution(
    userId: string, 
    mode: string
  ): Promise<SuccessPattern['preferenceEvolution']> {
    // Placeholder for preference evolution analysis
    // This would compare preferences over time periods
    
    return {
      hasEvolved: false,
      evolutionDirection: [],
      stabilityScore: 80
    };
  }

  // Helper methods
  private calculateAge(dateOfBirth: Date): number {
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

  private analyzeAgeTrend(likedProfiles: any[]): 'stable' | 'increasing' | 'decreasing' {
    // Simplified trend analysis - could be enhanced with time-series analysis
    return 'stable';
  }

  private async analyzeProfileCompletionPreference(
    userId: string, 
    swipeHistory: any[]
  ): Promise<number> {
    // Analyze if user prefers complete profiles
    // Placeholder logic
    return 70;
  }

  private calculateSessionFrequency(swipeHistory: any[]): number {
    // Calculate average sessions per week
    if (swipeHistory.length === 0) return 0;

    const timeSpan = new Date(swipeHistory[0].createdAt).getTime() - 
                    new Date(swipeHistory[swipeHistory.length - 1].createdAt).getTime();
    
    const weeks = timeSpan / (1000 * 60 * 60 * 24 * 7);
    const sessions = this.analyzeSessionPatterns(swipeHistory);
    
    return weeks > 0 ? sessions.averageSessionLength / weeks : 0;
  }

  private analyzeWeekdayVsWeekendActivity(swipeHistory: any[]): { weekday: number; weekend: number } {
    let weekdaySwipes = 0;
    let weekendSwipes = 0;

    swipeHistory.forEach(swipe => {
      const dayOfWeek = new Date(swipe.createdAt).getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) { // Sunday or Saturday
        weekendSwipes++;
      } else {
        weekdaySwipes++;
      }
    });

    const total = weekdaySwipes + weekendSwipes;
    return {
      weekday: total > 0 ? (weekdaySwipes / total) * 100 : 0,
      weekend: total > 0 ? (weekendSwipes / total) * 100 : 0
    };
  }

  private calculateConfidenceScore(
    swipePattern: SwipePattern,
    preferencePattern: PreferencePattern,
    behavioralPattern: BehavioralPattern,
    successPattern: SuccessPattern
  ): number {
    let score = 0;
    let factors = 0;

    // Data quantity factor
    if (swipePattern.totalSwipes > 0) {
      score += Math.min(30, swipePattern.totalSwipes / 10); // Up to 30 points
      factors++;
    }

    // Preference consistency factor
    if (preferencePattern.interestPreferences.consistencyScore > 0) {
      score += preferencePattern.interestPreferences.consistencyScore * 0.3;
      factors++;
    }

    // Success rate factor
    if (successPattern.matchSuccessRate > 0) {
      score += successPattern.matchSuccessRate * 0.4;
      factors++;
    }

    return factors > 0 ? Math.min(1, score / 100) : 0;
  }

  // Default patterns for when insufficient data is available
  private getDefaultSwipePattern(): SwipePattern {
    return {
      totalSwipes: 0,
      likeRate: 50,
      passRate: 50,
      averageSessionLength: 0,
      peakActivityHours: [],
      swipeVelocity: 0,
      consecutivePassThreshold: 10
    };
  }

  private getDefaultPreferencePattern(): PreferencePattern {
    return {
      agePreferences: {
        preferredRange: { min: 18, max: 35 },
        confidence: 0,
        trend: 'stable'
      },
      interestPreferences: {
        topInterests: [],
        diversityScore: 0,
        consistencyScore: 0
      },
      lifestylePreferences: {
        preferences: [],
        flexibilityScore: 50
      },
      physicalPreferences: {
        patterns: [],
        consistencyScore: 50
      }
    };
  }

  private getDefaultBehavioralPattern(): BehavioralPattern {
    return {
      engagementPatterns: {
        averageViewTime: 5,
        quickSwipeRate: 50,
        thoughtfulSwipeRate: 50,
        profileCompletionPreference: 50
      },
      temporalPatterns: {
        activeHours: [],
        sessionFrequency: 0,
        weekdayVsWeekendActivity: { weekday: 50, weekend: 50 }
      },
      interactionPatterns: {
        chatInitiationRate: 50,
        responseRate: 50,
        conversationLength: 5,
        meetupRate: 10
      }
    };
  }

  private getDefaultSuccessPattern(): SuccessPattern {
    return {
      matchSuccessRate: 0,
      chatSuccessRate: 0,
      longTermEngagementRate: 0,
      preferenceEvolution: {
        hasEvolved: false,
        evolutionDirection: [],
        stabilityScore: 50
      }
    };
  }
}