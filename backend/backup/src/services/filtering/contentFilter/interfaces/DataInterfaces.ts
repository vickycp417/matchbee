/**
 * Data interfaces for content filtering system
 * Requirements: 1.5, 7.5, 8.9
 */

export interface Message {
  _id?: string;
  conversationId: string;
  userId: string;
  message: string;
  timestamp: Date;
  messageType: 'text' | 'emoji' | 'image' | 'gif' | 'voice' | 'activity-suggestion' | 'activity-response' | 'activity-status-update' | 'location-share' | 'safety-checkin';
  metadata?: MessageMetadata;
}

export interface MessageMetadata {
  messageLength: number;
  wordCount: number;
  hasNumbers: boolean;
  hasSymbols: boolean;
  hasUrls: boolean;
  symbolDensity: number;
  complexity?: number;
}

export interface Timeline {
  conversationId: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  totalMessages: number;
  userMessages: number;
  escalationEvents: EscalationEvent[];
}

export interface EscalationEvent {
  timestamp: Date;
  eventType: 'INTENT_DETECTED' | 'CONTACT_SHARED' | 'OBFUSCATION_USED' | 'BYPASS_ATTEMPT';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  details: string;
}

export interface ConversationContext {
  conversationId: string;
  participants: string[];
  messageHistory: Message[];
  timeline: Timeline;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  lastActivity: Date;
  mode?: string;
  modeSpecificData?: any;
}

export interface UserProfile {
  userId: string;
  totalConversations: number;
  totalMessages: number;
  violationHistory: ViolationRecord[];
  riskScore: number;
  accountStatus: 'ACTIVE' | 'WARNED' | 'FLAGGED' | 'RESTRICTED' | 'BANNED';
  lastAnalyzed: Date;
}

export interface ViolationRecord {
  timestamp: Date;
  conversationId: string;
  violationType: 'INTENT' | 'CONTACT_SHARE' | 'OBFUSCATION' | 'BYPASS';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  riskScore: number;
  action: 'WARN' | 'BLOCK' | 'FLAG';
  details: string;
}

export interface FilterResult {
  action: 'ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG';
  riskScore: number;
  confidence: number;
  detectedPatterns: DetectedPattern[];
  recommendation: ActionRecommendation;
  shouldBlock: boolean;
  shadowResponse?: ShadowResponse;
  processingTime: number;
  tierUsed: 1 | 2 | 3;
}

export interface DetectedPattern {
  type: 'INTENT' | 'CONTACT' | 'OBFUSCATION' | 'BYPASS' | 'ML_PREDICTION';
  pattern: string;
  matches: string[];
  confidence: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ActionRecommendation {
  primaryAction: string;
  reasoning: string;
  alternatives: string[];
  confidence: number;
}

export interface ShadowResponse {
  showAsDelivered: boolean;
  delayBeforeFailure?: number;
  failureMessage?: string;
  fakeActivity?: FakeActivity;
  aiResponse?: string;
}

export interface FakeActivity {
  showTyping: boolean;
  typingDuration: number;
  showReadReceipt: boolean;
  readDelay: number;
  generateResponse: boolean;
  responseDelay: number;
}

export interface MessageAnalysisRequest {
  conversationId: string;
  userId: string;
  message: string;
  timestamp: Date;
  messageType: 'text' | 'emoji' | 'image' | 'gif' | 'voice';
  context?: ConversationContext;
}

export interface AnalysisCache {
  userId: string;
  riskScore: number;
  lastUpdated: Date;
  expiresAt: Date;
  violationCount: number;
  recentPatterns: string[];
}