import { Request, Response, NextFunction } from 'express';
import { FraudDetectionService, TransactionValidator } from '../../services/security/fraud';
import { AuditLogService } from '../../services/security/audit';
import PointTransaction from '../../models/PointTransaction';
import User from '../../models/User';

export interface FraudPreventionConfig {
  enabled: boolean;
  blockThreshold: number; // Risk score threshold for blocking
  reviewThreshold: number; // Risk score threshold for review
  rateLimitEnabled: boolean;
  auditEnabled: boolean;
  bypassRoles?: string[]; // Roles that can bypass fraud checks
}

export interface TransactionRequest extends Request {
  body: {
    userId: string;
    type: 'earned' | 'spent';
    amount: number;
    reason: string;
    category: string;
    metadata?: Record<string, any>;
    source?: string;
  };
  user?: {
    id: string;
    role?: string;
    email: string;
  };
  fraudValidation?: any;
}

export class FraudPreventionMiddleware {
  private fraudDetection: FraudDetectionService;
  private transactionValidator: TransactionValidator;
  private auditService: AuditLogService;
  private config: FraudPreventionConfig;

  constructor(config: Partial<FraudPreventionConfig> = {}) {
    this.fraudDetection = new FraudDetectionService();
    this.transactionValidator = new TransactionValidator();
    this.auditService = new AuditLogService();
    
    this.config = {
      enabled: true,
      blockThreshold: 80,
      reviewThreshold: 50,
      rateLimitEnabled: true,
      auditEnabled: true,
      ...config
    };
  }

  /**
   * Main fraud prevention middleware
   */
  preventFraud = async (req: TransactionRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Skip if fraud prevention is disabled
      if (!this.config.enabled) {
        return next();
      }

      // Skip for bypass roles
      if (this.config.bypassRoles && req.user?.role && this.config.bypassRoles.includes(req.user.role)) {
        await this.auditBypass(req);
        return next();
      }

      // Validate transaction request
      const validationResult = await this.transactionValidator.validateTransaction({
        userId: req.body.userId,
        type: req.body.type,
        amount: req.body.amount,
        reason: req.body.reason,
        category: req.body.category,
        metadata: req.body.metadata,
        source: req.body.source || 'api',
        ipAddress: this.getClientIP(req as Request),
        userAgent: req.get('User-Agent')
      });

      // Store validation result for use in controllers
      req.fraudValidation = validationResult;

      // Handle validation failures
      if (!validationResult.isValid) {
        await this.handleValidationFailure(req, res, validationResult);
        return;
      }

      // Handle fraud detection results
      if (validationResult.fraudResult) {
        const handled = await this.handleFraudResult(req, res, validationResult.fraudResult);
        if (handled) return;
      }

      // Log successful validation
      if (this.config.auditEnabled) {
        await this.auditValidation(req, validationResult);
      }

      next();

    } catch (error) {
      console.error('Fraud prevention middleware error:', error);
      
      // Log the error
      if (this.config.auditEnabled) {
        await this.auditError(req, error as Error);
      }

      // In case of error, be conservative and block
      res.status(500).json({
        success: false,
        error: 'FRAUD_CHECK_ERROR',
        message: 'Unable to validate transaction security',
        code: 'SECURITY_ERROR'
      });
    }
  };

  /**
   * Rate limiting middleware for transactions
   */
  rateLimit = async (req: TransactionRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.config.rateLimitEnabled) {
        return next();
      }

      const userId = req.body.userId;
      const clientIP = this.getClientIP(req as Request);

      // Check user-based rate limits
      const userLimitExceeded = await this.checkUserRateLimit(userId);
      if (userLimitExceeded) {
        res.status(429).json({
          success: false,
          error: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many transactions. Please try again later.',
          retryAfter: 300 // 5 minutes
        });
        return;
      }

      // Check IP-based rate limits
      const ipLimitExceeded = await this.checkIPRateLimit(clientIP);
      if (ipLimitExceeded) {
        res.status(429).json({
          success: false,
          error: 'IP_RATE_LIMIT_EXCEEDED',
          message: 'Too many requests from this IP. Please try again later.',
          retryAfter: 600 // 10 minutes
        });
        return;
      }

      next();

    } catch (error) {
      console.error('Rate limiting error:', error);
      next(); // Continue on rate limit check error
    }
  };

  /**
   * Account management middleware for suspicious accounts
   */
  accountManagement = async (req: TransactionRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.body.userId;

      // Check if account is flagged or suspended
      const user = await User.findById(userId).select('profileStatus gamificationProfile').populate('gamificationProfile');
      
      if (!user) {
        res.status(404).json({
          success: false,
          error: 'USER_NOT_FOUND',
          message: 'User account not found'
        });
        return;
      }

      if (!user.gamificationProfile) {
        res.status(403).json({
          success: false,
          error: 'GAMIFICATION_NOT_ENABLED',
          message: 'Gamification is not enabled for this account'
        });
        return;
      }

      // Check for temporary suspension due to fraud
      const suspensionStatus = await this.checkFraudSuspension(userId);
      if (suspensionStatus.isSuspended) {
        res.status(403).json({
          success: false,
          error: 'FRAUD_SUSPENSION',
          message: 'Account temporarily suspended due to suspicious activity',
          suspendedUntil: suspensionStatus.suspendedUntil,
          reason: suspensionStatus.reason
        });
        return;
      }

      next();

    } catch (error) {
      console.error('Account management error:', error);
      next(); // Continue on account check error
    }
  };

  /**
   * Handle validation failure
   */
  private async handleValidationFailure(
    req: TransactionRequest,
    res: Response,
    validationResult: any
  ): Promise<void> {
    const primaryError = validationResult.errors[0];
    
    // Log validation failure
    if (this.config.auditEnabled) {
      await this.auditService.logTransactionActivity(
        {
          transactionId: `failed_${Date.now()}`,
          userId: req.body.userId,
          type: req.body.type,
          amount: req.body.amount,
          category: req.body.category,
          reason: req.body.reason,
          status: 'failed'
        } as any,
        'create' as any,
        req.body.userId,
        {
          description: 'Transaction validation failed',
          outcome: 'failure',
          errorMessage: primaryError.message
        },
        { severity: 'medium' as any }
      );
    }

    res.status(400).json({
      success: false,
      error: primaryError.code,
      message: primaryError.message,
      details: validationResult.errors,
      warnings: validationResult.warnings,
      validationChecks: validationResult.validationChecks
    });
  }

  /**
   * Handle fraud detection result
   */
  private async handleFraudResult(
    req: TransactionRequest,
    res: Response,
    fraudResult: any
  ): Promise<boolean> {
    const { riskScore, recommendedAction, flags, reason } = fraudResult;

    // Log fraud detection
    if (this.config.auditEnabled) {
      await this.auditService.logFraudDetection(
        req.body.userId,
        `pending_${Date.now()}`,
        riskScore,
        flags,
        recommendedAction === 'block' ? 'blocked' : 'detected'
      );
    }

    // Block high-risk transactions
    if (recommendedAction === 'block' || riskScore >= this.config.blockThreshold) {
      res.status(403).json({
        success: false,
        error: 'TRANSACTION_BLOCKED',
        message: 'Transaction blocked due to security concerns',
        riskScore,
        reason,
        flags: flags.map((f: any) => ({
          type: f.type,
          severity: f.severity,
          description: f.description
        }))
      });
      return true;
    }

    // Flag for review
    if (recommendedAction === 'review' || riskScore >= this.config.reviewThreshold) {
      // Add review flag to request for controller to handle
      req.fraudValidation!.fraudResult!.needsReview = true;
      
      // Continue processing but mark for review
      return false;
    }

    return false;
  }

  /**
   * Check user-based rate limits
   */
  private async checkUserRateLimit(userId: string): Promise<boolean> {
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    
    const hourlyCount = await PointTransaction.countDocuments({
      userId,
      createdAt: { $gte: hourAgo },
      status: { $in: ['pending', 'completed'] }
    });

    return hourlyCount >= 50; // Max 50 transactions per hour
  }

  /**
   * Check IP-based rate limits
   */
  private async checkIPRateLimit(ipAddress: string): Promise<boolean> {
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    
    const hourlyCount = await PointTransaction.countDocuments({
      ipAddress,
      createdAt: { $gte: hourAgo },
      status: { $in: ['pending', 'completed'] }
    });

    return hourlyCount >= 100; // Max 100 transactions per IP per hour
  }

  /**
   * Check if user is temporarily suspended due to fraud
   */
  private async checkFraudSuspension(userId: string): Promise<{
    isSuspended: boolean;
    suspendedUntil?: Date;
    reason?: string;
  }> {
    // This would check a fraud suspension collection
    // For now, return not suspended
    return { isSuspended: false };
  }

  /**
   * Get client IP address
   */
  private getClientIP(req: Request): string {
    return (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
           req.connection.remoteAddress ||
           req.socket.remoteAddress ||
           'unknown';
  }

  /**
   * Audit bypass event
   */
  private async auditBypass(req: TransactionRequest): Promise<void> {
    await this.auditService.logAdminAction(
      req.user!.id,
      'approve' as any,
      'point_transaction' as any,
      'bypass',
      {
        description: 'Fraud prevention bypassed due to user role',
        outcome: 'success'
      },
      {
        source: 'system' as any,
        severity: 'medium' as any,
        category: 'fraud_bypass'
      }
    );
  }

  /**
   * Audit validation success
   */
  private async auditValidation(req: TransactionRequest, result: any): Promise<void> {
    const riskScore = result.fraudResult?.riskScore || 0;
    
    await this.auditService.createAuditLog({
      userId: new (require('mongoose')).Types.ObjectId(req.body.userId),
      action: 'fraud_detection' as any,
      resourceType: 'point_transaction' as any,
      details: {
        description: 'Transaction passed fraud validation',
        outcome: 'success',
        newValues: {
          riskScore,
          validationChecks: result.validationChecks
        }
      },
      metadata: {
        source: 'system' as any,
        severity: riskScore > 30 ? 'medium' : 'low' as any,
        category: 'fraud_validation'
      },
      timestamp: new Date(),
      ipAddress: this.getClientIP(req as Request),
      userAgent: req.get('User-Agent')
    });
  }

  /**
   * Audit error event
   */
  private async auditError(req: TransactionRequest, error: Error): Promise<void> {
    await this.auditService.createAuditLog({
      userId: new (require('mongoose')).Types.ObjectId(req.body.userId),
      action: 'fraud_detection' as any,
      resourceType: 'system' as any,
      details: {
        description: 'Fraud prevention middleware error',
        outcome: 'failure',
        errorMessage: error.message
      },
      metadata: {
        source: 'system' as any,
        severity: 'high' as any,
        category: 'system_error'
      },
      timestamp: new Date(),
      ipAddress: this.getClientIP(req as Request),
      userAgent: req.get('User-Agent')
    });
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<FraudPreventionConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): FraudPreventionConfig {
    return { ...this.config };
  }
}

// Default middleware instance
export const fraudPreventionMiddleware = new FraudPreventionMiddleware();

// Individual middleware functions for easy use
export const preventFraud = fraudPreventionMiddleware.preventFraud;
export const rateLimit = fraudPreventionMiddleware.rateLimit;
export const accountManagement = fraudPreventionMiddleware.accountManagement;