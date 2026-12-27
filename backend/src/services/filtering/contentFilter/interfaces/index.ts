// Re-export all interfaces from detector classes
export type {
  IntentResult,
  ContactResult,
  MessageMetadata
} from '../detectors/PatternDetector';

export type {
  ObfuscationResult,
  SplitMessageAnalysis
} from '../detectors/ObfuscationDetector';

// Re-export tracking interfaces
export type {
  ViolationData,
  UserRiskProfile,
  BehaviorUpdateData
} from '../tracking/UserBehaviorTracker';

// Re-export analytics interfaces
export type {
  ConversationTimeline,
  EscalationAnalysis,
  UserBehaviorMetrics,
  ViolationTrendReport,
  SystemPerformanceMetrics
} from '../analytics/AnalyticsService';

// Additional shared interfaces
export interface DetectedPattern {
  type: string;
  pattern: string;
  confidence: number;
  matches: string[];
}

export interface AnalysisContext {
  conversationId: string;
  userId: string;
  previousMessages: string[];
  timestamp: Date;
}