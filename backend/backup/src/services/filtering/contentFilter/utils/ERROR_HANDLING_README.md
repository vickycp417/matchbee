# Content Filter Error Handling and Resilience

This document describes the comprehensive error handling and resilience mechanisms implemented in the Content Filter Service.

## Overview

The error handling system provides multiple layers of protection against failures:

1. **Performance Degradation Handling** - Manages timeouts and graceful degradation
2. **Database and Service Failure Recovery** - Handles outages with retry mechanisms and caching
3. **Data Consistency Management** - Ensures data integrity across failures

## Components

### PerformanceHandler

Handles performance-related issues and graceful degradation.

#### Key Features

- **Timeout Management**: 200ms timeout for analysis operations
- **Fallback Mechanisms**: Rule-based filtering when ML fails
- **Load-based Degradation**: Adjusts processing based on system load
- **Concurrent Analysis Limiting**: Prevents system overload

#### Usage

```typescript
const performanceHandler = new PerformanceHandler({
  analysisTimeout: 200, // 200ms timeout
  fallbackTimeout: 50,  // 50ms for fallback
  maxConcurrentAnalyses: 50,
  enableGracefulDegradation: true
});

// Handle analysis with timeout and fallback
const result = await performanceHandler.handleAnalysisWithTimeout(
  messageData,
  analysisFunction
);
```

#### Degradation Levels

- **None/Light**: Normal processing
- **Moderate**: Skip ML analysis, use pattern-only
- **Heavy**: Fast pattern matching only
- **Critical**: Minimal processing (obvious patterns only)

### FailureRecoveryHandler

Manages database failures and service outages.

#### Key Features

- **Exponential Backoff Retry**: Automatic retry with increasing delays
- **In-Memory Caching**: Critical data cached during outages
- **Background Sync**: Dirty cache entries synced when service recovers
- **Data Consistency Checks**: Automated repair of inconsistencies

#### Usage

```typescript
const failureRecoveryHandler = new FailureRecoveryHandler({
  retry: {
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffMultiplier: 2
  },
  cache: {
    maxCacheSize: 10000,
    cacheExpiryMs: 24 * 60 * 60 * 1000 // 24 hours
  }
});

// Execute with retry
const result = await failureRecoveryHandler.executeWithRetry(
  operation,
  'operationName',
  'high' // priority
);

// Cache critical data
await failureRecoveryHandler.cacheData(
  'user_profile:123',
  userProfile,
  'critical'
);
```

#### Cache Priority Levels

- **Critical**: User risk profiles, violation data
- **High**: Filter logs, behavior data
- **Medium**: Analytics data
- **Low**: Temporary data, metrics

## Integration with ContentFilterService

The main service integrates both handlers seamlessly:

```typescript
// Enhanced analysis with error handling
public async analyzeMessage(messageData: MessageAnalysisRequest): Promise<FilterResult> {
  const performanceResult = await this.performanceHandler.handleGracefulDegradation(
    messageData,
    async () => {
      // Normal analysis with failure recovery
      const userProfile = await this.getUserRiskProfileWithRecovery(messageData.userId);
      // ... rest of analysis
    }
  );
  
  // Enhanced logging and monitoring with failure recovery
  await this.logFilterAnalysisWithRecovery(messageData, result, processingTime);
  
  return performanceResult.result;
}
```

## Error Handling Strategies

### 1. Timeout Handling

- **Primary Analysis**: 200ms timeout (configurable)
- **Fallback Analysis**: 50ms timeout
- **Graceful Degradation**: Reduces timeout under load

### 2. Database Failures

- **Immediate Fallback**: Cache-based operations
- **Background Retry**: Exponential backoff retry queue
- **Data Consistency**: Automated repair mechanisms

### 3. ML Service Failures

- **Rule-based Fallback**: Pattern detection without ML
- **Confidence Adjustment**: Lower confidence for fallback results
- **Performance Tracking**: Monitor fallback usage rates

### 4. Cache Management

- **LRU Eviction**: Remove least important entries when full
- **Priority-based**: Critical data retained longer
- **Dirty Tracking**: Unsaved changes marked for sync

## Monitoring and Metrics

### Performance Metrics

```typescript
const stats = performanceHandler.getPerformanceStats();
// {
//   averageResponseTime: 150,
//   timeoutRate: 0.02,
//   fallbackRate: 0.05,
//   currentLoad: 'moderate'
// }
```

### Service Health

```typescript
const health = await contentFilterService.getSystemHealth();
// {
//   overall: true,
//   database: true,
//   cache: true,
//   ml: true,
//   performance: { ... },
//   failureRecovery: { ... }
// }
```

### Cache Statistics

```typescript
const cacheStats = failureRecoveryHandler.getCacheStats();
// {
//   size: 1500,
//   maxSize: 10000,
//   hitRate: 0.85,
//   dirtyEntries: 23
// }
```

## Configuration

### Performance Configuration

```typescript
const performanceConfig = {
  analysisTimeout: 200,        // Main analysis timeout (ms)
  fallbackTimeout: 50,         // Fallback analysis timeout (ms)
  maxConcurrentAnalyses: 50,   // Max concurrent operations
  enableGracefulDegradation: true,
  loadThresholds: {
    light: 30,      // 0-30% CPU
    moderate: 70,   // 30-70% CPU
    heavy: 90,      // 70-90% CPU
    critical: 95    // 90%+ CPU
  }
};
```

### Failure Recovery Configuration

```typescript
const recoveryConfig = {
  retry: {
    maxRetries: 3,
    baseDelay: 1000,           // 1 second base delay
    maxDelay: 30000,           // 30 second max delay
    backoffMultiplier: 2,      // Exponential backoff
    jitterFactor: 0.1          // Random jitter (10%)
  },
  cache: {
    maxCacheSize: 10000,
    cacheExpiryMs: 24 * 60 * 60 * 1000, // 24 hours
    criticalDataTypes: [
      'user_risk_profile',
      'violation_data',
      'filter_logs'
    ]
  },
  healthCheck: {
    intervalMs: 30000,         // 30 second intervals
    timeoutMs: 5000,           // 5 second timeout
    maxFailures: 3             // Max consecutive failures
  },
  dataConsistency: {
    enableChecks: true,
    checkIntervalMs: 5 * 60 * 1000, // 5 minutes
    repairMode: 'auto'         // 'auto' | 'manual' | 'disabled'
  }
};
```

## Best Practices

### 1. Error Handling

- Always use try-catch blocks around critical operations
- Provide meaningful fallback behavior
- Log errors with sufficient context
- Don't throw errors for non-critical failures

### 2. Performance

- Set appropriate timeouts for operations
- Monitor degradation levels and adjust accordingly
- Use caching strategically for frequently accessed data
- Limit concurrent operations to prevent overload

### 3. Data Consistency

- Mark cache entries as dirty when modified
- Run consistency checks regularly
- Implement repair mechanisms for common inconsistencies
- Monitor retry queue sizes and success rates

### 4. Monitoring

- Track key metrics (response times, error rates, cache hit rates)
- Set up alerts for critical failures
- Monitor system health continuously
- Log performance degradation events

## Troubleshooting

### High Timeout Rates

1. Check system load and CPU usage
2. Review ML model performance
3. Consider increasing timeout limits
4. Optimize database queries

### Cache Overflow

1. Review cache size limits
2. Check eviction policies
3. Monitor dirty entry counts
4. Optimize data structures

### Retry Queue Buildup

1. Check database connectivity
2. Review retry configuration
3. Monitor operation success rates
4. Consider manual intervention for stuck operations

### Data Inconsistencies

1. Run consistency checks manually
2. Review sync mechanisms
3. Check for concurrent modification issues
4. Verify cache expiry settings

## Testing

The error handling system includes comprehensive tests:

- **Unit Tests**: Individual component testing
- **Integration Tests**: End-to-end error scenarios
- **Load Tests**: Performance under stress
- **Failure Tests**: Simulated outage scenarios

Run tests with:

```bash
npm test src/services/contentFilter/utils/__tests__/ErrorHandlingIntegration.test.ts
```

## Future Enhancements

1. **Circuit Breaker Pattern**: Prevent cascading failures
2. **Distributed Caching**: Redis-based cache for scalability
3. **Advanced Metrics**: Detailed performance analytics
4. **Auto-scaling**: Dynamic resource allocation based on load
5. **Predictive Failure Detection**: ML-based failure prediction