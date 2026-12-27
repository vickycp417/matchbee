import crypto from 'crypto';
import { logger } from '../../../utils/logger';
import { ContentScanResult } from '../../../types/security';

export interface BlockedContent {
  blockId: string;
  contentId: string;
  contentType: 'text' | 'image' | 'video' | 'audio';
  userId?: string;
  source: 'chat' | 'profile' | 'post' | 'comment';
  reason: string;
  scanResult: ContentScanResult;
  blockedAt: Date;
  blockedBy: 'system' | 'moderator';
  moderatorId?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  appealable: boolean;
  appealDeadline?: Date;
  metadata?: Record<string, any>;
}

export interface ContentAppeal {
  appealId: string;
  blockId: string;
  userId: string;
  reason: string;
  submittedAt: Date;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewNotes?: string;
}

export interface BlockingStats {
  totalBlocked: number;
  blockedByType: Record<string, number>;
  blockedBySeverity: Record<string, number>;
  blockedBySource: Record<string, number>;
  systemBlocks: number;
  moderatorBlocks: number;
  activeAppeals: number;
  approvedAppeals: number;
  rejectedAppeals: number;
}

export class ContentBlockingService {
  private blockedContent: Map<string, BlockedContent> = new Map();
  private appeals: Map<string, ContentAppeal> = new Map();
  private userBlockCounts: Map<string, number> = new Map();

  /**
   * Block content based on scan result
   */
  async blockContent(
    contentId: string,
    contentType: 'text' | 'image' | 'video' | 'audio',
    scanResult: ContentScanResult,
    options: {
      userId?: string;
      source: 'chat' | 'profile' | 'post' | 'comment';
      blockedBy: 'system' | 'moderator';
      moderatorId?: string;
      customReason?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<BlockedContent> {
    const blockId = crypto.randomUUID();
    const severity = this.determineSeverity(scanResult);
    const reason = options.customReason || this.generateBlockReason(scanResult);

    const blockedContent: BlockedContent = {
      blockId,
      contentId,
      contentType,
      userId: options.userId,
      source: options.source,
      reason,
      scanResult,
      blockedAt: new Date(),
      blockedBy: options.blockedBy,
      moderatorId: options.moderatorId,
      severity,
      appealable: this.isAppealable(severity, options.blockedBy),
      appealDeadline: this.calculateAppealDeadline(severity),
      metadata: options.metadata
    };

    this.blockedContent.set(blockId, blockedContent);

    // Update user block count
    if (options.userId) {
      const currentCount = this.userBlockCounts.get(options.userId) || 0;
      this.userBlockCounts.set(options.userId, currentCount + 1);
    }

    logger.warn('Content blocked', {
      blockId,
      contentId,
      contentType,
      userId: options.userId,
      source: options.source,
      severity,
      reason,
      blockedBy: options.blockedBy,
      moderatorId: options.moderatorId
    });

    // Check if user should be flagged for excessive violations
    if (options.userId) {
      await this.checkUserViolationThreshold(options.userId);
    }

    return blockedContent;
  }

  /**
   * Get blocked content by ID
   */
  async getBlockedContent(blockId: string): Promise<BlockedContent | null> {
    return this.blockedContent.get(blockId) || null;
  }

  /**
   * Check if content is blocked
   */
  async isContentBlocked(contentId: string): Promise<BlockedContent | null> {
    for (const blocked of this.blockedContent.values()) {
      if (blocked.contentId === contentId) {
        return blocked;
      }
    }
    return null;
  }

  /**
   * Get user's blocked content
   */
  async getUserBlockedContent(userId: string): Promise<BlockedContent[]> {
    return Array.from(this.blockedContent.values())
      .filter(blocked => blocked.userId === userId)
      .sort((a, b) => b.blockedAt.getTime() - a.blockedAt.getTime());
  }

  /**
   * Submit appeal for blocked content
   */
  async submitAppeal(
    blockId: string,
    userId: string,
    reason: string
  ): Promise<ContentAppeal> {
    const blockedContent = this.blockedContent.get(blockId);
    if (!blockedContent) {
      throw new Error(`Blocked content not found: ${blockId}`);
    }

    if (!blockedContent.appealable) {
      throw new Error('This content block is not appealable');
    }

    if (blockedContent.userId !== userId) {
      throw new Error('You can only appeal your own blocked content');
    }

    if (blockedContent.appealDeadline && new Date() > blockedContent.appealDeadline) {
      throw new Error('Appeal deadline has passed');
    }

    // Check if appeal already exists
    const existingAppeal = Array.from(this.appeals.values())
      .find(appeal => appeal.blockId === blockId && appeal.userId === userId);

    if (existingAppeal) {
      throw new Error('Appeal already submitted for this content');
    }

    const appealId = crypto.randomUUID();
    const appeal: ContentAppeal = {
      appealId,
      blockId,
      userId,
      reason,
      submittedAt: new Date(),
      status: 'pending'
    };

    this.appeals.set(appealId, appeal);

    logger.info('Content appeal submitted', {
      appealId,
      blockId,
      userId,
      reason: reason.substring(0, 100) // Log first 100 chars
    });

    return appeal;
  }

  /**
   * Review appeal
   */
  async reviewAppeal(
    appealId: string,
    reviewerId: string,
    decision: 'approved' | 'rejected',
    reviewNotes?: string
  ): Promise<ContentAppeal> {
    const appeal = this.appeals.get(appealId);
    if (!appeal) {
      throw new Error(`Appeal not found: ${appealId}`);
    }

    if (appeal.status !== 'pending') {
      throw new Error(`Appeal is not pending: ${appeal.status}`);
    }

    appeal.status = decision;
    appeal.reviewedAt = new Date();
    appeal.reviewedBy = reviewerId;
    appeal.reviewNotes = reviewNotes;

    // If appeal is approved, unblock the content
    if (decision === 'approved') {
      const blockedContent = this.blockedContent.get(appeal.blockId);
      if (blockedContent) {
        this.blockedContent.delete(appeal.blockId);
        
        // Decrease user block count
        if (blockedContent.userId) {
          const currentCount = this.userBlockCounts.get(blockedContent.userId) || 0;
          this.userBlockCounts.set(blockedContent.userId, Math.max(0, currentCount - 1));
        }

        logger.info('Content unblocked due to approved appeal', {
          blockId: appeal.blockId,
          contentId: blockedContent.contentId,
          userId: blockedContent.userId
        });
      }
    }

    logger.info('Appeal reviewed', {
      appealId,
      blockId: appeal.blockId,
      decision,
      reviewerId,
      userId: appeal.userId
    });

    return appeal;
  }

  /**
   * Get pending appeals
   */
  async getPendingAppeals(): Promise<ContentAppeal[]> {
    return Array.from(this.appeals.values())
      .filter(appeal => appeal.status === 'pending')
      .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
  }

  /**
   * Get user's appeals
   */
  async getUserAppeals(userId: string): Promise<ContentAppeal[]> {
    return Array.from(this.appeals.values())
      .filter(appeal => appeal.userId === userId)
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
  }

  /**
   * Get blocking statistics
   */
  async getBlockingStats(): Promise<BlockingStats> {
    const blocked = Array.from(this.blockedContent.values());
    const appeals = Array.from(this.appeals.values());

    const stats: BlockingStats = {
      totalBlocked: blocked.length,
      blockedByType: {},
      blockedBySeverity: {},
      blockedBySource: {},
      systemBlocks: blocked.filter(b => b.blockedBy === 'system').length,
      moderatorBlocks: blocked.filter(b => b.blockedBy === 'moderator').length,
      activeAppeals: appeals.filter(a => a.status === 'pending').length,
      approvedAppeals: appeals.filter(a => a.status === 'approved').length,
      rejectedAppeals: appeals.filter(a => a.status === 'rejected').length
    };

    // Count by type
    for (const item of blocked) {
      stats.blockedByType[item.contentType] = (stats.blockedByType[item.contentType] || 0) + 1;
      stats.blockedBySeverity[item.severity] = (stats.blockedBySeverity[item.severity] || 0) + 1;
      stats.blockedBySource[item.source] = (stats.blockedBySource[item.source] || 0) + 1;
    }

    return stats;
  }

  /**
   * Get user violation count
   */
  async getUserViolationCount(userId: string): Promise<number> {
    return this.userBlockCounts.get(userId) || 0;
  }

  /**
   * Search blocked content
   */
  async searchBlockedContent(criteria: {
    userId?: string;
    contentType?: string;
    source?: string;
    severity?: string;
    blockedBy?: string;
    dateFrom?: Date;
    dateTo?: Date;
  }): Promise<BlockedContent[]> {
    return Array.from(this.blockedContent.values()).filter(blocked => {
      if (criteria.userId && blocked.userId !== criteria.userId) return false;
      if (criteria.contentType && blocked.contentType !== criteria.contentType) return false;
      if (criteria.source && blocked.source !== criteria.source) return false;
      if (criteria.severity && blocked.severity !== criteria.severity) return false;
      if (criteria.blockedBy && blocked.blockedBy !== criteria.blockedBy) return false;
      if (criteria.dateFrom && blocked.blockedAt < criteria.dateFrom) return false;
      if (criteria.dateTo && blocked.blockedAt > criteria.dateTo) return false;
      return true;
    }).sort((a, b) => b.blockedAt.getTime() - a.blockedAt.getTime());
  }

  /**
   * Unblock content (admin action)
   */
  async unblockContent(
    blockId: string,
    unblockerId: string,
    reason: string
  ): Promise<void> {
    const blockedContent = this.blockedContent.get(blockId);
    if (!blockedContent) {
      throw new Error(`Blocked content not found: ${blockId}`);
    }

    this.blockedContent.delete(blockId);

    // Decrease user block count
    if (blockedContent.userId) {
      const currentCount = this.userBlockCounts.get(blockedContent.userId) || 0;
      this.userBlockCounts.set(blockedContent.userId, Math.max(0, currentCount - 1));
    }

    logger.info('Content unblocked by admin', {
      blockId,
      contentId: blockedContent.contentId,
      userId: blockedContent.userId,
      unblockerId,
      reason
    });
  }

  /**
   * Clean up old blocked content
   */
  async cleanupOldBlocks(retentionDays: number = 90): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const blocksToRemove = Array.from(this.blockedContent.entries())
      .filter(([_, blocked]) => blocked.blockedAt < cutoffDate);

    for (const [blockId, blocked] of blocksToRemove) {
      this.blockedContent.delete(blockId);
      
      // Decrease user block count
      if (blocked.userId) {
        const currentCount = this.userBlockCounts.get(blocked.userId) || 0;
        this.userBlockCounts.set(blocked.userId, Math.max(0, currentCount - 1));
      }
    }

    // Clean up old appeals
    const appealsToRemove = Array.from(this.appeals.entries())
      .filter(([_, appeal]) => appeal.submittedAt < cutoffDate);

    for (const [appealId, _] of appealsToRemove) {
      this.appeals.delete(appealId);
    }

    logger.info('Content blocking cleanup completed', {
      removedBlocks: blocksToRemove.length,
      removedAppeals: appealsToRemove.length,
      retentionDays
    });

    return blocksToRemove.length;
  }

  /**
   * Determine severity based on scan result
   */
  private determineSeverity(scanResult: ContentScanResult): 'low' | 'medium' | 'high' | 'critical' {
    const confidence = scanResult.confidence;
    const hasBlockAction = scanResult.moderationActions.some(a => a.action === 'block');

    if (hasBlockAction || confidence >= 0.9) {
      return 'critical';
    } else if (confidence >= 0.7) {
      return 'high';
    } else if (confidence >= 0.5) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  /**
   * Generate block reason from scan result
   */
  private generateBlockReason(scanResult: ContentScanResult): string {
    if (scanResult.flags.length === 0) {
      return 'Content blocked by moderation system';
    }

    const reasons = [];
    if (scanResult.flags.some(f => f.includes('inappropriate'))) {
      reasons.push('inappropriate content');
    }
    if (scanResult.flags.some(f => f.includes('spam'))) {
      reasons.push('spam');
    }
    if (scanResult.flags.some(f => f.includes('blocked_keyword'))) {
      reasons.push('prohibited keywords');
    }
    if (scanResult.flags.some(f => f.includes('custom_rule'))) {
      reasons.push('policy violation');
    }

    if (reasons.length === 0) {
      return `Content flagged: ${scanResult.flags.join(', ')}`;
    }

    return `Content blocked for: ${reasons.join(', ')}`;
  }

  /**
   * Check if content is appealable
   */
  private isAppealable(severity: string, blockedBy: string): boolean {
    // Critical severity blocks are not appealable
    if (severity === 'critical') {
      return false;
    }

    // System blocks are appealable, moderator blocks depend on severity
    if (blockedBy === 'system') {
      return true;
    }

    // Moderator blocks of high severity are not appealable
    return severity !== 'high';
  }

  /**
   * Calculate appeal deadline
   */
  private calculateAppealDeadline(severity: string): Date | undefined {
    const deadline = new Date();
    
    switch (severity) {
      case 'low':
        deadline.setDate(deadline.getDate() + 30); // 30 days
        break;
      case 'medium':
        deadline.setDate(deadline.getDate() + 14); // 14 days
        break;
      case 'high':
        deadline.setDate(deadline.getDate() + 7); // 7 days
        break;
      case 'critical':
        return undefined; // No appeal deadline for critical
    }

    return deadline;
  }

  /**
   * Check if user has exceeded violation threshold
   */
  private async checkUserViolationThreshold(userId: string): Promise<void> {
    const violationCount = this.userBlockCounts.get(userId) || 0;
    
    // Define thresholds
    const warningThreshold = 3;
    const suspensionThreshold = 5;
    const banThreshold = 10;

    if (violationCount >= banThreshold) {
      logger.error('User exceeded ban threshold', {
        userId,
        violationCount,
        threshold: banThreshold
      });
      // In a real implementation, this would trigger account suspension
    } else if (violationCount >= suspensionThreshold) {
      logger.warn('User exceeded suspension threshold', {
        userId,
        violationCount,
        threshold: suspensionThreshold
      });
      // In a real implementation, this would trigger temporary suspension
    } else if (violationCount >= warningThreshold) {
      logger.warn('User exceeded warning threshold', {
        userId,
        violationCount,
        threshold: warningThreshold
      });
      // In a real implementation, this would send a warning to the user
    }
  }
}