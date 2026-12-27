// Main entry point for Content Filter Service
// Export interfaces with explicit naming to avoid conflicts
export type {
  DetectedPattern,
  AnalysisContext
} from './interfaces';

export type {
  PatternDetector,
  IntentResult,
  ContactResult,
  ObfuscationResult,
  MessageMetadata
} from './interfaces/patternDetector';

export type {
  MLAnalyzer,
  ConversationFeatures,
  TrainingExample,
  TrainingResult
} from './interfaces/mlAnalyzer';

export type {
  EnhancedShadowResponse,
  FakeActivity,
  FailureResponse,
  ConversationContext,
  ContextMessage,
  AIResponseConfig,
  DeceptionMetrics
} from './interfaces/shadowDelivery';

// Export from other modules
export * from './models';
export * from './config/database';
export * from './tracking';
export * from './analytics';

// Re-export key types for easy access (avoiding duplicates from above)
export type {
  ViolationData,
  UserRiskProfile,
  BehaviorUpdateData
} from './tracking/UserBehaviorTracker';

export type {
  MessageAnalysisRequest,
  FilterResult,
  Message,
  Timeline,
  UserProfile
} from './interfaces/DataInterfaces';

// Database models
export {
  FilteredMessage,
  UserBehavior,
  TrainingData,
  FilterLog,
  ContentFilterDatabase
} from './models';

// Import for use in utility functions
import { ContentFilterDatabase } from './models';

// Configuration
export {
  defaultDatabaseConfig,
  defaultPerformanceConfig,
  defaultCacheConfig,
  indexDefinitions
} from './config/database';

// Utility function to initialize the content filter system
export async function initializeContentFilterSystem(connectionString?: string): Promise<void> {
  try {
    const db = ContentFilterDatabase.getInstance();
    await db.connect(connectionString);
    console.log('Content Filter System initialized successfully');
  } catch (error) {
    console.error('Failed to initialize Content Filter System:', error);
    throw error;
  }
}

// Utility function to get system health status
export async function getContentFilterSystemHealth(): Promise<any> {
  try {
    const db = ContentFilterDatabase.getInstance();

    if (!db.isConnected()) {
      return {
        status: 'unhealthy',
        message: 'Database not connected',
        timestamp: new Date()
      };
    }

    const stats = await db.getStats();

    return {
      status: 'healthy',
      database: {
        connected: true,
        collections: {
          filteredMessages: stats.filteredMessages,
          userBehaviors: stats.userBehaviors,
          trainingData: stats.trainingData,
          filterLogs: stats.filterLogs
        },
        connection: stats.connection
      },
      timestamp: new Date()
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date()
    };
  }
}