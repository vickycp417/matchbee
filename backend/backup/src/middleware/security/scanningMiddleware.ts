import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../../utils/logger';
import { MalwareScanningService } from '../../services/security/scanning/malwareScanningService';
import { ContentModerationService } from '../../services/security/scanning/contentModerationService';
import { QuarantineService } from '../../services/security/scanning/quarantineService';
import { SecurityCertificateService } from '../../services/security/scanning/securityCertificateService';
import { ContentBlockingService } from '../../services/security/scanning/contentBlockingService';
import { ModerationQueueService } from '../../services/security/scanning/moderationQueueService';
import { ScanStatus, ThreatType } from '../../types/security';

export interface ScanningMiddlewareConfig {
  enableMalwareScanning: boolean;
  enableContentModeration: boolean;
  enableQuarantine: boolean;
  enableCertificates: boolean;
  blockOnThreat: boolean;
  queueForReview: boolean;
  scanTimeout: number;
}

export interface ScanningContext {
  userId?: string;
  source: 'chat' | 'profile' | 'post' | 'comment';
  metadata?: Record<string, any>;
}

export class ScanningMiddleware {
  private malwareScanner: MalwareScanningService;
  private contentModerator: ContentModerationService;
  private quarantineService: QuarantineService;
  private certificateService: SecurityCertificateService;
  private blockingService: ContentBlockingService;
  private queueService: ModerationQueueService;
  private config: ScanningMiddlewareConfig;

  constructor(config?: Partial<ScanningMiddlewareConfig>) {
    this.config = {
      enableMalwareScanning: true,
      enableContentModeration: true,
      enableQuarantine: true,
      enableCertificates: true,
      blockOnThreat: true,
      queueForReview: true,
      scanTimeout: 30000,
      ...config
    };

    this.malwareScanner = new MalwareScanningService();
    this.contentModerator = new ContentModerationService();
    this.quarantineService = new QuarantineService();
    this.certificateService = new SecurityCertificateService();
    this.blockingService = new ContentBlockingService();
    this.queueService = new ModerationQueueService();
  }

  /**
   * Initialize scanning services
   */
  async initialize(): Promise<void> {
    if (this.config.enableQuarantine) {
      await this.quarantineService.initialize();
    }
    logger.info('Scanning middleware initialized', this.config);
  }

  /**
   * Scan uploaded file middleware
   */
  scanUploadedFile = (context: ScanningContext) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const file = req.file;
        if (!file) {
          return next();
        }

        const fileId = crypto.randomUUID();
        const fileHash = crypto.createHash('sha256').update(file.buffer).digest('hex');

        logger.info('Starting file scan', {
          fileId,
          filename: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          userId: context.userId,
          source: context.source
        });

        // Perform malware scanning
        let malwareScanResult = null;
        if (this.config.enableMalwareScanning) {
          malwareScanResult = await this.malwareScanner.scanFile(
            file.buffer,
            file.originalname,
            file.mimetype
          );

          // Handle malware detection
          if (!malwareScanResult.clean) {
            await this.handleMalwareDetection(
              fileId,
              file,
              malwareScanResult,
              context
            );

            if (this.config.blockOnThreat) {
              return res.status(403).json({
                success: false,
                error: {
                  code: 'MALWARE_DETECTED',
                  message: 'File contains malware and has been blocked',
                  scanId: malwareScanResult.scanId
                }
              });
            }
          }
        }

        // Perform content moderation for images/videos
        let moderationResult = null;
        if (this.config.enableContentModeration && this.isMediaFile(file.mimetype)) {
          if (file.mimetype.startsWith('image/')) {
            moderationResult = await this.contentModerator.moderateImage(
              file.buffer,
              file.originalname,
              {
                userId: context.userId,
                contentType: 'image',
                source: context.source,
                metadata: context.metadata
              }
            );
          } else if (file.mimetype.startsWith('video/')) {
            moderationResult = await this.contentModerator.moderateVideo(
              file.buffer,
              file.originalname,
              {
                userId: context.userId,
                contentType: 'video',
                source: context.source,
                metadata: context.metadata
              }
            );
          }

          // Handle inappropriate content
          if (moderationResult && !moderationResult.appropriate) {
            await this.handleInappropriateContent(
              fileId,
              file,
              moderationResult,
              context
            );

            const shouldBlock = moderationResult.moderationActions.some(
              action => action.action === 'block'
            );

            if (shouldBlock && this.config.blockOnThreat) {
              return res.status(403).json({
                success: false,
                error: {
                  code: 'INAPPROPRIATE_CONTENT',
                  message: 'Content violates community guidelines',
                  scanId: moderationResult.scanId
                }
              });
            }
          }
        }

        // Generate security certificate for clean files
        if (this.config.enableCertificates && 
            (!malwareScanResult || malwareScanResult.clean) &&
            (!moderationResult || moderationResult.appropriate)) {
          
          const certificate = await this.certificateService.generateSecurityCertificate(
            fileId,
            file.originalname,
            fileHash,
            malwareScanResult || {
              scanId: crypto.randomUUID(),
              clean: true,
              threats: [],
              timestamp: Date.now(),
              scanDuration: 0,
              status: ScanStatus.CLEAN,
              engineResults: []
            },
            context.userId
          );

          // Attach certificate to request for downstream use
          (req as any).securityCertificate = certificate;
        }

        // Attach scan results to request
        (req as any).scanResults = {
          fileId,
          fileHash,
          malwareScan: malwareScanResult,
          contentModeration: moderationResult
        };

        logger.info('File scan completed', {
          fileId,
          malwareClean: !malwareScanResult || malwareScanResult.clean,
          contentAppropriate: !moderationResult || moderationResult.appropriate
        });

        next();

      } catch (error) {
        logger.error('File scanning failed', {
          filename: req.file?.originalname,
          error: error instanceof Error ? error.message : 'Unknown error'
        });

        // In case of scanning error, decide whether to block or allow
        if (this.config.blockOnThreat) {
          return res.status(500).json({
            success: false,
            error: {
              code: 'SCAN_ERROR',
              message: 'File scanning failed. Please try again.'
            }
          });
        }

        next();
      }
    };
  };

  /**
   * Scan text content middleware
   */
  scanTextContent = (context: ScanningContext) => {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const textContent = this.extractTextFromRequest(req);
        if (!textContent || textContent.trim().length === 0) {
          return next();
        }

        logger.info('Starting text content scan', {
          textLength: textContent.length,
          userId: context.userId,
          source: context.source
        });

        // Perform content moderation
        if (this.config.enableContentModeration) {
          const moderationResult = await this.contentModerator.moderateText(
            textContent,
            {
              userId: context.userId,
              contentType: 'text',
              source: context.source,
              metadata: context.metadata
            }
          );

          // Handle inappropriate content
          if (!moderationResult.appropriate) {
            await this.handleInappropriateTextContent(
              textContent,
              moderationResult,
              context
            );

            const shouldBlock = moderationResult.moderationActions.some(
              action => action.action === 'block'
            );

            if (shouldBlock && this.config.blockOnThreat) {
              return res.status(403).json({
                success: false,
                error: {
                  code: 'INAPPROPRIATE_CONTENT',
                  message: 'Message violates community guidelines',
                  scanId: moderationResult.scanId
                }
              });
            }
          }

          // Attach moderation result to request
          (req as any).textModerationResult = moderationResult;
        }

        logger.info('Text content scan completed', {
          textLength: textContent.length,
          appropriate: (req as any).textModerationResult?.appropriate !== false
        });

        next();

      } catch (error) {
        logger.error('Text content scanning failed', {
          error: error instanceof Error ? error.message : 'Unknown error'
        });

        if (this.config.blockOnThreat) {
          return res.status(500).json({
            success: false,
            error: {
              code: 'SCAN_ERROR',
              message: 'Content scanning failed. Please try again.'
            }
          });
        }

        next();
      }
    };
  };

  /**
   * Handle malware detection
   */
  private async handleMalwareDetection(
    fileId: string,
    file: Express.Multer.File,
    scanResult: any,
    context: ScanningContext
  ): Promise<void> {
    try {
      // Quarantine the file
      if (this.config.enableQuarantine) {
        await this.quarantineService.quarantineFile(
          fileId,
          file.buffer,
          file.originalname,
          `Malware detected: ${scanResult.threats.map((t: any) => t.name).join(', ')}`,
          {
            userId: context.userId,
            source: context.source,
            scanResult,
            mimeType: file.mimetype,
            fileSize: file.size
          }
        );
      }

      logger.error('Malware detected and quarantined', {
        fileId,
        filename: file.originalname,
        threats: scanResult.threats,
        userId: context.userId
      });

    } catch (error) {
      logger.error('Failed to handle malware detection', {
        fileId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Handle inappropriate content detection
   */
  private async handleInappropriateContent(
    fileId: string,
    file: Express.Multer.File,
    moderationResult: any,
    context: ScanningContext
  ): Promise<void> {
    try {
      const shouldBlock = moderationResult.moderationActions.some(
        (action: any) => action.action === 'block'
      );

      const shouldQueue = moderationResult.moderationActions.some(
        (action: any) => action.action === 'review'
      );

      if (shouldBlock) {
        // Block the content
        await this.blockingService.blockContent(
          fileId,
          file.mimetype.startsWith('image/') ? 'image' : 'video',
          moderationResult,
          {
            userId: context.userId,
            source: context.source,
            blockedBy: 'system',
            metadata: {
              filename: file.originalname,
              mimeType: file.mimetype,
              fileSize: file.size
            }
          }
        );
      } else if (shouldQueue && this.config.queueForReview) {
        // Add to moderation queue
        await this.queueService.addToQueue(
          fileId,
          file.mimetype.startsWith('image/') ? 'image' : 'video',
          moderationResult,
          {
            fileUrl: `temp://${fileId}`, // Temporary URL for review
            userId: context.userId,
            source: context.source,
            metadata: {
              filename: file.originalname,
              mimeType: file.mimetype,
              fileSize: file.size
            }
          }
        );
      }

      logger.warn('Inappropriate content detected', {
        fileId,
        filename: file.originalname,
        flags: moderationResult.flags,
        confidence: moderationResult.confidence,
        actions: moderationResult.moderationActions.map((a: any) => a.action),
        userId: context.userId
      });

    } catch (error) {
      logger.error('Failed to handle inappropriate content', {
        fileId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Handle inappropriate text content
   */
  private async handleInappropriateTextContent(
    textContent: string,
    moderationResult: any,
    context: ScanningContext
  ): Promise<void> {
    try {
      const contentId = crypto.randomUUID();
      const shouldBlock = moderationResult.moderationActions.some(
        (action: any) => action.action === 'block'
      );

      const shouldQueue = moderationResult.moderationActions.some(
        (action: any) => action.action === 'review'
      );

      if (shouldBlock) {
        // Block the content
        await this.blockingService.blockContent(
          contentId,
          'text',
          moderationResult,
          {
            userId: context.userId,
            source: context.source,
            blockedBy: 'system',
            metadata: {
              textLength: textContent.length,
              textPreview: textContent.substring(0, 100)
            }
          }
        );
      } else if (shouldQueue && this.config.queueForReview) {
        // Add to moderation queue
        await this.queueService.addToQueue(
          contentId,
          'text',
          moderationResult,
          {
            content: textContent,
            userId: context.userId,
            source: context.source
          }
        );
      }

      logger.warn('Inappropriate text content detected', {
        contentId,
        textLength: textContent.length,
        flags: moderationResult.flags,
        confidence: moderationResult.confidence,
        actions: moderationResult.moderationActions.map((a: any) => a.action),
        userId: context.userId
      });

    } catch (error) {
      logger.error('Failed to handle inappropriate text content', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Extract text content from request
   */
  private extractTextFromRequest(req: Request): string | null {
    // Check common text fields
    const textFields = ['message', 'content', 'text', 'description', 'bio', 'caption'];
    
    for (const field of textFields) {
      if (req.body[field] && typeof req.body[field] === 'string') {
        return req.body[field];
      }
    }

    return null;
  }

  /**
   * Check if file is a media file that should be moderated
   */
  private isMediaFile(mimeType: string): boolean {
    return mimeType.startsWith('image/') || 
           mimeType.startsWith('video/') || 
           mimeType.startsWith('audio/');
  }

  /**
   * Get scanning statistics
   */
  async getStats(): Promise<{
    malwareScans: any;
    contentModeration: any;
    quarantine: any;
    blocking: any;
    queue: any;
  }> {
    const [quarantineStats, blockingStats, queueStats] = await Promise.all([
      this.quarantineService.getQuarantineStats(),
      this.blockingService.getBlockingStats(),
      this.queueService.getQueueStats()
    ]);

    return {
      malwareScans: await this.malwareScanner.getEngineStatus(),
      contentModeration: await this.contentModerator.getModerationStats(),
      quarantine: quarantineStats,
      blocking: blockingStats,
      queue: queueStats
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ScanningMiddlewareConfig>): void {
    this.config = { ...this.config, ...newConfig };
    logger.info('Scanning middleware configuration updated', this.config);
  }
}

// Create default instance
export const scanningMiddleware = new ScanningMiddleware();

// Convenience functions for common use cases
export const scanChatMedia = (userId?: string) => 
  scanningMiddleware.scanUploadedFile({
    userId,
    source: 'chat'
  });

export const scanProfileImage = (userId?: string) => 
  scanningMiddleware.scanUploadedFile({
    userId,
    source: 'profile'
  });

export const scanPostContent = (userId?: string) => 
  scanningMiddleware.scanTextContent({
    userId,
    source: 'post'
  });

export const scanChatMessage = (userId?: string) => 
  scanningMiddleware.scanTextContent({
    userId,
    source: 'chat'
  });