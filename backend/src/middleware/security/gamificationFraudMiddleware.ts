import { Request, Response, NextFunction } from 'express';
import { ParamsDictionary } from 'express-serve-static-core';
import { FraudDetectionService, TransactionValidator } from '../../services/security/fraud';
import { AuditLogService } from '../../services/security/audit';
import User from '../../models/User';

export interface GamificationFraudConfig {
  enabled: boolean;
  blockThreshold: number;
  reviewThreshold: number;
  rateLimitEnabled: boolean;
  auditEnabled: boolean;
  bypassRoles?: string[] | boolean;
  maxPointsPerTransaction: number;
  maxTransactionsPerHour: number;
  maxTransactionsPerDay: number;
}

export interface GamificationRequest extends Request {
  body: {
    userId?: string;
    amount?: number;
    type?: 'earn' | 'spend';
    reason?: string;
    category?: string;
    challengeId?: string;
    quizId?: string;
    metadata?: Record<string, any>;
    points?: number;
    swipeCount?: number;
  };
  user?: {
    id: string;
    role?: string;
    email: string;
  };
  params: ParamsDictionary & {
    userId?: string;
    challengeId?: string;
    quizId?: string;
  };
  fraudValidation?: any;
}

export class GamificationFraudMiddleware {
  private fraudDetection: FraudDetectionService;
  private transactionValidator: TransactionValidator;
  private auditService: AuditLogService;
  private config: GamificationFraudConfig;

  constructor(config: Partial<GamificationFraudConfig> = {}) {
    this.fraudDetection = new FraudDetectionService();
    this.transactionValidator = new TransactionValidator();
    this.auditService = new AuditLogService();

    this.config = {
      enabled: true,
      blockThreshold: 75,
      reviewThreshold: 45,
      rateLimitEnabled: true,
      auditEnabled: true,
      maxPointsPerTransaction: 1000,
      maxTransactionsPerHour: 20,
      maxTransactionsPerDay: 100,
      bypassRoles: ['admin', 'moderator'],
      ...config
    };
  }

  /**
   * Fraud prevention for points earning activities
   */
  preventPointsEarningFraud = async (req: GamificationRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.config.enabled) {
        return next();
      }

      const userId = req.user?.id || req.body.userId || req.params?.userId;
      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'USER_ID_REQUIRED',
          message: 'User ID is required for fraud prevention'
        });
        return;
      }

      // Skip for bypass roles
      if (this.shouldBypassFraud(req)) {
        await this.auditBypass(req, 'points_earning');
        return next();
      }

      // Validate points earning transaction
      const validationResult = await this.validatePointsEarning(req);
      req.fraudValidation = validationResult;

      if (!validationResult.isValid) {
        await this.handleValidationFailure(req, res, validationResult, 'points_earning');
        return;
      }

      // Check for fraud patterns
      if (validationResult.fraudResult) {
        const handled = await this.handleFraudResult(req, res, validationResult.fraudResult, 'points_earning');
        if (handled) return;
      }

      // Log successful validation
      if (this.config.auditEnabled) {
        await this.auditValidation(req, validationResult, 'points_earning');
      }

      next();

    } catch (error) {
      console.error('Gamification fraud prevention error:', error);
      await this.handleMiddlewareError(req, res, error as Error, 'points_earning');
    }
  };

  /**
   * Fraud prevention for points spending activities
   */
  preventPointsSpendingFraud = async (req: GamificationRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.config.enabled) {
        return next();
      }

      const userId = req.user?.id || req.body.userId;
      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'USER_ID_REQUIRED',
          message: 'User ID is required for fraud prevention'
        });
        return;
      }

      // Skip for bypass roles
      if (this.shouldBypassFraud(req)) {
        await this.auditBypass(req, 'points_spending');
        return next();
      }

      // Validate points spending transaction
      const validationResult = await this.validatePointsSpending(req);
      req.fraudValidation = validationResult;

      if (!validationResult.isValid) {
        await this.handleValidationFailure(req, res, validationResult, 'points_spending');
        return;
      }

      // Check for fraud patterns
      if (validationResult.fraudResult) {
        const handled = await this.handleFraudResult(req, res, validationResult.fraudResult, 'points_spending');
        if (handled) return;
      }

      // Log successful validation
      if (this.config.auditEnabled) {
        await this.auditValidation(req, validationResult, 'points_spending');
      }

      next();

    } catch (error) {
      console.error('Gamification fraud prevention error:', error);
      await this.handleMiddlewareError(req, res, error as Error, 'points_spending');
    }
  };

  /**
   * Rate limiting for gamification activities
   */
  gamificationRateLimit = async (req: GamificationRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!this.config.rateLimitEnabled) {
        return next();
      }

      const userId = req.user?.id || req.body.userId;
      const clientIP = this.getClientIP(req as Request);

      // Check user-based rate limits
      if (userId) {
        const userLimitExceeded = await this.checkGamificationUserRateLimit(userId);
        if (userLimitExceeded) {
          res.status(429).json({
            success: false,
            error: 'GAMIFICATION_RATE_LIMIT_EXCEEDED',
            message: 'Too many gamification activities. Please try again later.',
            retryAfter: 300
          });
          return;
        }
      }

      // Check IP-based rate limits
      const ipLimitExceeded = await this.checkGamificationIPRateLimit(clientIP);
      if (ipLimitExceeded) {
        res.status(429).json({
          success: false,
          error: 'IP_GAMIFICATION_RATE_LIMIT_EXCEEDED',
          message: 'Too many requests from this IP. Please try again later.',
          retryAfter: 600
        });
        return;
      }

      next();

    } catch (error) {
      console.error('Gamification rate limiting error:', error);
      next(); // Continue on rate limit check error
    }
  };

  /**
   * Account management for gamification activities
   */
  gamificationAccountManagement = async (req: GamificationRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id || req.body.userId;

      if (!userId) {
        res.status(400).json({
          success: false,
          error: 'USER_ID_REQUIRED',
          message: 'User ID is required'
        });
        return;
      }

      // Check if account exists and has gamification enabled
      const user = await User.findById(userId)
        .select('profileStatus gamificationProfile')
        .populate('gamificationProfile');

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

      // Check for gamification-specific suspensions
      const suspensionStatus = await this.checkGamificationSuspension(userId);
      if (suspensionStatus.isSuspended) {
        res.status(403).json({
          success: false,
          error: 'GAMIFICATION_SUSPENDED',
          message: 'Gamification activities suspended due to suspicious activity',
          suspendedUntil: suspensionStatus.suspendedUntil,
          reason: suspensionStatus.reason
        });
        return;
      }

      next();

    } catch (error) {
      console.error('Gamification account management error:', error);
      next(); // Continue on account check error
    }
  };

  /**
   * Validate points earning transaction
   */
  private async validatePointsEarning(req: GamificationRequest): Promise<any> {
    const userId = req.user?.id || req.body.userId;
    if (!userId) {
      throw new Error('User ID is required');
    }

    const amount = this.extractPointsAmount(req);
    const reason = this.extractTransactionReason(req);
    const category = this.extractTransactionCategory(req);

    return await this.transactionValidator.validateTransaction({
      userId,
      type: 'earned',
      amount: amount || 0,
      reason,
      category,
      source: 'gamification',
      ipAddress: this.getClientIP(req as Request),
      userAgent: req.get('User-Agent'),
      metadata: {
        endpoint: req.path,
        method: req.method,
        challengeId: req.body.challengeId || req.params?.challengeId,
        quizId: req.body.quizId || req.params?.quizId
      }
    });
  }

  /**
   * Validate points spending transaction
   */
  private async validatePointsSpending(req: GamificationRequest): Promise<any> {
    const userId = req.user?.id || req.body.userId;
    if (!userId) {
      throw new Error('User ID is required');
    }

    const amount = this.extractPointsAmount(req);
    const reason = this.extractTransactionReason(req);
    const category = this.extractTransactionCategory(req);

    return await this.transactionValidator.validateTransaction({
      userId,
      type: 'spent',
      amount: amount || 0,
      reason,
      category,
      source: 'gamification',
      ipAddress: this.getClientIP(req as Request),
      userAgent: req.get('User-Agent'),
      metadata: {
        endpoint: req.path,
        method: req.method,
        purchaseType: req.body.type || 'swipes'
      }
    });
  }

  /**
   * Extract points amount from request
   */
  private extractPointsAmount(req: GamificationRequest): number {
    // Different endpoints may have different ways of specifying amounts
    if (req.body.amount) return req.body.amount;
    if (req.body.points) return req.body.points;
    if (req.body.swipeCount) return req.body.swipeCount * 10; // Assume 10 points per swipe

    // Default amounts for specific endpoints
    if (req.path.includes('login-reward')) return 10;
    if (req.path.includes('challenge') && req.path.includes('complete')) return 50;
    if (req.path.includes('quiz') && req.path.includes('answer')) return 20;
    if (req.path.includes('emergency-swipes')) return 100;

    return 0;
  }

  /**
   * Extract transaction reason from request
   */
  private extractTransactionReason(req: GamificationRequest): string {
    if (req.body.reason) return req.body.reason;

    // Infer reason from endpoint
    if (req.path.includes('login-reward')) return 'Daily login reward';
    if (req.path.includes('challenge')) return 'Challenge completion';
    if (req.path.includes('quiz')) return 'Quiz participation';
    if (req.path.includes('purchase-swipes')) return 'Swipe purchase';
    if (req.path.includes('emergency-swipes')) return 'Emergency swipes';

    return 'Gamification activity';
  }

  /**
   * Extract transaction category from request
   */
  private extractTransactionCategory(req: GamificationRequest): string {
    if (req.body.category) return req.body.category;

    // Infer category from endpoint
    if (req.path.includes('login')) return 'daily_reward';
    if (req.path.includes('challenge')) return 'challenge';
    if (req.path.includes('quiz')) return 'quiz';
    if (req.path.includes('purchase')) return 'purchase';
    if (req.path.includes('emergency')) return 'emergency';

    return 'gamification';
  }

  /**
   * Check if fraud prevention should be bypassed
   */
  private shouldBypassFraud(req: GamificationRequest): boolean {
    if (!Array.isArray(this.config.bypassRoles) || !req.user?.role) {
      return false;
    }
    return this.config.bypassRoles.includes(req.user.role);
  }

  /**
   * Check gamification-specific user rate limits
   */
  private async checkGamificationUserRateLimit(userId: string): Promise<boolean> {
    // This would check gamification-specific rate limits
    // For now, return false (not exceeded)
    return false;
  }

  /**
   * Check gamification-specific IP rate limits
   */
  private async checkGamificationIPRateLimit(ipAddress: string): Promise<boolean> {
    // This would check gamification-specific IP rate limits
    // For now, return false (not exceeded)
    return false;
  }

  /**
   * Check if user is suspended from gamification activities
   */
  private async checkGamificationSuspension(userId: string): Promise<{
    isSuspended: boolean;
    suspendedUntil?: Date;
    reason?: string;
  }> {
    // This would check gamification-specific suspensions
    // For now, return not suspended
    return { isSuspended: false };
  }

  /**
   * Handle validation failure
   */
  private async handleValidationFailure(
    req: GamificationRequest,
    res: Response,
    validationResult: any,
    activityType: string
  ): Promise<void> {
    const primaryError = validationResult.errors[0];

    // Log validation failure
    if (this.config.auditEnabled) {
      await this.auditService.createAuditLog({
        userId: new (require('mongoose')).Types.ObjectId(req.user?.id || req.body.userId),
        action: 'gamification_validation' as any,
        resourceType: 'gamification_transaction' as any,
        details: {
          description: `Gamification ${activityType} validation failed`,
          outcome: 'failure',
          errorMessage: primaryError.message
        },
        metadata: {
          source: 'system' as any,
          severity: 'medium' as any,
          category: 'gamification_fraud'
        },
        timestamp: new Date(),
        ipAddress: this.getClientIP(req as Request),
        userAgent: req.get('User-Agent')
      });
    }

    res.status(400).json({
      success: false,
      error: primaryError.code,
      message: primaryError.message,
      activityType,
      details: validationResult.errors,
      warnings: validationResult.warnings
    });
  }

  /**
   * Handle fraud detection result
   */
  private async handleFraudResult(
    req: GamificationRequest,
    res: Response,
    fraudResult: any,
    activityType: string
  ): Promise<boolean> {
    const { riskScore, recommendedAction, flags, reason } = fraudResult;

    // Log fraud detection
    if (this.config.auditEnabled) {
      await this.auditService.createAuditLog({
        userId: new (require('mongoose')).Types.ObjectId(req.user?.id || req.body.userId),
        action: 'gamification_fraud_detection' as any,
        resourceType: 'gamification_transaction' as any,
        details: {
          description: `Gamification ${activityType} fraud detected`,
          outcome: (recommendedAction === 'block' ? 'failure' : 'success') as 'success' | 'failure' | 'pending',
          newValues: { riskScore, flags, reason }
        },
        metadata: {
          source: 'system' as any,
          severity: riskScore >= this.config.blockThreshold ? 'high' : 'medium' as any,
          category: 'gamification_fraud'
        },
        timestamp: new Date(),
        ipAddress: this.getClientIP(req as Request),
        userAgent: req.get('User-Agent')
      });
    }

    // Block high-risk transactions
    if (recommendedAction === 'block' || riskScore >= this.config.blockThreshold) {
      res.status(403).json({
        success: false,
        error: 'GAMIFICATION_ACTIVITY_BLOCKED',
        message: `${activityType} blocked due to security concerns`,
        activityType,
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
      req.fraudValidation!.fraudResult!.needsReview = true;
      return false;
    }

    return false;
  }

  /**
   * Handle middleware errors
   */
  private async handleMiddlewareError(
    req: GamificationRequest,
    res: Response,
    error: Error,
    activityType: string
  ): Promise<void> {
    // Log the error
    if (this.config.auditEnabled) {
      await this.auditService.createAuditLog({
        userId: new (require('mongoose')).Types.ObjectId(req.user?.id || req.body.userId),
        action: 'gamification_middleware_error' as any,
        resourceType: 'system' as any,
        details: {
          description: `Gamification ${activityType} middleware error`,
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

    res.status(500).json({
      success: false,
      error: 'GAMIFICATION_SECURITY_ERROR',
      message: `Unable to validate ${activityType} security`,
      activityType,
      code: 'SECURITY_ERROR'
    });
  }

  /**
   * Audit bypass event
   */
  private async auditBypass(req: GamificationRequest, activityType: string): Promise<void> {
    await this.auditService.createAuditLog({
      userId: new (require('mongoose')).Types.ObjectId(req.user!.id),
      action: 'gamification_fraud_bypass' as any,
      resourceType: 'gamification_transaction' as any,
      details: {
        description: `Gamification ${activityType} fraud prevention bypassed due to user role`,
        outcome: 'success'
      },
      metadata: {
        source: 'system' as any,
        severity: 'medium' as any,
        category: 'gamification_fraud_bypass'
      },
      timestamp: new Date(),
      ipAddress: this.getClientIP(req as Request),
      userAgent: req.get('User-Agent')
    });
  }

  /**
   * Audit validation success
   */
  private async auditValidation(req: GamificationRequest, result: any, activityType: string): Promise<void> {
    const riskScore = result.fraudResult?.riskScore || 0;

    await this.auditService.createAuditLog({
      userId: new (require('mongoose')).Types.ObjectId(req.user?.id || req.body.userId),
      action: 'gamification_validation' as any,
      resourceType: 'gamification_transaction' as any,
      details: {
        description: `Gamification ${activityType} passed fraud validation`,
        outcome: 'success',
        newValues: {
          riskScore,
          validationChecks: result.validationChecks
        }
      },
      metadata: {
        source: 'system' as any,
        severity: riskScore > 30 ? 'medium' : 'low' as any,
        category: 'gamification_validation'
      },
      timestamp: new Date(),
      ipAddress: this.getClientIP(req as Request),
      userAgent: req.get('User-Agent')
    });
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
   * Update configuration
   */
  updateConfig(newConfig: Partial<GamificationFraudConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): GamificationFraudConfig {
    return { ...this.config };
  }
}

// Default middleware instance
export const gamificationFraudMiddleware = new GamificationFraudMiddleware();

// Individual middleware functions for easy use
export const preventPointsEarningFraud = gamificationFraudMiddleware.preventPointsEarningFraud;
export const preventPointsSpendingFraud = gamificationFraudMiddleware.preventPointsSpendingFraud;
export const gamificationRateLimit = gamificationFraudMiddleware.gamificationRateLimit;
export const gamificationAccountManagement = gamificationFraudMiddleware.gamificationAccountManagement;