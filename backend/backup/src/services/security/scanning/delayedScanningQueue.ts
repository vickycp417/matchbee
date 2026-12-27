import crypto from 'crypto';
import { logger } from '../../../utils/logger';
import { MalwareScanningService } from './malwareScanningService';
import { ContentModerationService } from './contentModerationService';
import { QuarantineService } from './quarantineService';
import { SecurityCertificateService } from './securityCertificateService';
import { ContentBlockingService } from './contentBlockingService';
import { ScanStatus } from '../../../types/security';

export interface DelayedScanItem {
  scanId: string;
  fileId: string;
  filename: string;
  fileBuffer: Buffer;
  mimeType: string;
  userId?: string;
  source: 'chat' | 'profile' | 'post' | 'comment';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'scanning' | 'completed' | 'failed';
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  retryCount: number;
  maxRetries: number;
  metadata?: Record<string, any>;
}

export interface ScanQueueConfig {
  maxConcurrentScans: number;
  maxRetries: number;
  retryDelay: number;
  queueProcessInterval: number;
  maxQueueSize: number;
  priorityWeights: Record<string, number>;
}

export class DelayedScanningQueue {
  private queue: Map<string, DelayedScanItem> = new Map();
  private activeScans: Set<string> = new Set();
  private config: ScanQueueConfig;
  private processingInterval?: NodeJS.Timeout;
  private isProcessing = false;

  // Services
  private malwareScanner: MalwareScanningService;
  private contentModerator: ContentModerationService;
  private quarantineService: QuarantineService;
  private certificateService: SecurityCertificateService;
  private blockingService: ContentBlockingService;

  constructor(config?: Partial<ScanQueueConfig>) {
    this.config = {
      maxConcurrentScans: 5,
      maxRetries: 3,
      retryDelay: 5000, // 5 seconds
      queueProcessInterval: 1000, // 1 second
      maxQueueSize: 1000,
      priorityWeights: {
        urgent: 4,
        high: 3,
        medium: 2,
        low: 1
      },
      ...config
    };

    this.malwareScanner = new MalwareScanningService();
    this.contentModerator = new ContentModerationService();
    this.quarantineService = new QuarantineService();
    this.certificateService = new SecurityCertificateService();
    this.blockingService = new ContentBlockingService();
  }

  /**
   * Start the queue processor
   */
  start(): void {
    if (this.processingInterval) {
      return;
    }

    this.processingInterval = setInterval(() => {
      this.processQueue().catch(error => {
        logger.error('Queue processing error', {
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      });
    }, this.config.queueProcessInterval);

    logger.info('Delayed scanning queue started', {
      maxConcurrentScans: this.config.maxConcurrentScans,
      processInterval: this.config.queueProcessInterval
    });
  }

  /**
   * Stop the queue processor
   */
  stop(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = undefined;
    }

    logger.info('Delayed scanning queue stopped');
  }

  /**
   * Add item to scanning queue
   */
  async addToQueue(
    fileId: string,
    filename: string,
    fileBuffer: Buffer,
    mimeType: string,
    options: {
      userId?: string;
      source: 'chat' | 'profile' | 'post' | 'comment';
      priority?: 'low' | 'medium' | 'high' | 'urgent';
      metadata?: Record<string, any>;
    }
  ): Promise<string> {
    // Check queue size limit
    if (this.queue.size >= this.config.maxQueueSize) {
      throw new Error('Scanning queue is full');
    }

    const scanId = crypto.randomUUID();
    const priority = options.priority || this.determinePriority(mimeType, options.source);

    const scanItem: DelayedScanItem = {
      scanId,
      fileId,
      filename,
      fileBuffer,
      mimeType,
      userId: options.userId,
      source: options.source,
      priority,
      status: 'pending',
      createdAt: new Date(),
      retryCount: 0,
      maxRetries: this.config.maxRetries,
      metadata: options.metadata
    };

    this.queue.set(scanId, scanItem);

    logger.info('Item added to delayed scanning queue', {
      scanId,
      fileId,
      filename,
      priority,
      queueSize: this.queue.size
    });

    return scanId;
  }

  /**
   * Get scan status
   */
  async getScanStatus(scanId: string): Promise<DelayedScanItem | null> {
    return this.queue.get(scanId) || null;
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(): Promise<{
    totalItems: number;
    pendingItems: number;
    scanningItems: number;
    completedItems: number;
    failedItems: number;
    activeScans: number;
    averageWaitTime: number;
    priorityBreakdown: Record<string, number>;
  }> {
    const items = Array.from(this.queue.values());

    const stats = {
      totalItems: items.length,
      pendingItems: items.filter(i => i.status === 'pending').length,
      scanningItems: items.filter(i => i.status === 'scanning').length,
      completedItems: items.filter(i => i.status === 'completed').length,
      failedItems: items.filter(i => i.status === 'failed').length,
      activeScans: this.activeScans.size,
      averageWaitTime: 0,
      priorityBreakdown: {
        urgent: 0,
        high: 0,
        medium: 0,
        low: 0
      }
    };

    // Calculate average wait time for completed items
    const completedItems = items.filter(i => i.status === 'completed' && i.startedAt);
    if (completedItems.length > 0) {
      const totalWaitTime = completedItems.reduce((sum, item) => {
        return sum + (item.startedAt!.getTime() - item.createdAt.getTime());
      }, 0);
      stats.averageWaitTime = totalWaitTime / completedItems.length;
    }

    // Priority breakdown
    for (const item of items) {
      stats.priorityBreakdown[item.priority]++;
    }

    return stats;
  }

  /**
   * Process the queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.activeScans.size >= this.config.maxConcurrentScans) {
      return;
    }

    this.isProcessing = true;

    try {
      // Get next item to process
      const nextItem = this.getNextQueueItem();
      if (!nextItem) {
        return;
      }

      // Start scanning
      this.activeScans.add(nextItem.scanId);
      nextItem.status = 'scanning';
      nextItem.startedAt = new Date();

      // Process scan in background
      this.processScanItem(nextItem).catch(error => {
        logger.error('Scan processing failed', {
          scanId: nextItem.scanId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      });

    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Get next queue item based on priority
   */
  private getNextQueueItem(): DelayedScanItem | null {
    const pendingItems = Array.from(this.queue.values())
      .filter(item => item.status === 'pending')
      .sort((a, b) => {
        // Sort by priority first, then by creation time
        const priorityDiff = this.config.priorityWeights[b.priority] - this.config.priorityWeights[a.priority];
        if (priorityDiff !== 0) return priorityDiff;
        
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

    return pendingItems[0] || null;
  }

  /**
   * Process individual scan item
   */
  private async processScanItem(item: DelayedScanItem): Promise<void> {
    try {
      logger.info('Starting delayed scan', {
        scanId: item.scanId,
        fileId: item.fileId,
        filename: item.filename
      });

      // Perform malware scanning
      const malwareScanResult = await this.malwareScanner.scanFile(
        item.fileBuffer,
        item.filename,
        item.mimeType
      );

      // Perform content moderation if applicable
      let moderationResult = null;
      if (this.isMediaFile(item.mimeType)) {
        if (item.mimeType.startsWith('image/')) {
          moderationResult = await this.contentModerator.moderateImage(
            item.fileBuffer,
            item.filename,
            {
              userId: item.userId,
              contentType: 'image',
              source: item.source,
              metadata: item.metadata
            }
          );
        } else if (item.mimeType.startsWith('video/')) {
          moderationResult = await this.contentModerator.moderateVideo(
            item.fileBuffer,
            item.filename,
            {
              userId: item.userId,
              contentType: 'video',
              source: item.source,
              metadata: item.metadata
            }
          );
        }
      }

      // Handle scan results
      await this.handleScanResults(item, malwareScanResult, moderationResult);

      // Mark as completed
      item.status = 'completed';
      item.completedAt = new Date();

      logger.info('Delayed scan completed', {
        scanId: item.scanId,
        fileId: item.fileId,
        malwareClean: malwareScanResult.clean,
        contentAppropriate: !moderationResult || moderationResult.appropriate
      });

    } catch (error) {
      logger.error('Delayed scan failed', {
        scanId: item.scanId,
        fileId: item.fileId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      // Handle retry logic
      item.retryCount++;
      if (item.retryCount < item.maxRetries) {
        item.status = 'pending';
        // Add delay before retry
        setTimeout(() => {
          // Item will be picked up in next queue processing cycle
        }, this.config.retryDelay);
      } else {
        item.status = 'failed';
      }

    } finally {
      this.activeScans.delete(item.scanId);
    }
  }

  /**
   * Handle scan results
   */
  private async handleScanResults(
    item: DelayedScanItem,
    malwareScanResult: any,
    moderationResult: any
  ): Promise<void> {
    const fileHash = crypto.createHash('sha256').update(item.fileBuffer).digest('hex');

    // Handle malware detection
    if (!malwareScanResult.clean) {
      await this.quarantineService.quarantineFile(
        item.fileId,
        item.fileBuffer,
        item.filename,
        `Malware detected: ${malwareScanResult.threats.map((t: any) => t.name).join(', ')}`,
        {
          userId: item.userId,
          source: item.source,
          scanResult: malwareScanResult,
          mimeType: item.mimeType,
          fileSize: item.fileBuffer.length
        }
      );
    }

    // Handle inappropriate content
    if (moderationResult && !moderationResult.appropriate) {
      const shouldBlock = moderationResult.moderationActions.some(
        (action: any) => action.action === 'block'
      );

      if (shouldBlock) {
        await this.blockingService.blockContent(
          item.fileId,
          item.mimeType.startsWith('image/') ? 'image' : 'video',
          moderationResult,
          {
            userId: item.userId,
            source: item.source,
            blockedBy: 'system',
            metadata: {
              filename: item.filename,
              mimeType: item.mimeType,
              fileSize: item.fileBuffer.length,
              delayedScan: true
            }
          }
        );
      }
    }

    // Generate security certificate for clean files
    if (malwareScanResult.clean && (!moderationResult || moderationResult.appropriate)) {
      await this.certificateService.generateSecurityCertificate(
        item.fileId,
        item.filename,
        fileHash,
        malwareScanResult,
        item.userId
      );
    }
  }

  /**
   * Determine priority based on file type and source
   */
  private determinePriority(
    mimeType: string,
    source: string
  ): 'low' | 'medium' | 'high' | 'urgent' {
    // Profile images get higher priority
    if (source === 'profile') {
      return 'high';
    }

    // Executable files get urgent priority
    if (mimeType.includes('application/') || mimeType.includes('executable')) {
      return 'urgent';
    }

    // Large video files get lower priority
    if (mimeType.startsWith('video/')) {
      return 'low';
    }

    // Default priority
    return 'medium';
  }

  /**
   * Check if file is a media file
   */
  private isMediaFile(mimeType: string): boolean {
    return mimeType.startsWith('image/') || 
           mimeType.startsWith('video/') || 
           mimeType.startsWith('audio/');
  }

  /**
   * Clean up old completed/failed items
   */
  async cleanup(retentionHours: number = 24): Promise<number> {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - retentionHours);

    const itemsToRemove = Array.from(this.queue.entries())
      .filter(([_, item]) => 
        (item.status === 'completed' || item.status === 'failed') &&
        (item.completedAt || item.createdAt) < cutoffTime
      );

    for (const [scanId, _] of itemsToRemove) {
      this.queue.delete(scanId);
    }

    logger.info('Delayed scanning queue cleanup completed', {
      removedItems: itemsToRemove.length,
      retentionHours
    });

    return itemsToRemove.length;
  }

  /**
   * Cancel pending scan
   */
  async cancelScan(scanId: string): Promise<boolean> {
    const item = this.queue.get(scanId);
    if (!item || item.status !== 'pending') {
      return false;
    }

    this.queue.delete(scanId);
    logger.info('Scan cancelled', { scanId });
    return true;
  }

  /**
   * Get pending scans for user
   */
  async getUserPendingScans(userId: string): Promise<DelayedScanItem[]> {
    return Array.from(this.queue.values())
      .filter(item => item.userId === userId && item.status === 'pending')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}