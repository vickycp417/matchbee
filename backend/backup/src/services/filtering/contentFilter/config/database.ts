// Database configuration for content filtering system
export interface DatabaseConfig {
  connectionString: string;
  options: {
    maxPoolSize: number;
    serverSelectionTimeoutMS: number;
    socketTimeoutMS: number;
    bufferMaxEntries: number;
    bufferCommands: boolean;
  };
  performance: {
    cacheExpiryHours: number;
    batchSize: number;
    indexCreationTimeout: number;
  };
}

export const defaultDatabaseConfig: DatabaseConfig = {
  connectionString: process.env.MONGODB_URI || 'mongodb://localhost:27017/dating-app',
  options: {
    maxPoolSize: 10, // Maximum number of connections in the pool
    serverSelectionTimeoutMS: 5000, // How long to try selecting a server
    socketTimeoutMS: 45000, // How long a send or receive on a socket can take
    bufferMaxEntries: 0, // Disable mongoose buffering
    bufferCommands: false, // Disable mongoose buffering
  },
  performance: {
    cacheExpiryHours: 24, // User risk profile cache expiry
    batchSize: 100, // Batch size for bulk operations
    indexCreationTimeout: 30000, // Timeout for index creation
  }
};

// Performance monitoring configuration
export interface PerformanceConfig {
  tier1MaxTime: number; // Fast check max time in ms
  tier2MaxTime: number; // Deep analysis max time in ms
  tier3MaxTime: number; // AI analysis max time in ms
  maxConcurrentAnalyses: number; // Maximum concurrent message analyses
  queueTimeout: number; // Message queue timeout in ms
}

export const defaultPerformanceConfig: PerformanceConfig = {
  tier1MaxTime: 10, // <10ms for fast pattern matching
  tier2MaxTime: 50, // <50ms for deep analysis
  tier3MaxTime: 200, // <200ms for full AI analysis
  maxConcurrentAnalyses: 100, // Support 100+ concurrent users
  queueTimeout: 5000, // 5 second queue timeout
};

// Index definitions for optimal query performance
export const indexDefinitions = [
  // FilteredMessage indexes
  {
    collection: 'filtered_messages',
    indexes: [
      { key: { conversationId: 1, timestamp: -1 }, background: true },
      { key: { userId: 1, timestamp: -1 }, background: true },
      { key: { 'filterResult.blocked': 1, timestamp: -1 }, background: true },
      { key: { 'filterResult.riskScore': -1 }, background: true },
      { key: { conversationId: 1, userId: 1, timestamp: -1 }, background: true }
    ]
  },
  // UserBehavior indexes
  {
    collection: 'user_behavior',
    indexes: [
      { key: { userId: 1 }, unique: true, background: true },
      { key: { 'accountStatus.status': 1 }, background: true },
      { key: { 'behaviorMetrics.recidivismRisk': 1 }, background: true },
      { key: { 'cacheData.cacheExpiry': 1 }, background: true },
      { key: { 'violationHistory.timestamp': -1 }, background: true },
      { key: { userId: 1, 'cacheData.cacheExpiry': 1 }, background: true }
    ]
  },
  // TrainingData indexes
  {
    collection: 'training_data',
    indexes: [
      { key: { conversationId: 1 }, background: true },
      { key: { label: 1, validationSet: 1 }, background: true },
      { key: { modelVersion: 1, timestamp: -1 }, background: true },
      { key: { validationSet: 1, timestamp: -1 }, background: true },
      { key: { label: 1, modelVersion: 1, validationSet: 1 }, background: true }
    ]
  },
  // FilterLog indexes
  {
    collection: 'filter_logs',
    indexes: [
      { key: { timestamp: -1 }, background: true },
      { key: { userId: 1, timestamp: -1 }, background: true },
      { key: { conversationId: 1, timestamp: -1 }, background: true },
      { key: { action: 1, timestamp: -1 }, background: true },
      { key: { riskScore: -1, timestamp: -1 }, background: true },
      { key: { tierUsed: 1, processingTime: -1 }, background: true },
      { key: { userId: 1, action: 1, timestamp: -1 }, background: true }
    ]
  }
];

// Cache configuration for performance optimization
export interface CacheConfig {
  userRiskProfileTTL: number; // Time to live in seconds
  patternCacheTTL: number;
  mlModelCacheTTL: number;
  maxCacheSize: number; // Maximum number of cached items
}

export const defaultCacheConfig: CacheConfig = {
  userRiskProfileTTL: 24 * 60 * 60, // 24 hours
  patternCacheTTL: 60 * 60, // 1 hour
  mlModelCacheTTL: 12 * 60 * 60, // 12 hours
  maxCacheSize: 10000, // Maximum 10k cached items
};