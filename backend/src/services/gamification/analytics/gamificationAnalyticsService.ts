import { BaseGamificationService } from '../core/baseService';
import UserGamification from '../../../models/UserGamification';
import PointTransaction from '../../../models/PointTransaction';
import UserChallenge from '../../../models/UserChallenge';
import DailyQuiz from '../../../models/DailyQuiz';

/**
 * Gamification Analytics Service
 * Tracks and analyzes gamification system performance and user engagement
 */
export class GamificationAnalyticsService extends BaseGamificationService {
  
  constructor() {
    super('GamificationAnalyticsService');
  }

  protected async onInitialize(): Promise<void> {
    this.log('info', 'Initializing GamificationAnalyticsService');
  }

  /**
   * Track gamification event
   */
  async trackEvent(
    userId: string,
    eventType: string,
    eventData: any,
    metadata?: any
  ): Promise<void> {
    try {
      // For now, just log the event
      // In a production system, this would send to analytics service like Mixpanel, Amplitude, etc.
      this.log('info', `Gamification Event: ${eventType}`, {
        userId,
        eventData,
        metadata,
        timestamp: new Date().toISOString()
      });

      // Could also store in database for internal analytics
      // await GamificationEvent.create({
      //   userId,
      //   eventType,
      //   eventData,
      //   metadata,
      //   timestamp: new Date()
      // });

    } catch (error) {
      this.log('error', `Failed to track gamification event: ${error}`);
    }
  }

  /**
   * Get user engagement metrics
   */
  async getUserEngagementMetrics(userId: string): Promise<{
    totalPointsEarned: number;
    totalPointsSpent: number;
    currentStreak: number;
    challengesCompleted: number;
    quizzesAnswered: number;
    averageDailyPoints: number;
    engagementScore: number;
  }> {
    try {
      const gamificationProfile = await UserGamification.findOne({ userId });
      
      if (!gamificationProfile) {
        return {
          totalPointsEarned: 0,
          totalPointsSpent: 0,
          currentStreak: 0,
          challengesCompleted: 0,
          quizzesAnswered: 0,
          averageDailyPoints: 0,
          engagementScore: 0
        };
      }

      // Calculate engagement score based on various factors
      const engagementScore = this.calculateEngagementScore(gamificationProfile);

      return {
        totalPointsEarned: gamificationProfile.points.lifetime,
        totalPointsSpent: gamificationProfile.points.spent,
        currentStreak: Math.max(
          gamificationProfile.streaks.login.current,
          gamificationProfile.streaks.challenges.current,
          gamificationProfile.streaks.quiz.current
        ),
        challengesCompleted: gamificationProfile.statistics.totalChallengesCompleted,
        quizzesAnswered: gamificationProfile.statistics.totalQuizzesAnswered,
        averageDailyPoints: gamificationProfile.statistics.averageDailyPoints,
        engagementScore
      };

    } catch (error) {
      this.log('error', `Failed to get user engagement metrics: ${error}`);
      throw error;
    }
  }

  /**
   * Get system-wide gamification metrics
   */
  async getSystemMetrics(days: number = 7): Promise<{
    totalActiveUsers: number;
    totalPointsAwarded: number;
    totalPointsSpent: number;
    averageUserPoints: number;
    challengeCompletionRate: number;
    quizParticipationRate: number;
    swipePurchaseRate: number;
    topPerformers: Array<{
      userId: string;
      points: number;
      streaks: number;
    }>;
  }> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Get active users (users who earned points in the last N days)
      const activeUsers = await UserGamification.find({
        'points.lastEarned': { $gte: startDate }
      });

      // Calculate metrics
      const totalActiveUsers = activeUsers.length;
      const totalPointsAwarded = activeUsers.reduce((sum, user) => sum + user.points.lifetime, 0);
      const totalPointsSpent = activeUsers.reduce((sum, user) => sum + user.points.spent, 0);
      const averageUserPoints = totalActiveUsers > 0 ? totalPointsAwarded / totalActiveUsers : 0;

      // Get challenge completion rate
      const totalChallenges = await UserChallenge.countDocuments({
        createdAt: { $gte: startDate }
      });
      const completedChallenges = await UserChallenge.countDocuments({
        status: 'completed',
        completedAt: { $gte: startDate }
      });
      const challengeCompletionRate = totalChallenges > 0 ? (completedChallenges / totalChallenges) * 100 : 0;

      // Get quiz participation rate
      const totalQuizzes = await DailyQuiz.countDocuments({
        createdAt: { $gte: startDate }
      });
      const answeredQuizzes = await DailyQuiz.countDocuments({
        status: 'answered',
        answeredAt: { $gte: startDate }
      });
      const quizParticipationRate = totalQuizzes > 0 ? (answeredQuizzes / totalQuizzes) * 100 : 0;

      // Calculate swipe purchase rate
      const swipePurchases = await PointTransaction.countDocuments({
        reason: 'swipe_purchase',
        timestamp: { $gte: startDate }
      });
      const swipePurchaseRate = totalActiveUsers > 0 ? (swipePurchases / totalActiveUsers) * 100 : 0;

      // Get top performers
      const topPerformers = activeUsers
        .map(user => ({
          userId: user.userId.toString(),
          points: user.points.lifetime,
          streaks: Math.max(
            user.streaks.login.current,
            user.streaks.challenges.current,
            user.streaks.quiz.current
          )
        }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 10);

      return {
        totalActiveUsers,
        totalPointsAwarded,
        totalPointsSpent,
        averageUserPoints,
        challengeCompletionRate,
        quizParticipationRate,
        swipePurchaseRate,
        topPerformers
      };

    } catch (error) {
      this.log('error', `Failed to get system metrics: ${error}`);
      throw error;
    }
  }

  /**
   * Get point economy health metrics
   */
  async getEconomyHealthMetrics(): Promise<{
    totalPointsInCirculation: number;
    averageUserBalance: number;
    pointsAtMaxLimit: number;
    pointInflationRate: number;
    swipeToPointRatio: number;
    economyHealth: 'healthy' | 'inflated' | 'deflated';
  }> {
    try {
      const allUsers = await UserGamification.find({}, {
        'points.current': 1,
        'points.lifetime': 1,
        'points.spent': 1,
        'swipes.totalPurchased': 1
      });

      const totalPointsInCirculation = allUsers.reduce((sum, user) => sum + user.points.current, 0);
      const averageUserBalance = allUsers.length > 0 ? totalPointsInCirculation / allUsers.length : 0;
      const pointsAtMaxLimit = allUsers.filter(user => user.points.current >= 1000).length;

      // Calculate point inflation rate (simplified)
      const totalPointsEarned = allUsers.reduce((sum, user) => sum + user.points.lifetime, 0);
      const totalPointsSpent = allUsers.reduce((sum, user) => sum + user.points.spent, 0);
      const pointInflationRate = totalPointsEarned > 0 ? ((totalPointsEarned - totalPointsSpent) / totalPointsEarned) * 100 : 0;

      // Calculate swipe to point ratio
      const totalSwipesPurchased = allUsers.reduce((sum, user) => sum + user.swipes.totalPurchased, 0);
      const swipeToPointRatio = totalPointsSpent > 0 ? totalSwipesPurchased / (totalPointsSpent / 10) : 0;

      // Determine economy health
      let economyHealth: 'healthy' | 'inflated' | 'deflated' = 'healthy';
      if (pointInflationRate > 70) {
        economyHealth = 'inflated';
      } else if (pointInflationRate < 30) {
        economyHealth = 'deflated';
      }

      return {
        totalPointsInCirculation,
        averageUserBalance,
        pointsAtMaxLimit,
        pointInflationRate,
        swipeToPointRatio,
        economyHealth
      };

    } catch (error) {
      this.log('error', `Failed to get economy health metrics: ${error}`);
      throw error;
    }
  }

  /**
   * Track user behavior patterns
   */
  async trackUserBehavior(
    userId: string,
    action: string,
    context: any
  ): Promise<void> {
    try {
      await this.trackEvent(userId, 'user_behavior', {
        action,
        context,
        timestamp: new Date().toISOString()
      });

      // Could implement more sophisticated behavior tracking here
      // such as identifying patterns, predicting churn, etc.

    } catch (error) {
      this.log('error', `Failed to track user behavior: ${error}`);
    }
  }

  /**
   * Generate gamification report for admin dashboard
   */
  async generateGamificationReport(days: number = 30): Promise<{
    summary: any;
    userEngagement: any;
    economyHealth: any;
    recommendations: string[];
  }> {
    try {
      const [systemMetrics, economyHealth] = await Promise.all([
        this.getSystemMetrics(days),
        this.getEconomyHealthMetrics()
      ]);

      const recommendations = this.generateRecommendations(systemMetrics, economyHealth);

      return {
        summary: {
          reportPeriod: `${days} days`,
          generatedAt: new Date().toISOString(),
          totalActiveUsers: systemMetrics.totalActiveUsers,
          totalPointsAwarded: systemMetrics.totalPointsAwarded,
          economyStatus: economyHealth.economyHealth
        },
        userEngagement: {
          challengeCompletionRate: systemMetrics.challengeCompletionRate,
          quizParticipationRate: systemMetrics.quizParticipationRate,
          swipePurchaseRate: systemMetrics.swipePurchaseRate,
          topPerformers: systemMetrics.topPerformers
        },
        economyHealth: {
          totalPointsInCirculation: economyHealth.totalPointsInCirculation,
          averageUserBalance: economyHealth.averageUserBalance,
          pointInflationRate: economyHealth.pointInflationRate,
          economyStatus: economyHealth.economyHealth
        },
        recommendations
      };

    } catch (error) {
      this.log('error', `Failed to generate gamification report: ${error}`);
      throw error;
    }
  }

  /**
   * Calculate user engagement score
   */
  private calculateEngagementScore(profile: any): number {
    let score = 0;

    // Points activity (0-30 points)
    const pointsRatio = Math.min(profile.points.lifetime / 1000, 1);
    score += pointsRatio * 30;

    // Streak activity (0-25 points)
    const maxStreak = Math.max(
      profile.streaks.login.current,
      profile.streaks.challenges.current,
      profile.streaks.quiz.current
    );
    const streakRatio = Math.min(maxStreak / 30, 1);
    score += streakRatio * 25;

    // Challenge completion (0-25 points)
    const challengeRatio = Math.min(profile.statistics.totalChallengesCompleted / 50, 1);
    score += challengeRatio * 25;

    // Quiz participation (0-20 points)
    const quizRatio = Math.min(profile.statistics.totalQuizzesAnswered / 30, 1);
    score += quizRatio * 20;

    return Math.round(score);
  }

  /**
   * Generate recommendations based on metrics
   */
  private generateRecommendations(systemMetrics: any, economyHealth: any): string[] {
    const recommendations: string[] = [];

    if (systemMetrics.challengeCompletionRate < 50) {
      recommendations.push('Consider reducing challenge difficulty or increasing rewards to improve completion rates');
    }

    if (systemMetrics.quizParticipationRate < 40) {
      recommendations.push('Quiz participation is low - consider adding more engaging questions or better rewards');
    }

    if (economyHealth.economyHealth === 'inflated') {
      recommendations.push('Point inflation is high - consider reducing point rewards or adding more spending opportunities');
    }

    if (economyHealth.economyHealth === 'deflated') {
      recommendations.push('Point circulation is low - consider increasing rewards or reducing spending costs');
    }

    if (economyHealth.pointsAtMaxLimit > systemMetrics.totalActiveUsers * 0.1) {
      recommendations.push('Many users are at the point limit - consider adding premium spending options');
    }

    if (systemMetrics.swipePurchaseRate < 10) {
      recommendations.push('Swipe purchase rate is low - consider adjusting point costs or improving swipe value proposition');
    }

    return recommendations;
  }
}

// Export singleton instance
export const gamificationAnalyticsService = new GamificationAnalyticsService();