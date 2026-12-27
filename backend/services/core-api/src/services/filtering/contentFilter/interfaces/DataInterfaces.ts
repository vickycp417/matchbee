export type FilterAction = 'ALLOW' | 'WARN' | 'BLOCK' | 'FLAG';

export interface Message {
  _id?: string;
  conversationId?: string;
  userId?: string;
  senderId?: string;
  message?: string;
  content?: string;
  timestamp: Date;
  messageType?: 'text' | 'emoji' | 'image' | 'gif' | 'voice' | string;
  metadata?: Record<string, unknown>;
}

export interface ConversationContext {
  conversationId?: string;
  chatId?: string;
  userId?: string;
  recipientId?: string;
  participants?: string[];
  messageHistory?: Message[];
  previousMessages?: Message[];
  timeline?: Record<string, unknown>;
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  lastActivity?: Date;
  mode?: string;
  modeSpecificData?: Record<string, unknown>;
}

export interface MessageAnalysisRequest {
  conversationId?: string;
  userId?: string;
  message: string;
  timestamp?: Date;
  messageType?: Message['messageType'];
  context?: ConversationContext;
}

export interface FilterResult {
  action: FilterAction;
  shouldBlock: boolean;
  safe: boolean;
  score: number;
  reason?: string;
  detectedPatterns: string[];
  shadowResponse?: { showAsDelivered: boolean };
}
