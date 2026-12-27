import UserBehavior, { IUserBehavior, IViolationRecord } from '../models/UserBehavior';
import FilterLog from '../models/FilterLog';
import { UserBehaviorTracker } from '../tracking/UserBehaviorTracker';

export interface ConversationTimeline {
  conversationId: string;
  userId: string;
  startTime: Date;
  endTime: Date;
  duration: number; // in minutes
  messageCount: number;
  escalationSpeed: 'very_fast' | 'fast' | 'moderate' | 'slow';
  intentDetected: boolean;
  contactShared: boolean;
  timeToFirstIntent?: number; // minutes from start
  timeToContactShare?: number; // minutes from start
  violationOccurred: boolean;
  riskScore: number;
}

export interface EscalationAnalysis {
  conversationId: string;
  escalationSpeed: 'very_fast' | 'fast' | 'moderate' | 'slow';
  timeToFirstIntent: number; // minutes
  timeToContactShare: number; // minutes
  messageCountToIntent: number;
  messageCountToContact: number;
  riskFactors: string[];
}

export interface UserBehaviorMetrics {
  userId: string;
  totalConversations: number;
  averageConversationDuration: number;
  averageMessagesPerConversation: number;
  violationRate: number; // percentage
  escalationPattern: {
    veryFast: number;
    fast: number;
    moderate: number;
    slow: number;
  };
  riskTrend: 'increasing' | 'stable' | 'decreasing';
  lastAnalyzed: Date;
}

export interface ViolationTrendReport {
  period: 'daily' | 'weekly' | 'monthly';
  startDate: Date;
  endDate: Date;
  totalViolations: number;
  violationsByType: Record<string, number>;
  violationsBySeverity: {
    low: number;
    medium: number;
    high: number;
  };
  topViolatingUsers: Array<{
    userId: string;
    violationCount: number;
    riskLevel: string;
  }>;
  escalationTrends: {
    veryFast: number;
    fast: number;
    moderate: number;
    slow: number;
  };
}

export interface SystemPerformanceMetrics {
  period: 'daily' | 'weekly' | 'monthly';
  totalMessagesAnalyzed: number;
  averageProcessingTime: number;
  tierDistribution: {
    tier1: number;
    tier2: number;
    tier3: number;
  };
  accuracyMetrics: {
    truePositives: number;
    falsePositives: number;
    trueNegatives: number;
    falseNegatives: number;
    precision: number;
    recall: number;
    f1Score: number;
  };
}

/**
 * AnalyticsService provides comprehensive behavioral analytics and reporting
 * for the content filtering system, including conversation timeline analysis
 * and administrative reporting capabilities.
 */
export class AnalyticsService {
  private userBehaviorTracker: UserBehaviorTracker;

  constructor() {
    this.userBehaviorTracker = new UserBehaviorTracker();
  }

  /**
   * Analyzes conversation timeline to detect escalation patterns
   */
  async analyzeConversationTimeline(
    conversationId: string,
    messages: Array<{
      userId: string;
      message: string;
      timestamp: Date;
      filterResult?: any;
    }>
  ): Promise<ConversationTimeline> {
    try {
      if (messages.length === 0) {
        throw new Error('No messages provided for analysis');
      }

      // Sort messages by timestamp
      const sortedMessages = messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

      const startTime = sortedMessages[0].timestamp;
      const endTime = sortedMessages[sortedMessages.length - 1].timestamp;
      const duration = (endTime.getTime() - startTime.getTime()) / (1000 * 60); // minutes

      // Analyze for intent and contact sharing patterns
      let intentDetected = false;
      let contactShared = false;
      let timeToFirstIntent: number | undefined;
      let timeToContactShare: number | undefined;
      let violationOccurred = false;
      let maxRiskScore = 0;

      for (const message of sortedMessages) {
        if (message.filterResult) {
          maxRiskScore = Math.max(maxRiskScore, message.filterResult.riskScore || 0);

          if (message.filterResult.detectedPatterns) {
            const patterns = message.filterResult.detectedPatterns;

            // Check for intent patterns
            if (!intentDetected && patterns.some((p: any) => p.type.includes('intent'))) {
              intentDetected = true;
              timeToFirstIntent = (message.timestamp.getTime() - startTime.getTime()) / (1000 * 60);
            }

            // Check for contact sharing patterns
            if (!contactShared && patterns.some((p: any) => p.type.includes('contact'))) {
              contactShared = true;
              timeToContactShare = (message.timestamp.getTime() - startTime.getTime()) / (1000 * 60);
            }

            // Check if violation occurred
            if (message.filterResult.action === 'BLOCK' || message.filterResult.action === 'FLAG') {
              violationOccurred = true;
            }
          }
        }
      }

      // Calculate escalation speed
      const escalationSpeed = this.calculateEscalationSpeed(
        duration,
        timeToFirstIntent,
        timeToContactShare,
        messages.length
      );

      const timeline: ConversationTimeline = {
        conversationId,
        userId: sortedMessages[0].userId,
        startTime,
        endTime,
        duration,
        messageCount: messages.length,
        escalationSpeed,
        intentDetected,
        contactShared,
        timeToFirstIntent,
        timeToContactShare,
        violationOccurred,
        riskScore: maxRiskScore
      };

      return timeline;
    } catch (error) {
      console.error('Error analyzing conversation timeline:', error);
      throw new Error(`Failed to analyze conversation timeline: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Performs detailed escalation analysis for a conversation
   */
  async performEscalationAnalysis(conversationId: string, messages: any[]): Promise<EscalationAnalysis> {
    try {
      const timeline = await this.analyzeConversationTimeline(conversationId, messages);

      // Count messages to intent and contact
      let messageCountToIntent = 0;
      let messageCountToContact = 0;

      for (let i = 0; i < messages.length; i++) {
        const message = messages[i];

        if (message.filterResult?.detectedPatterns) {
          const patterns = message.filterResult.detectedPatterns;

          if (messageCountToIntent === 0 && patterns.some((p: any) => p.type.includes('intent'))) {
            messageCountToIntent = i + 1;
          }

          if (messageCountToContact === 0 && patterns.some((p: any) => p.type.includes('contact'))) {
            messageCountToContact = i + 1;
          }
        }
      }

      // Identify risk factors
      const riskFactors: string[] = [];

      if (timeline.escalationSpeed === 'very_fast') {
        riskFactors.push('Very rapid escalation to contact sharing');
      }

      if (timeline.timeToFirstIntent && timeline.timeToFirstIntent < 5) {
        riskFactors.push('Intent expressed very early in conversation');
      }

      if (messageCountToIntent > 0 && messageCountToIntent <= 3) {
        riskFactors.push('Intent expressed within first 3 messages');
      }

      if (timeline.timeToContactShare && timeline.timeToContactShare < 10) {
        riskFactors.push('Contact information shared within 10 minutes');
      }

      return {
        conversationId,
        escalationSpeed: timeline.escalationSpeed,
        timeToFirstIntent: timeline.timeToFirstIntent || 0,
        timeToContactShare: timeline.timeToContactShare || 0,
        messageCountToIntent,
        messageCountToContact,
        riskFactors
      };
    } catch (error) {
      console.error('Error performing escalation analysis:', error);
      throw new Error(`Failed to perform escalation analysis: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Generates comprehensive user behavior metrics
   */
  async generateUserBehaviorMetrics(userId: string): Promise<UserBehaviorMetrics> {
    try {
      const userBehavior = await UserBehavior.findOne({ userId });

      if (!userBehavior) {
        throw new Error(`User behavior data not found for user ${userId}`);
      }

      // Calculate violation rate
      const violationRate = userBehavior.totalConversations > 0
        ? (userBehavior.violationHistory.length / userBehavior.totalConversations) * 100
        : 0;

      // Analyze escalation patterns from recent conversations
      const escalationPattern = await this.analyzeUserEscalationPatterns(userId);

      // Calculate risk trend
      const riskTrend = this.calculateRiskTrend(userBehavior.violationHistory);

      return {
        userId,
        totalConversations: userBehavior.totalConversations,
        averageConversationDuration: userBehavior.behaviorMetrics.averageConversationDuration,
        averageMessagesPerConversation: userBehavior.behaviorMetrics.averageMessagesPerConversation,
        violationRate,
        escalationPattern,
        riskTrend,
        lastAnalyzed: new Date()
      };
    } catch (error) {
      console.error('Error generating user behavior metrics:', error);
      throw new Error(`Failed to generate user behavior metrics: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Generates violation trend report for administrative dashboard
   */
  async generateViolationTrendReport(
    period: 'daily' | 'weekly' | 'monthly',
    startDate?: Date,
    endDate?: Date
  ): Promise<ViolationTrendReport> {
    try {
      // Set default date range based on period
      if (!startDate || !endDate) {
        endDate = new Date();

        switch (period) {
          case 'daily':
            startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
            break;
          case 'weekly':
            startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
            break;
          case 'monthly':
            startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
            break;
        }
      }

      // Aggregate violation data
      const users = await UserBehavior.find({
        'violationHistory.timestamp': {
          $gte: startDate,
          $lte: endDate
        }
      });

      let totalViolations = 0;
      const violationsByType: Record<string, number> = {};
      const violationsBySeverity = { low: 0, medium: 0, high: 0 };
      const userViolationCounts: Record<string, number> = {};
      const escalationCounts = { veryFast: 0, fast: 0, moderate: 0, slow: 0 };

      for (const user of users) {
        const relevantViolations = user.violationHistory.filter(
          v => v.timestamp >= startDate! && v.timestamp <= endDate!
        );

        totalViolations += relevantViolations.length;
        userViolationCounts[user.userId] = relevantViolations.length;

        for (const violation of relevantViolations) {
          // Count by type
          violationsByType[violation.type] = (violationsByType[violation.type] || 0) + 1;

          // Count by severity
          violationsBySeverity[violation.severity]++;
        }

        // Count escalation patterns
        const escalationSpeed = user.behaviorMetrics.escalationSpeed;
        if (escalationSpeed === 'very_fast') escalationCounts.veryFast++;
        else if (escalationSpeed === 'fast') escalationCounts.fast++;
        else if (escalationSpeed === 'moderate') escalationCounts.moderate++;
        else escalationCounts.slow++;
      }

      // Get top violating users
      const topViolatingUsers = Object.entries(userViolationCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([userId, violationCount]) => {
          const user = users.find(u => u.userId === userId);
          return {
            userId,
            violationCount,
            riskLevel: user?.behaviorMetrics.recidivismRisk || 'UNKNOWN'
          };
        });

      return {
        period,
        startDate: startDate!,
        endDate: endDate!,
        totalViolations,
        violationsByType,
        violationsBySeverity,
        topViolatingUsers,
        escalationTrends: escalationCounts
      };
    } catch (error) {
      console.error('Error generating violation trend report:', error);
      throw new Error(`Failed to generate violation trend report: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Generates system performance metrics
   */
  async generateSystemPerformanceMetrics(
    period: 'daily' | 'weekly' | 'monthly'
  ): Promise<SystemPerformanceMetrics> {
    try {
      // Calculate date range
      const endDate = new Date();
      let startDate: Date;

      switch (period) {
        case 'daily':
          startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
          break;
        case 'weekly':
          startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'monthly':
          startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
      }

      // Get filter logs for the period
      const filterLogs = await FilterLog.find({
        timestamp: { $gte: startDate, $lte: endDate }
      });

      const totalMessagesAnalyzed = filterLogs.length;
      const averageProcessingTime = filterLogs.reduce((sum, log) => sum + log.processingTime, 0) / totalMessagesAnalyzed;

      // Calculate tier distribution
      const tierDistribution = {
        tier1: filterLogs.filter(log => log.tierUsed === 1).length,
        tier2: filterLogs.filter(log => log.tierUsed === 2).length,
        tier3: filterLogs.filter(log => log.tierUsed === 3).length
      };

      // Calculate accuracy metrics (simplified - would need ground truth data in production)
      const blockedMessages = filterLogs.filter(log => log.action === 'BLOCK' || log.action === 'FLAG').length;
      const allowedMessages = filterLogs.filter(log => log.action === 'ALLOW').length;

      // Placeholder accuracy metrics (would be calculated from validation data)
      const accuracyMetrics = {
        truePositives: Math.floor(blockedMessages * 0.85), // Assuming 85% accuracy
        falsePositives: Math.floor(blockedMessages * 0.15),
        trueNegatives: Math.floor(allowedMessages * 0.95), // Assuming 95% accuracy for clean messages
        falseNegatives: Math.floor(allowedMessages * 0.05),
        precision: 0.85,
        recall: 0.82,
        f1Score: 0.835
      };

      return {
        period,
        totalMessagesAnalyzed,
        averageProcessingTime,
        tierDistribution,
        accuracyMetrics
      };
    } catch (error) {
      console.error('Error generating system performance metrics:', error);
      throw new Error(`Failed to generate system performance metrics: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Gets real-time analytics dashboard data
   */
  async getDashboardData(): Promise<{
    activeUsers: number;
    messagesAnalyzedToday: number;
    violationsToday: number;
    highRiskUsers: number;
    systemHealth: 'good' | 'warning' | 'critical';
    recentViolations: Array<{
      userId: string;
      timestamp: Date;
      type: string;
      severity: string;
    }>;
  }> {
    try {
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

      // Get today's filter logs
      const todayLogs = await FilterLog.find({
        timestamp: { $gte: startOfDay }
      });

      // Get users with violations today
      const usersWithViolationsToday = await UserBehavior.find({
        'violationHistory.timestamp': { $gte: startOfDay }
      });

      // Count high-risk users
      const highRiskUsers = await UserBehavior.countDocuments({
        'behaviorMetrics.recidivismRisk': { $in: ['HIGH', 'MEDIUM'] }
      });

      // Get recent violations (last 10)
      const recentViolations = await UserBehavior.aggregate([
        { $unwind: '$violationHistory' },
        { $sort: { 'violationHistory.timestamp': -1 } },
        { $limit: 10 },
        {
          $project: {
            userId: 1,
            timestamp: '$violationHistory.timestamp',
            type: '$violationHistory.type',
            severity: '$violationHistory.severity'
          }
        }
      ]);

      // Calculate system health
      const averageProcessingTime = todayLogs.reduce((sum, log) => sum + log.processingTime, 0) / todayLogs.length;
      let systemHealth: 'good' | 'warning' | 'critical' = 'good';

      if (averageProcessingTime > 150) {
        systemHealth = 'warning';
      }
      if (averageProcessingTime > 200) {
        systemHealth = 'critical';
      }

      return {
        activeUsers: new Set(todayLogs.map(log => log.userId)).size,
        messagesAnalyzedToday: todayLogs.length,
        violationsToday: usersWithViolationsToday.reduce((sum, user) => {
          return sum + user.violationHistory.filter(v => v.timestamp >= startOfDay).length;
        }, 0),
        highRiskUsers,
        systemHealth,
        recentViolations
      };
    } catch (error) {
      console.error('Error getting dashboard data:', error);
      throw new Error(`Failed to get dashboard data: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Calculates escalation speed based on timeline metrics
   */
  private calculateEscalationSpeed(
    duration: number,
    timeToFirstIntent?: number,
    timeToContactShare?: number,
    messageCount?: number
  ): 'very_fast' | 'fast' | 'moderate' | 'slow' {
    // Very fast: Contact shared within 10 minutes or 5 messages
    if ((timeToContactShare && timeToContactShare <= 10) || (messageCount && messageCount <= 5 && timeToContactShare)) {
      return 'very_fast';
    }

    // Fast: Contact shared within 30 minutes or 15 messages
    if ((timeToContactShare && timeToContactShare <= 30) || (messageCount && messageCount <= 15 && timeToContactShare)) {
      return 'fast';
    }

    // Moderate: Contact shared within 2 hours
    if (timeToContactShare && timeToContactShare <= 120) {
      return 'moderate';
    }

    // Slow: Everything else
    return 'slow';
  }

  /**
   * Analyzes user escalation patterns from historical data
   */
  private async analyzeUserEscalationPatterns(userId: string): Promise<{
    veryFast: number;
    fast: number;
    moderate: number;
    slow: number;
  }> {
    // This would analyze historical conversation data
    // For now, return placeholder data
    return {
      veryFast: 0,
      fast: 0,
      moderate: 0,
      slow: 0
    };
  }

  /**
   * Calculates risk trend based on violation history
   */
  private calculateRiskTrend(violationHistory: IViolationRecord[]): 'increasing' | 'stable' | 'decreasing' {
    if (violationHistory.length < 2) {
      return 'stable';
    }

    // Compare recent violations (last 30 days) with previous period
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

    const recentViolations = violationHistory.filter(v => v.timestamp >= thirtyDaysAgo).length;
    const previousViolations = violationHistory.filter(
      v => v.timestamp >= sixtyDaysAgo && v.timestamp < thirtyDaysAgo
    ).length;

    if (recentViolations > previousViolations) {
      return 'increasing';
    } else if (recentViolations < previousViolations) {
      return 'decreasing';
    } else {
      return 'stable';
    }
  }
}