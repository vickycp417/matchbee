/**
 * Data Interfaces for Content Filtering
 */

export interface ConversationContext {
  chatId: string;
  userId: string;
  recipientId: string;
  mode?: string;
  previousMessages?: Message[];
}

export interface MessageAnalysisRequest {
  message: string;
  context?: ConversationContext;
  metadata?: Record<string, any>;
}

export interface Message {
  _id?: string;
  senderId: string;
  content: string;
  timestamp: Date;
  messageType?: string;
}

export interface FilterResult {
  safe: boolean;
  score: number;
  reason?: string;
  suggestions?: string[];
}
