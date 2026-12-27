/**
 * Shadow Delivery System Interfaces
 * Defines types for deception mechanisms used to hide message blocking
 * Requirements: 9.2, 9.9
 */

export interface EnhancedShadowResponse {
  showAsDelivered: boolean;
  deliveryStatus: 'delivered' | 'pending' | 'failed' | 'syncing';
  showReadReceipts: boolean;
  delayBeforeFailure: number | null;
  failureMessage: string | null;
  fakeActivity: FakeActivity | null;
  aiResponse: string | null;
  deceptionMethod: 'immediate_success' | 'delayed_failure' | 'fake_activity' | 'sync_excuse';
}

export interface FakeActivity {
  showTyping: boolean;
  typingDuration: number;
  showReadReceipt: boolean;
  readDelay: number;
  generateResponse: boolean;
  responseDelay: number;
}

export interface FailureResponse {
  failureType: string;
  message: string;
  delay: number;
  retryable: boolean;
  technicalExplanation: string;
}

export interface ConversationContext {
  conversationId: string;
  participantIds: string[];
  messageHistory: ContextMessage[];
  conversationDuration: number;
  lastActivity: Date;
  topicContext: string[];
  sentimentScore: number;
}

export interface ContextMessage {
  id: string;
  senderId: string;
  content: string;
  timestamp: Date;
  messageType: 'text' | 'emoji' | 'image' | 'gif' | 'voice';
  blocked: boolean;
}

export interface AIResponseConfig {
  responseStyle: 'casual' | 'formal' | 'brief' | 'detailed';
  emotionalTone: 'neutral' | 'friendly' | 'distant' | 'apologetic';
  responseLength: 'short' | 'medium' | 'long';
  includeExcuses: boolean;
  delayVariation: number;
}

export interface DeceptionMetrics {
  totalBlockedMessages: number;
  shadowDeliverySuccess: number;
  userSuspicionLevel: number;
  deceptionEffectiveness: number;
  averageDetectionTime: number;
  bypassAttempts: number;
}