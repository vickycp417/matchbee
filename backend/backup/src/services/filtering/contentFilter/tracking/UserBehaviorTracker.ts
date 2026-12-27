import UserBehavior, { IUserBehavior, IViolationRecord } from '../models/UserBehavior';
import { DetectedPattern } from '../interfaces';

export interface ViolationData {
  type: string;
  severity: 'low' | 'medium' | 'high';
  conversationId: string;
  patterns: DetectedPattern[];
  riskScore: number;
  timestamp?: Date;
}

export interface UserRiskProfile {
  userId: string;
  currentRiskLevel: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
  accountStatus: 'ACTIVE' | 'WARNED' | 'FLAGGED' | 'RESTRICTED' | 'BANNED';
  violationCount: number;
  lastViolation?: Date;
  warningCount: number;
  restrictionEndDate?: Date;
  behaviorMetrics: {
    averageMessagesPerConversation: number;
    averageConversationDuration: number;
    intentPatternCount: number;
    contactSharingAttempts: number;
    obfuscationAttempts: number;
    escalationSpeed: string;
  };
}

export interface BehaviorUpdateData {
  conversationId: string;
  messageCount?: number;
  conversationDuration?: number;
  hasIntent?: boolean;
  hasContactSharing?: boolean;
  hasObfuscation?: boolean;
  escalationSpeed?: 'very_fast' | 'fast' | 'moderate' | 'slow';
}

/**
 * UserBehaviorTracker handles user violation history, recidivism risk calculation,
 * and account status management for the content filtering system.
 */
export class UserBehaviorTracker {

  /**
   * Records a violation for a user and updates their behavior profile
   */
  async recordViolation(userId: string, violationData: ViolationData): Promise<void> {
    try {
      const userBehavior = await this.getOrCreateUserBehavior(userId);

      // Create violation record
      const violationRecord: IViolationRecord = {
        timestamp: violationData.timestamp || new Date(),
        type: violationData.type,
        severity: violationData.severity,
        conversationId: violationData.conversationId,
        patterns: violationData.patterns.map(p => p.pattern),
        riskScore: violationData.riskScore
      };

      // Add to violation history
      userBehavior.violationHistory.push(violationRecord);

      // Update behavior metrics based on violation type
      this.updateBehaviorMetricsFromViolation(userBehavior, violationData);

      // Recalculate recidivism risk
      userBehavior.behaviorMetrics.recidivismRisk = this.calculateRecidivismRisk(userBehavior);

      // Update account status based on violations
      this.updateAccountStatusFromViolations(userBehavior);

      // Update cache data
      userBehavior.cacheData.lastAnalyzed = new Date();
      userBehavior.cacheData.cacheExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await userBehavior.save();

      console.log(`Violation recorded for user ${userId}: ${violationData.type} (${violationData.severity})`);
    } catch (error) {
      console.error('Error recording violation:', error);
      throw new Error(`Failed to record violation for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Updates user behavior metrics without recording a violation
   */
  async updateBehaviorMetrics(userId: string, updateData: BehaviorUpdateData): Promise<void> {
    try {
      const userBehavior = await this.getOrCreateUserBehavior(userId);

      // Update conversation and message counts
      if (updateData.messageCount) {
        userBehavior.totalMessages += updateData.messageCount;
        userBehavior.totalConversations += 1;

        // Recalculate average messages per conversation
        userBehavior.behaviorMetrics.averageMessagesPerConversation =
          userBehavior.totalMessages / userBehavior.totalConversations;
      }

      // Update conversation duration
      if (updateData.conversationDuration) {
        const currentAvg = userBehavior.behaviorMetrics.averageConversationDuration;
        const totalConversations = userBehavior.totalConversations;

        userBehavior.behaviorMetrics.averageConversationDuration =
          ((currentAvg * (totalConversations - 1)) + updateData.conversationDuration) / totalConversations;
      }

      // Update pattern counts
      if (updateData.hasIntent) {
        userBehavior.behaviorMetrics.intentPatternCount += 1;
      }

      if (updateData.hasContactSharing) {
        userBehavior.behaviorMetrics.contactSharingAttempts += 1;
      }

      if (updateData.hasObfuscation) {
        userBehavior.behaviorMetrics.obfuscationAttempts += 1;
      }

      // Update escalation speed
      if (updateData.escalationSpeed) {
        userBehavior.behaviorMetrics.escalationSpeed = updateData.escalationSpeed;
      }

      // Update cache
      userBehavior.cacheData.lastAnalyzed = new Date();
      userBehavior.cacheData.cacheExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await userBehavior.save();
    } catch (error) {
      console.error('Error updating behavior metrics:', error);
      throw new Error(`Failed to update behavior metrics for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Gets the current risk profile for a user
   */
  async getUserRiskProfile(userId: string): Promise<UserRiskProfile> {
    try {
      const userBehavior = await this.getOrCreateUserBehavior(userId);

      return {
        userId: userBehavior.userId,
        currentRiskLevel: userBehavior.behaviorMetrics.recidivismRisk,
        accountStatus: userBehavior.accountStatus.status,
        violationCount: userBehavior.violationHistory.length,
        lastViolation: userBehavior.violationHistory.length > 0
          ? userBehavior.violationHistory[userBehavior.violationHistory.length - 1].timestamp
          : undefined,
        warningCount: userBehavior.accountStatus.warningCount,
        restrictionEndDate: userBehavior.accountStatus.restrictionEndDate,
        behaviorMetrics: {
          averageMessagesPerConversation: userBehavior.behaviorMetrics.averageMessagesPerConversation,
          averageConversationDuration: userBehavior.behaviorMetrics.averageConversationDuration,
          intentPatternCount: userBehavior.behaviorMetrics.intentPatternCount,
          contactSharingAttempts: userBehavior.behaviorMetrics.contactSharingAttempts,
          obfuscationAttempts: userBehavior.behaviorMetrics.obfuscationAttempts,
          escalationSpeed: userBehavior.behaviorMetrics.escalationSpeed
        }
      };
    } catch (error) {
      console.error('Error getting user risk profile:', error);
      throw new Error(`Failed to get risk profile for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Gets violation history for a user with optional filtering
   */
  async getViolationHistory(
    userId: string,
    options?: {
      limit?: number;
      startDate?: Date;
      endDate?: Date;
      severity?: 'low' | 'medium' | 'high';
    }
  ): Promise<IViolationRecord[]> {
    try {
      const userBehavior = await UserBehavior.findOne({ userId });

      if (!userBehavior) {
        return [];
      }

      let violations = userBehavior.violationHistory;

      // Apply filters
      if (options?.startDate) {
        violations = violations.filter(v => v.timestamp >= options.startDate!);
      }

      if (options?.endDate) {
        violations = violations.filter(v => v.timestamp <= options.endDate!);
      }

      if (options?.severity) {
        violations = violations.filter(v => v.severity === options.severity);
      }

      // Sort by timestamp (most recent first)
      violations.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      // Apply limit
      if (options?.limit) {
        violations = violations.slice(0, options.limit);
      }

      return violations;
    } catch (error) {
      console.error('Error getting violation history:', error);
      throw new Error(`Failed to get violation history for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Checks if a user's account is currently restricted
   */
  async isUserRestricted(userId: string): Promise<boolean> {
    try {
      const userBehavior = await UserBehavior.findOne({ userId });

      if (!userBehavior) {
        return false;
      }

      const status = userBehavior.accountStatus.status;

      // Check if user is banned or flagged
      if (status === 'BANNED' || status === 'FLAGGED') {
        return true;
      }

      // Check if user has active restriction
      if (status === 'RESTRICTED' && userBehavior.accountStatus.restrictionEndDate) {
        return new Date() < userBehavior.accountStatus.restrictionEndDate;
      }

      return false;
    } catch (error) {
      console.error('Error checking user restriction status:', error);
      return false; // Default to not restricted on error
    }
  }

  /**
   * Manually updates a user's account status (for admin use)
   */
  async updateAccountStatus(
    userId: string,
    status: 'ACTIVE' | 'WARNED' | 'FLAGGED' | 'RESTRICTED' | 'BANNED',
    restrictionEndDate?: Date
  ): Promise<void> {
    try {
      const userBehavior = await this.getOrCreateUserBehavior(userId);

      userBehavior.accountStatus.status = status;

      if (status === 'WARNED') {
        userBehavior.accountStatus.warningCount += 1;
        userBehavior.accountStatus.lastWarningDate = new Date();
      }

      if (status === 'RESTRICTED' && restrictionEndDate) {
        userBehavior.accountStatus.restrictionEndDate = restrictionEndDate;
      }

      await userBehavior.save();

      console.log(`Account status updated for user ${userId}: ${status}`);
    } catch (error) {
      console.error('Error updating account status:', error);
      throw new Error(`Failed to update account status for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Gets or creates a user behavior record
   */
  private async getOrCreateUserBehavior(userId: string): Promise<IUserBehavior> {
    let userBehavior = await UserBehavior.findOne({ userId });

    if (!userBehavior) {
      userBehavior = new UserBehavior({
        userId,
        totalConversations: 0,
        totalMessages: 0,
        violationHistory: [],
        behaviorMetrics: {
          averageMessagesPerConversation: 0,
          averageConversationDuration: 0,
          intentPatternCount: 0,
          contactSharingAttempts: 0,
          obfuscationAttempts: 0,
          escalationSpeed: 'normal',
          recidivismRisk: 'NONE'
        },
        mlPredictions: {
          riskScore: 0,
          predictedViolationProbability: 0,
          lastUpdated: new Date()
        },
        accountStatus: {
          status: 'ACTIVE',
          warningCount: 0
        },
        cacheData: {
          lastAnalyzed: new Date(),
          cachedRiskScore: 0,
          cacheExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      });

      await userBehavior.save();
      console.log(`Created new user behavior record for user ${userId}`);
    }

    return userBehavior;
  }

  /**
   * Updates behavior metrics based on violation data
   */
  private updateBehaviorMetricsFromViolation(userBehavior: IUserBehavior, violationData: ViolationData): void {
    // Update pattern counts based on violation type
    if (violationData.type.includes('intent')) {
      userBehavior.behaviorMetrics.intentPatternCount += 1;
    }

    if (violationData.type.includes('contact')) {
      userBehavior.behaviorMetrics.contactSharingAttempts += 1;
    }

    if (violationData.type.includes('obfuscation')) {
      userBehavior.behaviorMetrics.obfuscationAttempts += 1;
    }
  }

  /**
   * Calculates recidivism risk based on violation history and patterns
   */
  private calculateRecidivismRisk(userBehavior: IUserBehavior): 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' {
    const violationCount = userBehavior.violationHistory.length;
    const recentViolations = userBehavior.violationHistory.filter(
      v => v.timestamp > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
    ).length;

    // Calculate risk based on total violations and recent activity
    if (violationCount === 0) {
      return 'NONE';
    } else if (violationCount <= 2 && recentViolations <= 1) {
      return 'LOW';
    } else if (violationCount <= 5 && recentViolations <= 3) {
      return 'MEDIUM';
    } else {
      return 'HIGH';
    }
  }

  /**
   * Updates account status based on violation count and severity
   */
  private updateAccountStatusFromViolations(userBehavior: IUserBehavior): void {
    const violationCount = userBehavior.violationHistory.length;
    const highSeverityCount = userBehavior.violationHistory.filter(v => v.severity === 'high').length;

    // Requirements: 3+ violations = WARNED, 5+ violations = FLAGGED
    if (violationCount >= 5 || highSeverityCount >= 3) {
      userBehavior.accountStatus.status = 'FLAGGED';
    } else if (violationCount >= 3) {
      userBehavior.accountStatus.status = 'WARNED';
      userBehavior.accountStatus.warningCount += 1;
      userBehavior.accountStatus.lastWarningDate = new Date();
    }
  }
}