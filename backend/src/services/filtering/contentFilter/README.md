# Content Filter Service Infrastructure

This directory contains the core infrastructure and data models for the AI-powered chat content filtering system.

## Directory Structure

```
src/services/contentFilter/
├── interfaces/           # TypeScript interfaces and contracts
│   ├── index.ts         # Core service interfaces
│   ├── patternDetector.ts # Pattern detection interfaces
│   ├── mlAnalyzer.ts    # Machine learning interfaces
│   └── shadowDelivery.ts # Shadow delivery system interfaces
├── models/              # MongoDB schemas and data models
│   ├── FilteredMessage.ts # Message analysis results
│   ├── UserBehavior.ts   # User behavior tracking
│   ├── TrainingData.ts   # ML training data
│   ├── FilterLog.ts      # System operation logs
│   └── index.ts         # Database connection manager
├── config/              # Configuration files
│   └── database.ts      # Database and performance config
├── index.ts            # Main entry point
└── README.md           # This file
```

## Core Components

### 1. Database Models

#### FilteredMessage
- Stores analyzed messages with metadata and filter results
- Indexes: conversationId, userId, timestamp, riskScore
- Used for: Message analysis history, pattern detection

#### UserBehavior
- Tracks user violation history and behavior metrics
- Includes ML predictions and account status
- Cache system for 24-hour risk profile storage
- Used for: Recidivism analysis, account management

#### TrainingData
- Stores conversation features for ML model training
- Supports validation set splitting
- Version tracking for model iterations
- Used for: Neural network training, accuracy validation

#### FilterLog
- Comprehensive logging of all filter operations
- Performance metrics and tier usage tracking
- Shadow delivery operation logs
- Used for: System monitoring, performance analysis

### 2. Performance Optimizations

#### Database Indexes
- Compound indexes for complex queries
- Background index creation to avoid blocking
- Optimized for real-time filtering operations

#### Caching Strategy
- User risk profiles cached for 24 hours
- Pattern matching results cached for 1 hour
- ML model predictions cached for 12 hours
- Maximum 10k cached items to prevent memory issues

#### Multi-tier Processing
- Tier 1: Fast pattern matching (<10ms)
- Tier 2: Deep analysis (<50ms) 
- Tier 3: Full AI analysis (<200ms)
- Automatic fallback on timeout

### 3. Configuration

#### Database Configuration
```typescript
// Connection settings
maxPoolSize: 10
serverSelectionTimeoutMS: 5000
socketTimeoutMS: 45000

// Performance settings
cacheExpiryHours: 24
batchSize: 100
maxConcurrentAnalyses: 100
```

## Usage

### Initialize the System
```typescript
import { initializeContentFilterSystem } from './src/services/contentFilter';

// Initialize with default MongoDB connection
await initializeContentFilterSystem();

// Or with custom connection string
await initializeContentFilterSystem('mongodb://localhost:27017/custom-db');
```

### Check System Health
```typescript
import { getContentFilterSystemHealth } from './src/services/contentFilter';

const health = await getContentFilterSystemHealth();
console.log(health.status); // 'healthy' or 'unhealthy'
```

### Access Models
```typescript
import { FilteredMessage, UserBehavior, TrainingData, FilterLog } from './src/services/contentFilter';

// Create new filtered message record
const message = new FilteredMessage({
  conversationId: 'conv-123',
  userId: 'user-456',
  message: 'Hello there',
  // ... other fields
});
await message.save();
```

## Requirements Satisfied

This infrastructure setup satisfies the following requirements:

- **Requirement 1.5**: Comprehensive logging system for analysis
- **Requirement 7.5**: Separate collections to avoid conflicts with existing chat data
- **Requirement 8.9**: Optimized database queries and indexing strategy

## Next Steps

1. Implement pattern detection engine (Task 2)
2. Build TensorFlow.js ML system (Task 3)
3. Develop multi-tier analysis system (Task 4)
4. Create shadow delivery system (Task 5)
5. Add user behavior tracking (Task 6)
6. Integrate with existing chat service (Task 7)

## Performance Considerations

- All database operations are optimized for sub-200ms response times
- Indexes are created in background to avoid blocking operations
- Connection pooling configured for high concurrent usage (100+ users)
- Automatic cache expiry prevents memory leaks
- Graceful degradation when components fail