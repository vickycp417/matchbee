import mongoose from 'mongoose';
import PointTransaction from '../../../models/PointTransaction';
import User from '../../../models/User';
import { FraudDetectionService, FraudDetectionResult, TransactionValidationContext } from './fraudDetectionService';

export interface ValidationResult {
    isValid: boolean;
    canProceed: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
    fraudResult?: FraudDetectionResult;
    validationChecks: ValidationChecks;
}

export interface ValidationError {
    code: string;
    message: string;
    field?: string;
    metadata?: Record<string, any>;
}

export interface ValidationWarning {
    code: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
    metadata?: Record<string, any>;
}

export interface ValidationChecks {
    balanceCheck: boolean;
    rateLimit: boolean;
    duplicateCheck: boolean;
    businessRules: boolean;
    fraudCheck: boolean;
    userStatus: boolean;
}

export interface TransactionRequest {
    userId: string;
    type: 'earned' | 'spent';
    amount: number;
    reason: string;
    category: string;
    metadata?: Record<string, any>;
    source?: string;
    ipAddress?: string;
    userAgent?: string;
}

export class TransactionValidator {
    private fraudDetection: FraudDetectionService;
    private readonly MAX_DAILY_EARNED = 2000;
    private readonly MAX_DAILY_SPENT = 1500;
    private readonly MAX_SINGLE_TRANSACTION = 1000;

    constructor() {
        this.fraudDetection = new FraudDetectionService();
    }

    /**
     * Validate a transaction request
     */
    async validateTransaction(request: TransactionRequest): Promise<ValidationResult> {
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];
        const validationChecks: ValidationChecks = {
            balanceCheck: false,
            rateLimit: false,
            duplicateCheck: false,
            businessRules: false,
            fraudCheck: false,
            userStatus: false
        };

        try {
            // 1. Basic input validation
            const inputErrors = this.validateInput(request);
            errors.push(...inputErrors);

            if (errors.length > 0) {
                return {
                    isValid: false,
                    canProceed: false,
                    errors,
                    warnings,
                    validationChecks
                };
            }

            // 2. User status validation
            const userStatusResult = await this.validateUserStatus(request.userId);
            validationChecks.userStatus = userStatusResult.isValid;
            errors.push(...userStatusResult.errors);
            warnings.push(...userStatusResult.warnings);

            // 3. Balance validation (for spending transactions)
            if (request.type === 'spent') {
                const balanceResult = await this.validateBalance(request);
                validationChecks.balanceCheck = balanceResult.isValid;
                errors.push(...balanceResult.errors);
                warnings.push(...balanceResult.warnings);
            } else {
                validationChecks.balanceCheck = true;
            }

            // 4. Rate limiting validation
            const rateLimitResult = await this.validateRateLimit(request);
            validationChecks.rateLimit = rateLimitResult.isValid;
            errors.push(...rateLimitResult.errors);
            warnings.push(...rateLimitResult.warnings);

            // 5. Duplicate transaction check
            const duplicateResult = await this.validateDuplicates(request);
            validationChecks.duplicateCheck = duplicateResult.isValid;
            errors.push(...duplicateResult.errors);
            warnings.push(...duplicateResult.warnings);

            // 6. Business rules validation
            const businessRulesResult = await this.validateBusinessRules(request);
            validationChecks.businessRules = businessRulesResult.isValid;
            errors.push(...businessRulesResult.errors);
            warnings.push(...businessRulesResult.warnings);

            // 7. Fraud detection (only if other validations pass)
            let fraudResult: FraudDetectionResult | undefined;
            if (errors.length === 0) {
                const fraudContext: TransactionValidationContext = {
                    userId: request.userId,
                    amount: request.amount,
                    category: request.category,
                    type: request.type,
                    reason: request.reason,
                    metadata: request.metadata,
                    ipAddress: request.ipAddress,
                    userAgent: request.userAgent,
                    timestamp: new Date()
                };

                fraudResult = await this.fraudDetection.validateTransaction(fraudContext);
                validationChecks.fraudCheck = fraudResult.isValid;

                if (!fraudResult.isValid) {
                    errors.push({
                        code: 'FRAUD_DETECTED',
                        message: fraudResult.reason || 'Transaction flagged by fraud detection',
                        metadata: {
                            riskScore: fraudResult.riskScore,
                            flags: fraudResult.flags,
                            recommendedAction: fraudResult.recommendedAction
                        }
                    });
                } else if (fraudResult.riskScore > 30) {
                    warnings.push({
                        code: 'ELEVATED_RISK',
                        message: `Transaction has elevated risk score: ${fraudResult.riskScore}`,
                        severity: fraudResult.riskScore > 60 ? 'high' : 'medium',
                        metadata: {
                            riskScore: fraudResult.riskScore,
                            flags: fraudResult.flags
                        }
                    });
                }
            } else {
                validationChecks.fraudCheck = true; // Skip fraud check if other validations failed
            }

            const isValid = errors.length === 0;
            const canProceed = isValid && (fraudResult?.recommendedAction !== 'block');

            return {
                isValid,
                canProceed,
                errors,
                warnings,
                fraudResult,
                validationChecks
            };

        } catch (error) {
            console.error('Error in transaction validation:', error);

            return {
                isValid: false,
                canProceed: false,
                errors: [{
                    code: 'VALIDATION_ERROR',
                    message: 'Internal validation error occurred'
                }],
                warnings,
                validationChecks
            };
        }
    }

    /**
     * Validate input parameters
     */
    private validateInput(request: TransactionRequest): ValidationError[] {
        const errors: ValidationError[] = [];

        // Required fields
        if (!request.userId) {
            errors.push({
                code: 'MISSING_USER_ID',
                message: 'User ID is required',
                field: 'userId'
            });
        }

        if (!request.type || !['earned', 'spent'].includes(request.type)) {
            errors.push({
                code: 'INVALID_TYPE',
                message: 'Transaction type must be "earned" or "spent"',
                field: 'type'
            });
        }

        if (typeof request.amount !== 'number' || request.amount <= 0) {
            errors.push({
                code: 'INVALID_AMOUNT',
                message: 'Amount must be a positive number',
                field: 'amount'
            });
        }

        if (!request.reason || request.reason.trim().length === 0) {
            errors.push({
                code: 'MISSING_REASON',
                message: 'Transaction reason is required',
                field: 'reason'
            });
        }

        if (!request.category) {
            errors.push({
                code: 'MISSING_CATEGORY',
                message: 'Transaction category is required',
                field: 'category'
            });
        }

        // Amount limits
        if (request.amount > this.MAX_SINGLE_TRANSACTION) {
            errors.push({
                code: 'AMOUNT_TOO_HIGH',
                message: `Amount exceeds maximum limit of ${this.MAX_SINGLE_TRANSACTION}`,
                field: 'amount',
                metadata: { limit: this.MAX_SINGLE_TRANSACTION }
            });
        }

        // Validate ObjectId format for userId
        if (request.userId && !mongoose.Types.ObjectId.isValid(request.userId)) {
            errors.push({
                code: 'INVALID_USER_ID',
                message: 'Invalid user ID format',
                field: 'userId'
            });
        }

        return errors;
    }

    /**
     * Validate user status
     */
    private async validateUserStatus(userId: string): Promise<{
        isValid: boolean;
        errors: ValidationError[];
        warnings: ValidationWarning[];
    }> {
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        try {
            const user = await User.findById(userId).select('profileStatus gamificationProfile').populate('gamificationProfile');

            if (!user) {
                errors.push({
                    code: 'USER_NOT_FOUND',
                    message: 'User not found',
                    field: 'userId'
                });
                return { isValid: false, errors, warnings };
            }

            // Check if user profile is completed
            if (user.profileStatus === 'pending') {
                warnings.push({
                    code: 'PROFILE_INCOMPLETE',
                    message: 'User profile is not completed',
                    severity: 'medium'
                });
            }

            // Check if user has gamification profile
            if (!user.gamificationProfile) {
                errors.push({
                    code: 'GAMIFICATION_NOT_ENABLED',
                    message: 'User does not have gamification enabled',
                    field: 'userId'
                });
            }

            return {
                isValid: errors.length === 0,
                errors,
                warnings
            };

        } catch (error) {
            console.error('Error validating user status:', error);
            errors.push({
                code: 'USER_VALIDATION_ERROR',
                message: 'Error validating user status'
            });
            return { isValid: false, errors, warnings };
        }
    }

    /**
     * Validate user balance for spending transactions
     */
    private async validateBalance(request: TransactionRequest): Promise<{
        isValid: boolean;
        errors: ValidationError[];
        warnings: ValidationWarning[];
    }> {
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        try {
            // Get user's current balance
            const latestTransaction = await PointTransaction.findOne({
                userId: request.userId,
                status: 'completed'
            }).sort({ createdAt: -1 }).select('balanceAfter');

            const currentBalance = latestTransaction?.balanceAfter || 0;

            if (currentBalance < request.amount) {
                errors.push({
                    code: 'INSUFFICIENT_BALANCE',
                    message: `Insufficient balance. Current: ${currentBalance}, Required: ${request.amount}`,
                    metadata: {
                        currentBalance,
                        requiredAmount: request.amount,
                        shortfall: request.amount - currentBalance
                    }
                });
            } else if (currentBalance - request.amount < 10) {
                warnings.push({
                    code: 'LOW_BALANCE_WARNING',
                    message: `Transaction will leave low balance: ${currentBalance - request.amount}`,
                    severity: 'medium',
                    metadata: {
                        remainingBalance: currentBalance - request.amount
                    }
                });
            }

            return {
                isValid: errors.length === 0,
                errors,
                warnings
            };

        } catch (error) {
            console.error('Error validating balance:', error);
            errors.push({
                code: 'BALANCE_VALIDATION_ERROR',
                message: 'Error validating user balance'
            });
            return { isValid: false, errors, warnings };
        }
    }

    /**
     * Validate rate limits
     */
    private async validateRateLimit(request: TransactionRequest): Promise<{
        isValid: boolean;
        errors: ValidationError[];
        warnings: ValidationWarning[];
    }> {
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        try {
            const now = new Date();
            const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

            // Check daily limits
            const dailyTransactions = await PointTransaction.find({
                userId: request.userId,
                type: request.type,
                status: { $in: ['pending', 'completed'] },
                createdAt: { $gte: dayStart }
            });

            const dailyAmount = dailyTransactions.reduce((sum, tx) => sum + tx.amount, 0);
            const projectedDaily = dailyAmount + request.amount;

            const dailyLimit = request.type === 'earned' ? this.MAX_DAILY_EARNED : this.MAX_DAILY_SPENT;

            if (projectedDaily > dailyLimit) {
                errors.push({
                    code: 'DAILY_LIMIT_EXCEEDED',
                    message: `Daily ${request.type} limit exceeded. Current: ${dailyAmount}, Limit: ${dailyLimit}`,
                    metadata: {
                        dailyAmount,
                        dailyLimit,
                        projectedDaily
                    }
                });
            } else if (projectedDaily > dailyLimit * 0.8) {
                warnings.push({
                    code: 'APPROACHING_DAILY_LIMIT',
                    message: `Approaching daily ${request.type} limit: ${projectedDaily}/${dailyLimit}`,
                    severity: 'medium',
                    metadata: {
                        dailyAmount,
                        dailyLimit,
                        projectedDaily
                    }
                });
            }

            // Check hourly rate limits
            const hourStart = new Date(now.getTime() - 60 * 60 * 1000);
            const hourlyTransactions = await PointTransaction.countDocuments({
                userId: request.userId,
                type: request.type,
                status: { $in: ['pending', 'completed'] },
                createdAt: { $gte: hourStart }
            });

            const hourlyLimit = request.type === 'earned' ? 20 : 15;

            if (hourlyTransactions >= hourlyLimit) {
                errors.push({
                    code: 'HOURLY_LIMIT_EXCEEDED',
                    message: `Hourly ${request.type} transaction limit exceeded: ${hourlyTransactions}/${hourlyLimit}`,
                    metadata: {
                        hourlyTransactions,
                        hourlyLimit
                    }
                });
            }

            return {
                isValid: errors.length === 0,
                errors,
                warnings
            };

        } catch (error) {
            console.error('Error validating rate limits:', error);
            errors.push({
                code: 'RATE_LIMIT_VALIDATION_ERROR',
                message: 'Error validating rate limits'
            });
            return { isValid: false, errors, warnings };
        }
    }

    /**
     * Validate for duplicate transactions
     */
    private async validateDuplicates(request: TransactionRequest): Promise<{
        isValid: boolean;
        errors: ValidationError[];
        warnings: ValidationWarning[];
    }> {
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        try {
            const timeWindow = 5 * 60 * 1000; // 5 minutes
            const recentTime = new Date(Date.now() - timeWindow);

            // Look for identical transactions
            const duplicates = await PointTransaction.find({
                userId: request.userId,
                type: request.type,
                amount: request.amount,
                category: request.category,
                reason: request.reason,
                status: { $in: ['pending', 'completed'] },
                createdAt: { $gte: recentTime }
            });

            if (duplicates.length > 0) {
                errors.push({
                    code: 'DUPLICATE_TRANSACTION',
                    message: `Identical transaction found within ${timeWindow / 60000} minutes`,
                    metadata: {
                        duplicateCount: duplicates.length,
                        timeWindow: timeWindow / 60000
                    }
                });
            }

            return {
                isValid: errors.length === 0,
                errors,
                warnings
            };

        } catch (error) {
            console.error('Error validating duplicates:', error);
            errors.push({
                code: 'DUPLICATE_VALIDATION_ERROR',
                message: 'Error validating duplicate transactions'
            });
            return { isValid: false, errors, warnings };
        }
    }

    /**
     * Validate business rules
     */
    private async validateBusinessRules(request: TransactionRequest): Promise<{
        isValid: boolean;
        errors: ValidationError[];
        warnings: ValidationWarning[];
    }> {
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        try {
            // Category-specific validations
            switch (request.category) {
                case 'emergency':
                    await this.validateEmergencyTransaction(request, errors, warnings);
                    break;
                case 'admin_adjustment':
                    await this.validateAdminTransaction(request, errors, warnings);
                    break;
                case 'challenge':
                    await this.validateChallengeTransaction(request, errors, warnings);
                    break;
                case 'quiz':
                    await this.validateQuizTransaction(request, errors, warnings);
                    break;
                default:
                    // Standard validation for other categories
                    break;
            }

            // General business rule validations
            if (request.type === 'earned' && request.amount > 500) {
                warnings.push({
                    code: 'HIGH_EARNING_AMOUNT',
                    message: `High earning amount: ${request.amount}`,
                    severity: 'medium',
                    metadata: { amount: request.amount }
                });
            }

            return {
                isValid: errors.length === 0,
                errors,
                warnings
            };

        } catch (error) {
            console.error('Error validating business rules:', error);
            errors.push({
                code: 'BUSINESS_RULES_VALIDATION_ERROR',
                message: 'Error validating business rules'
            });
            return { isValid: false, errors, warnings };
        }
    }

    /**
     * Validate emergency transactions
     */
    private async validateEmergencyTransaction(
        request: TransactionRequest,
        errors: ValidationError[],
        warnings: ValidationWarning[]
    ): Promise<void> {
        // Check daily emergency transaction limit
        const dayStart = new Date();
        dayStart.setHours(0, 0, 0, 0);

        const dailyEmergencyTxs = await PointTransaction.countDocuments({
            userId: request.userId,
            category: 'emergency',
            status: { $in: ['pending', 'completed'] },
            createdAt: { $gte: dayStart }
        });

        if (dailyEmergencyTxs >= 2) {
            errors.push({
                code: 'EMERGENCY_DAILY_LIMIT',
                message: 'Daily emergency transaction limit exceeded (2 per day)',
                metadata: { dailyCount: dailyEmergencyTxs }
            });
        }

        // Emergency transactions should have specific metadata
        if (!request.metadata?.emergencyMethod) {
            warnings.push({
                code: 'MISSING_EMERGENCY_METHOD',
                message: 'Emergency transaction missing method specification',
                severity: 'medium'
            });
        }
    }

    /**
     * Validate admin transactions
     */
    private async validateAdminTransaction(
        request: TransactionRequest,
        errors: ValidationError[],
        warnings: ValidationWarning[]
    ): Promise<void> {
        // Admin transactions should have admin metadata
        if (!request.metadata?.adminUserId) {
            errors.push({
                code: 'MISSING_ADMIN_ID',
                message: 'Admin transaction missing admin user ID',
                field: 'metadata.adminUserId'
            });
        }

        if (!request.metadata?.adminReason) {
            errors.push({
                code: 'MISSING_ADMIN_REASON',
                message: 'Admin transaction missing admin reason',
                field: 'metadata.adminReason'
            });
        }

        // High-value admin adjustments need extra validation
        if (request.amount > 1000) {
            warnings.push({
                code: 'HIGH_VALUE_ADMIN_ADJUSTMENT',
                message: `High-value admin adjustment: ${request.amount}`,
                severity: 'high',
                metadata: { amount: request.amount }
            });
        }
    }

    /**
     * Validate challenge transactions
     */
    private async validateChallengeTransaction(
        request: TransactionRequest,
        errors: ValidationError[],
        warnings: ValidationWarning[]
    ): Promise<void> {
        // Challenge transactions should have challenge ID
        if (!request.metadata?.challengeId) {
            warnings.push({
                code: 'MISSING_CHALLENGE_ID',
                message: 'Challenge transaction missing challenge ID',
                severity: 'medium'
            });
        }

        // Check for reasonable challenge amounts
        if (request.type === 'earned' && request.amount > 200) {
            warnings.push({
                code: 'HIGH_CHALLENGE_REWARD',
                message: `High challenge reward: ${request.amount}`,
                severity: 'medium',
                metadata: { amount: request.amount }
            });
        }
    }

    /**
     * Validate quiz transactions
     */
    private async validateQuizTransaction(
        request: TransactionRequest,
        errors: ValidationError[],
        warnings: ValidationWarning[]
    ): Promise<void> {
        // Quiz transactions should have quiz ID
        if (!request.metadata?.quizId) {
            warnings.push({
                code: 'MISSING_QUIZ_ID',
                message: 'Quiz transaction missing quiz ID',
                severity: 'medium'
            });
        }

        // Check daily quiz limit
        const dayStart = new Date();
        dayStart.setHours(0, 0, 0, 0);

        const dailyQuizTxs = await PointTransaction.countDocuments({
            userId: request.userId,
            category: 'quiz',
            type: 'earned',
            status: { $in: ['pending', 'completed'] },
            createdAt: { $gte: dayStart }
        });

        if (dailyQuizTxs >= 3) {
            errors.push({
                code: 'QUIZ_DAILY_LIMIT',
                message: 'Daily quiz earning limit exceeded (3 per day)',
                metadata: { dailyCount: dailyQuizTxs }
            });
        }
    }

    /**
     * Get validation summary for a user
     */
    async getValidationSummary(userId: string, days: number = 7): Promise<{
        totalValidations: number;
        successfulValidations: number;
        failedValidations: number;
        commonErrors: string[];
        riskScore: number;
    }> {
        const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

        const transactions = await PointTransaction.find({
            userId,
            createdAt: { $gte: startDate }
        }).select('status validationChecks');

        const totalValidations = transactions.length;
        const successfulValidations = transactions.filter(tx => tx.status === 'completed').length;
        const failedValidations = transactions.filter(tx => tx.status === 'failed').length;

        const avgFraudScore = transactions.reduce((sum, tx) =>
            sum + (tx.validationChecks?.fraudScore || 0), 0
        ) / totalValidations || 0;

        return {
            totalValidations,
            successfulValidations,
            failedValidations,
            commonErrors: [], // Would need to store validation errors to implement this
            riskScore: Math.round(avgFraudScore)
        };
    }
}