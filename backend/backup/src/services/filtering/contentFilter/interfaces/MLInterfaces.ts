/**
 * Machine Learning interfaces for content filtering system
 * Requirements: 11.1, 11.2, 11.3, 11.5
 */

export interface ConversationFeatures {
  messageDuration: number;        // Duration of conversation in hours
  messageCount: number;           // Total number of messages
  participationBalance: number;   // Balance between participants (0-1)
  intentDetected: number;         // Whether intent patterns were detected (0 or 1)
  contactShared: number;          // Whether contact info was shared (0 or 1)
  escalationSpeed: number;        // Speed of escalation (0-1, 1 = very fast)
  obfuscationUsed: number;        // Whether obfuscation was used (0 or 1)
  timeToFirstIntent: number;      // Time to first intent in hours
  timeToContactShare: number;     // Time to contact share in hours
  messageComplexity: number;      // Average message complexity (0-1)
  symbolDensity: number;          // Density of symbols in messages (0-1)
}

export interface TrainingExample {
  conversationId: string;
  features: ConversationFeatures;
  label: number;                  // 0 = safe, 1 = violation
  riskScore: number;              // Original risk score (0-100)
  timestamp: Date;
  validationSet?: boolean;        // Whether this example is for validation
}

export interface TrainingResult {
  accuracy: number;               // Final validation accuracy (0-1)
  loss: number;                   // Final training loss
  epochs: number;                 // Number of training epochs completed
  trainingSize: number;           // Number of training examples used
  validationSize: number;         // Number of validation examples used
  meetsAccuracyThreshold: boolean; // Whether accuracy >= 85%
}

export interface ModelMetadata {
  version: string;
  savedAt: string;
  architecture: string;
  framework: string;
  accuracy?: number;
  trainingExamples?: number;
}

export interface MLPredictionResult {
  probability: number;            // Violation probability (0-1)
  confidence: number;             // Prediction confidence (0-1)
  features: ConversationFeatures; // Features used for prediction
  modelVersion: string;           // Version of model used
}

export interface ModelTrainingConfig {
  epochs: number;
  batchSize: number;
  learningRate: number;
  validationSplit: number;
  dropoutRate: number[];          // Dropout rates for each layer
  earlyStoppingPatience?: number;
}

export interface FeatureImportance {
  feature: keyof ConversationFeatures;
  importance: number;             // Relative importance (0-1)
  description: string;
}

export interface ModelPerformanceMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  auc: number;                    // Area under ROC curve
  confusionMatrix: number[][];    // 2x2 confusion matrix
}

export interface TrainingDataStats {
  totalExamples: number;
  positiveExamples: number;       // Violation examples
  negativeExamples: number;       // Safe examples
  classBalance: number;           // Ratio of positive to negative
  averageFeatures: ConversationFeatures;
  featureRanges: {
    [K in keyof ConversationFeatures]: {
      min: number;
      max: number;
      mean: number;
      std: number;
    }
  };
}