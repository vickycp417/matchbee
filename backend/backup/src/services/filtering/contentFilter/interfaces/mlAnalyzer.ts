// Machine Learning interfaces
export interface MLAnalyzer {
  loadModel(): Promise<boolean>;
  predict(features: ConversationFeatures): Promise<number>;
  trainModel(trainingData: TrainingExample[]): Promise<TrainingResult>;
  extractFeatures(conversation: Message[], timeline: Timeline): ConversationFeatures;
}

export interface ConversationFeatures {
  messageDuration: number;
  messageCount: number;
  participationBalance: number;
  intentDetected: number;
  contactShared: number;
  escalationSpeed: number;
  obfuscationUsed: number;
  timeToFirstIntent: number;
  timeToContactShare: number;
  messageComplexity: number;
  symbolDensity: number;
}

export interface TrainingExample {
  features: ConversationFeatures;
  label: number; // 0 = safe, 1 = violation
  conversationId: string;
  timestamp: Date;
}

export interface TrainingResult {
  success: boolean;
  accuracy: number;
  loss: number;
  epochs: number;
  modelVersion: string;
}

export interface Timeline {
  startTime: Date;
  endTime: Date;
  messageTimestamps: Date[];
  escalationPoints: EscalationPoint[];
}

export interface EscalationPoint {
  timestamp: Date;
  type: 'intent' | 'contact' | 'obfuscation';
  severity: number;
}

export interface Message {
  id: string;
  userId: string;
  content: string;
  timestamp: Date;
  type: 'text' | 'emoji' | 'image' | 'gif' | 'voice';
}