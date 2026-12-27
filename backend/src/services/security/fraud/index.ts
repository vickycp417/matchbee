// Fraud Detection Services
export { FraudDetectionService } from './fraudDetectionService';
export { TransactionValidator } from './transactionValidator';
export { BehavioralAnalysisService } from './behavioralAnalysisService';
export { FraudScoringService } from './fraudScoringService';
export { AccountManagementService } from './accountManagementService';
export { ReviewQueueService } from './reviewQueueService';

// Types and Interfaces
export type {
  FraudDetectionResult,
  FraudFlag,
  TransactionValidationContext
} from './fraudDetectionService';

export type {
  UserBehaviorProfile,
  TransactionPattern,
  TimePattern,
  CategoryPreference
} from './behavioralAnalysisService';

export { FraudFlagType } from './fraudDetectionService';

// Default export for main fraud detection service
export { FraudDetectionService as default } from './fraudDetectionService';