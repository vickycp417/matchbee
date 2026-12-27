import crypto from 'crypto';
import { logger } from '../../../utils/logger';
import { ContentScanResult, ModerationAction } from '../../../types/security';

export interface ModerationQueueItem {
  queueId: string;
  contentId: string;
  contentType: 'text' | 'image' | 'video' | 'audio';
  content?: string;
  fileUrl?: string;
  userId?: string;
  source: 'chat' | 'profile' | 'post' | 'comment';
  scanResult: ContentScanResult;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_review' | 'approved' | 'rejected' | 'escalated';
  assignedTo?: string;
  createdAt: Date;
  updatedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewNotes?: string;
  escalationReason?: string;
  metadata?: Record<string, any>;
}

export interface ModerationDecision {
  decision: 'approve' | 'reject' | 'escalate';
  reason: string;
  reviewerId: string;
  notes?: string;
  escalationReason?: string;
}

export interface QueueStats {
  totalItems: number;
  pendingItems: number;
  inReviewItems: number;
  approvedItems: number;
  rejectedItems: number;
  escalatedItems: number;
  averageReviewTime: number;
  oldestPendingItem?: Date;
}

export class ModerationQueueService {
  private queue: Map<string, ModerationQueueItem> = new Map();
  private reviewerAssignments: Map<string, string[]> = new Map(); // reviewerId -> queueIds

  /**
   * Add item to moderation queue
   */
  async addToQueue(
    contentId: string,
    contentType: 'text' | 'image' | 'video' | 'audio',
    scanResult: ContentScanResult,
    options: {
      content?: string;
      fileUrl?: string;
      userId?: string;
      source: 'chat' | 'profile' | 'post' | 'comment';
      metadata?: Record<string, any>;
    }
  ): Promise<ModerationQueueItem> {
    const queueId = crypto.randomUUID();
    const priority = this.determinePriority(scanResult);

    const queueItem: ModerationQueueItem = {
      queueId,
      contentId,
      contentType,
      content: options.content,
      fileUrl: options.fileUrl,
      userId: options.userId,
      source: options.source,
      scanResult,
      priority,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: options.metadata
    };

    this.queue.set(queueId, queueItem);

    logger.info('Item added to moderation queue', {
      queueId,
      contentId,
      contentType,
      priority,
      confidence: scanResult.confidence,
      flagCount: scanResult.flags.length
    });

    return queueItem;
  }

  /**
   * Get next item for review
   */
  async getNextItemForReview(reviewerId: string): Promise<ModerationQueueItem | null> {
    // Find highest priority pending item not assigned to this reviewer
    const pendingItems = Array.from(this.queue.values())
      .filter(item => 
        item.status === 'pending' && 
        item.assignedTo !== reviewerId
      )
      .sort((a, b) => {
        // Sort by priority first, then by creation time
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
        if (priorityDiff !== 0) return priorityDiff;
        
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

    if (pendingItems.length === 0) {
      return null;
    }

    const item = pendingItems[0];
    
    // Assign to reviewer
    item.assignedTo = reviewerId;
    item.status = 'in_review';
    item.updatedAt = new Date();

    // Track assignment
    if (!this.reviewerAssignments.has(reviewerId)) {
      this.reviewerAssignments.set(reviewerId, []);
    }
    this.reviewerAssignments.get(reviewerId)!.push(item.queueId);

    logger.info('Item assigned for review', {
      queueId: item.queueId,
      reviewerId,
      priority: item.priority
    });

    return item;
  }

  /**
   * Submit moderation decision
   */
  async submitDecision(
    queueId: string,
    decision: ModerationDecision
  ): Promise<ModerationQueueItem> {
    const item = this.queue.get(queueId);
    if (!item) {
      throw new Error(`Queue item not found: ${queueId}`);
    }

    if (item.status !== 'in_review') {
      throw new Error(`Item is not in review status: ${item.status}`);
    }

    // Update item based on decision
    item.status = decision.decision === 'approve' ? 'approved' : 
                  decision.decision === 'reject' ? 'rejected' : 'escalated';
    item.reviewedAt = new Date();
    item.reviewedBy = decision.reviewerId;
    item.reviewNotes = decision.notes;
    item.updatedAt = new Date();

    if (decision.decision === 'escalate') {
      item.escalationReason = decision.escalationReason;
      item.priority = 'urgent'; // Escalated items get urgent priority
    }

    // Remove from reviewer assignments
    const assignments = this.reviewerAssignments.get(decision.reviewerId);
    if (assignments) {
      const index = assignments.indexOf(queueId);
      if (index > -1) {
        assignments.splice(index, 1);
      }
    }

    logger.info('Moderation decision submitted', {
      queueId,
      decision: decision.decision,
      reviewerId: decision.reviewerId,
      reason: decision.reason
    });

    return item;
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(): Promise<QueueStats> {
    const items = Array.from(this.queue.values());
    
    const stats: QueueStats = {
      totalItems: items.length,
      pendingItems: items.filter(i => i.status === 'pending').length,
      inReviewItems: items.filter(i => i.status === 'in_review').length,
      approvedItems: items.filter(i => i.status === 'approved').length,
      rejectedItems: items.filter(i => i.status === 'rejected').length,
      escalatedItems: items.filter(i => i.status === 'escalated').length,
      averageReviewTime: 0
    };

    // Calculate average review time
    const reviewedItems = items.filter(i => i.reviewedAt && i.createdAt);
    if (reviewedItems.length > 0) {
      const totalReviewTime = reviewedItems.reduce((sum, item) => {
        return sum + (item.reviewedAt!.getTime() - item.createdAt.getTime());
      }, 0);
      stats.averageReviewTime = totalReviewTime / reviewedItems.length;
    }

    // Find oldest pending item
    const pendingItems = items.filter(i => i.status === 'pending');
    if (pendingItems.length > 0) {
      stats.oldestPendingItem = pendingItems.reduce((oldest, item) => 
        item.createdAt < oldest ? item.createdAt : oldest, 
        pendingItems[0].createdAt
      );
    }

    return stats;
  }

  /**
   * Get items by status
   */
  async getItemsByStatus(
    status: ModerationQueueItem['status'],
    limit: number = 50,
    offset: number = 0
  ): Promise<ModerationQueueItem[]> {
    return Array.from(this.queue.values())
      .filter(item => item.status === status)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);
  }

  /**
   * Get items assigned to reviewer
   */
  async getReviewerItems(reviewerId: string): Promise<ModerationQueueItem[]> {
    const assignedIds = this.reviewerAssignments.get(reviewerId) || [];
    return assignedIds
      .map(id => this.queue.get(id))
      .filter((item): item is ModerationQueueItem => item !== undefined)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  /**
   * Get item by queue ID
   */
  async getItem(queueId: string): Promise<ModerationQueueItem | null> {
    return this.queue.get(queueId) || null;
  }

  /**
   * Search queue items
   */
  async searchItems(criteria: {
    userId?: string;
    contentType?: string;
    source?: string;
    priority?: string;
    status?: string;
    dateFrom?: Date;
    dateTo?: Date;
  }): Promise<ModerationQueueItem[]> {
    return Array.from(this.queue.values()).filter(item => {
      if (criteria.userId && item.userId !== criteria.userId) return false;
      if (criteria.contentType && item.contentType !== criteria.contentType) return false;
      if (criteria.source && item.source !== criteria.source) return false;
      if (criteria.priority && item.priority !== criteria.priority) return false;
      if (criteria.status && item.status !== criteria.status) return false;
      if (criteria.dateFrom && item.createdAt < criteria.dateFrom) return false;
      if (criteria.dateTo && item.createdAt > criteria.dateTo) return false;
      return true;
    }).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Bulk approve items
   */
  async bulkApprove(
    queueIds: string[],
    reviewerId: string,
    reason: string
  ): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const queueId of queueIds) {
      try {
        await this.submitDecision(queueId, {
          decision: 'approve',
          reason,
          reviewerId
        });
        success.push(queueId);
      } catch (error) {
        failed.push(queueId);
        logger.error('Failed to bulk approve item', {
          queueId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Bulk approval completed', {
      reviewerId,
      successCount: success.length,
      failedCount: failed.length
    });

    return { success, failed };
  }

  /**
   * Bulk reject items
   */
  async bulkReject(
    queueIds: string[],
    reviewerId: string,
    reason: string
  ): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const queueId of queueIds) {
      try {
        await this.submitDecision(queueId, {
          decision: 'reject',
          reason,
          reviewerId
        });
        success.push(queueId);
      } catch (error) {
        failed.push(queueId);
        logger.error('Failed to bulk reject item', {
          queueId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    logger.info('Bulk rejection completed', {
      reviewerId,
      successCount: success.length,
      failedCount: failed.length
    });

    return { success, failed };
  }

  /**
   * Get reviewer performance stats
   */
  async getReviewerStats(reviewerId: string): Promise<{
    totalReviewed: number;
    approved: number;
    rejected: number;
    escalated: number;
    averageReviewTime: number;
    currentAssignments: number;
  }> {
    const items = Array.from(this.queue.values())
      .filter(item => item.reviewedBy === reviewerId);

    const currentAssignments = this.reviewerAssignments.get(reviewerId)?.length || 0;

    const stats = {
      totalReviewed: items.length,
      approved: items.filter(i => i.status === 'approved').length,
      rejected: items.filter(i => i.status === 'rejected').length,
      escalated: items.filter(i => i.status === 'escalated').length,
      averageReviewTime: 0,
      currentAssignments
    };

    // Calculate average review time
    const reviewedItems = items.filter(i => i.reviewedAt && i.createdAt);
    if (reviewedItems.length > 0) {
      const totalReviewTime = reviewedItems.reduce((sum, item) => {
        return sum + (item.reviewedAt!.getTime() - item.createdAt.getTime());
      }, 0);
      stats.averageReviewTime = totalReviewTime / reviewedItems.length;
    }

    return stats;
  }

  /**
   * Clean up old completed items
   */
  async cleanupOldItems(retentionDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const itemsToRemove = Array.from(this.queue.entries())
      .filter(([_, item]) => 
        (item.status === 'approved' || item.status === 'rejected') &&
        item.updatedAt < cutoffDate
      );

    for (const [queueId, _] of itemsToRemove) {
      this.queue.delete(queueId);
    }

    logger.info('Moderation queue cleanup completed', {
      removedCount: itemsToRemove.length,
      retentionDays
    });

    return itemsToRemove.length;
  }

  /**
   * Determine priority based on scan result
   */
  private determinePriority(scanResult: ContentScanResult): 'low' | 'medium' | 'high' | 'urgent' {
    const confidence = scanResult.confidence;
    const hasBlockAction = scanResult.moderationActions.some(a => a.action === 'block');

    if (hasBlockAction || confidence >= 0.9) {
      return 'urgent';
    } else if (confidence >= 0.7) {
      return 'high';
    } else if (confidence >= 0.5) {
      return 'medium';
    } else {
      return 'low';
    }
  }
}