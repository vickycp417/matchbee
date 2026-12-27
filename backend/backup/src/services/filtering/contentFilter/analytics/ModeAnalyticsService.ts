/**
 * Mode-specific analytics service for content filtering
 * Requirements: 7.1 - Mode-aware logging and analytics
 */

import FilterLog from '../models/FilterLog';
import UserBehavior from '../models/UserBehavior';

export interface ModeAnalyticsReport {
  mode: string;
  timeRange: {
    start: Date;
    end: Date;
  };
  totalMessages: number;
  actionBreakdown: {
    ALLOW: number;
    MONITOR: number;
    WARN: number;
    BLOCK: number;
    FLAG: number;
  };
  averageRiskScore: number;
  averageProcessingTime: number;
  tierUsageBreakdown: {
    tier1: number;
    tier2: number;
    tier3: number;
  };
  topPatterns: Array<{
    pattern: string;
    count: number;
    averageRisk: number;
  }>;
  escalationSpeedBreakdown: {
    immediate: number;
    very_fast: number;
    fast: number;
    moderate: number;
    slow: number;
  };
  shadowDeliveryStats: {
    total: number;
    fakeDeliveries: number;
    immediateBlocks: number;
    averageDelayTime: number;
  };
}

export interface ModeComparisonReport {
  timeRange: {
    start: Date;
    end: Date;
  };
  modeComparison: {
    [mode: string]: {
      totalMessages: number;
      blockRate: number;
      averageRiskScore: number;
      topViolationType: string;
      averageProcessingTime: number;
    };
  };
  crossModeInsights: {
    mostRestrictiveMode: string;
    mostPermissiveMode: string;
    highestRiskMode: string;
    fastestProcessingMode: string;
  };
}

export class ModeAnalyticsService {

  /**
   * Generate analytics report for a specific mode
   */
  async generateModeReport(
    mode: string,
    startDate: Date,
    endDate: Date
  ): Promise<ModeAnalyticsReport> {
    try {
      console.log(`[ModeAnalyticsService] Generating report for ${mode} mode from ${startDate} to ${endDate}`);

      // Get all logs for the mode and time range
      const logs = await FilterLog.find({
        mode: mode,
        timestamp: { $gte: startDate, $lte: endDate }
      }).sort({ timestamp: -1 });

      // Calculate basic metrics
      const totalMessages = logs.length;
      const actionBreakdown = this.calculateActionBreakdown(logs);
      const averageRiskScore = this.calculateAverageRiskScore(logs);
      const averageProcessingTime = this.calculateAverageProcessingTime(logs);
      const tierUsageBreakdown = this.calculateTierUsageBreakdown(logs);
      const topPatterns = this.calculateTopPatterns(logs);
      const escalationSpeedBreakdown = this.calculateEscalationSpeedBreakdown(logs);
      const shadowDeliveryStats = this.calculateShadowDeliveryStats(logs);

      return {
        mode,
        timeRange: { start: startDate, end: endDate },
        totalMessages,
        actionBreakdown,
        averageRiskScore,
        averageProcessingTime,
        tierUsageBreakdown,
        topPatterns,
        escalationSpeedBreakdown,
        shadowDeliveryStats
      };

    } catch (error) {
      console.error('[ModeAnalyticsService] Failed to generate mode report:', error);
      throw error;
    }
  }

  /**
   * Generate comparison report across all modes
   */
  async generateModeComparisonReport(
    startDate: Date,
    endDate: Date
  ): Promise<ModeComparisonReport> {
    try {
      console.log(`[ModeAnalyticsService] Generating mode comparison report from ${startDate} to ${endDate}`);

      const modes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
      const modeComparison: any = {};

      // Generate stats for each mode
      for (const mode of modes) {
        const logs = await FilterLog.find({
          mode: mode,
          timestamp: { $gte: startDate, $lte: endDate }
        });

        if (logs.length > 0) {
          const totalMessages = logs.length;
          const blockedMessages = logs.filter(log =>
            log.action === 'BLOCK' || log.action === 'FLAG'
          ).length;
          const blockRate = (blockedMessages / totalMessages) * 100;
          const averageRiskScore = this.calculateAverageRiskScore(logs);
          const topViolationType = this.getTopViolationType(logs);
          const averageProcessingTime = this.calculateAverageProcessingTime(logs);

          modeComparison[mode] = {
            totalMessages,
            blockRate,
            averageRiskScore,
            topViolationType,
            averageProcessingTime
          };
        }
      }

      // Generate cross-mode insights
      const crossModeInsights = this.generateCrossModeInsights(modeComparison);

      return {
        timeRange: { start: startDate, end: endDate },
        modeComparison,
        crossModeInsights
      };

    } catch (error) {
      console.error('[ModeAnalyticsService] Failed to generate comparison report:', error);
      throw error;
    }
  }

  /**
   * Get mode-specific user behavior trends
   */
  async getModeUserBehaviorTrends(
    mode: string,
    startDate: Date,
    endDate: Date
  ): Promise<any> {
    try {
      // Get user behavior data filtered by mode-specific violations
      const pipeline: any[] = [
        {
          $match: {
            'violationHistory.timestamp': { $gte: startDate, $lte: endDate }
          }
        },
        {
          $unwind: '$violationHistory'
        },
        {
          $match: {
            'violationHistory.timestamp': { $gte: startDate, $lte: endDate }
          }
        },
        {
          $lookup: {
            from: 'filter_logs',
            localField: 'violationHistory.conversationId',
            foreignField: 'conversationId',
            as: 'filterLogs'
          }
        },
        {
          $match: {
            'filterLogs.mode': mode
          }
        },
        {
          $group: {
            _id: '$violationHistory.violationType',
            count: { $sum: 1 },
            averageRiskScore: { $avg: '$violationHistory.riskScore' },
            uniqueUsers: { $addToSet: '$userId' }
          }
        },
        {
          $project: {
            violationType: '$_id',
            count: 1,
            averageRiskScore: 1,
            uniqueUserCount: { $size: '$uniqueUsers' }
          }
        },
        {
          $sort: { count: -1 }
        }
      ];

      const trends = await UserBehavior.aggregate(pipeline);

      return {
        mode,
        timeRange: { start: startDate, end: endDate },
        violationTrends: trends,
        summary: {
          totalViolations: trends.reduce((sum: number, trend: any) => sum + trend.count, 0),
          uniqueViolators: new Set(trends.flatMap((trend: any) => trend.uniqueUsers)).size,
          mostCommonViolation: trends[0]?.violationType || 'none'
        }
      };

    } catch (error) {
      console.error('[ModeAnalyticsService] Failed to get user behavior trends:', error);
      throw error;
    }
  }

  // Private helper methods

  private calculateActionBreakdown(logs: any[]): any {
    const breakdown = {
      ALLOW: 0,
      MONITOR: 0,
      WARN: 0,
      BLOCK: 0,
      FLAG: 0
    };

    logs.forEach(log => {
      if (breakdown.hasOwnProperty(log.action)) {
        breakdown[log.action as keyof typeof breakdown]++;
      }
    });

    return breakdown;
  }

  private calculateAverageRiskScore(logs: any[]): number {
    if (logs.length === 0) return 0;
    const sum = logs.reduce((total, log) => total + log.riskScore, 0);
    return Math.round((sum / logs.length) * 100) / 100;
  }

  private calculateAverageProcessingTime(logs: any[]): number {
    if (logs.length === 0) return 0;
    const sum = logs.reduce((total, log) => total + log.processingTime, 0);
    return Math.round((sum / logs.length) * 100) / 100;
  }

  private calculateTierUsageBreakdown(logs: any[]): any {
    const breakdown = { tier1: 0, tier2: 0, tier3: 0 };

    logs.forEach(log => {
      switch (log.tierUsed) {
        case 1: breakdown.tier1++; break;
        case 2: breakdown.tier2++; break;
        case 3: breakdown.tier3++; break;
      }
    });

    return breakdown;
  }

  private calculateTopPatterns(logs: any[]): Array<{ pattern: string, count: number, averageRisk: number }> {
    const patternMap = new Map<string, { count: number, totalRisk: number }>();

    logs.forEach(log => {
      log.detectedPatterns.forEach((pattern: string) => {
        if (patternMap.has(pattern)) {
          const existing = patternMap.get(pattern)!;
          existing.count++;
          existing.totalRisk += log.riskScore;
        } else {
          patternMap.set(pattern, { count: 1, totalRisk: log.riskScore });
        }
      });
    });

    return Array.from(patternMap.entries())
      .map(([pattern, data]) => ({
        pattern,
        count: data.count,
        averageRisk: Math.round((data.totalRisk / data.count) * 100) / 100
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  private calculateEscalationSpeedBreakdown(logs: any[]): any {
    const breakdown = {
      immediate: 0,
      very_fast: 0,
      fast: 0,
      moderate: 0,
      slow: 0
    };

    logs.forEach(log => {
      const speed = log.analyticsData?.escalationSpeed;
      if (speed && breakdown.hasOwnProperty(speed)) {
        breakdown[speed as keyof typeof breakdown]++;
      }
    });

    return breakdown;
  }

  private calculateShadowDeliveryStats(logs: any[]): any {
    const shadowLogs = logs.filter(log => log.shadowDelivery);
    const total = shadowLogs.length;
    const fakeDeliveries = shadowLogs.filter(log =>
      log.shadowDelivery.method === 'fake_delivery'
    ).length;
    const immediateBlocks = total - fakeDeliveries;
    const averageDelayTime = total > 0 ?
      shadowLogs.reduce((sum, log) => sum + log.shadowDelivery.delayTime, 0) / total : 0;

    return {
      total,
      fakeDeliveries,
      immediateBlocks,
      averageDelayTime: Math.round(averageDelayTime * 100) / 100
    };
  }

  private getTopViolationType(logs: any[]): string {
    const patternCounts = new Map<string, number>();

    logs.forEach(log => {
      log.detectedPatterns.forEach((pattern: string) => {
        patternCounts.set(pattern, (patternCounts.get(pattern) || 0) + 1);
      });
    });

    let topPattern = 'none';
    let maxCount = 0;

    patternCounts.forEach((count, pattern) => {
      if (count > maxCount) {
        maxCount = count;
        topPattern = pattern;
      }
    });

    return topPattern;
  }

  private generateCrossModeInsights(modeComparison: any): any {
    const modes = Object.keys(modeComparison);

    if (modes.length === 0) {
      return {
        mostRestrictiveMode: 'none',
        mostPermissiveMode: 'none',
        highestRiskMode: 'none',
        fastestProcessingMode: 'none'
      };
    }

    let mostRestrictive = modes[0];
    let mostPermissive = modes[0];
    let highestRisk = modes[0];
    let fastestProcessing = modes[0];

    modes.forEach(mode => {
      const stats = modeComparison[mode];

      if (stats.blockRate > modeComparison[mostRestrictive].blockRate) {
        mostRestrictive = mode;
      }

      if (stats.blockRate < modeComparison[mostPermissive].blockRate) {
        mostPermissive = mode;
      }

      if (stats.averageRiskScore > modeComparison[highestRisk].averageRiskScore) {
        highestRisk = mode;
      }

      if (stats.averageProcessingTime < modeComparison[fastestProcessing].averageProcessingTime) {
        fastestProcessing = mode;
      }
    });

    return {
      mostRestrictiveMode: mostRestrictive,
      mostPermissiveMode: mostPermissive,
      highestRiskMode: highestRisk,
      fastestProcessingMode: fastestProcessing
    };
  }
}

export const modeAnalyticsService = new ModeAnalyticsService();