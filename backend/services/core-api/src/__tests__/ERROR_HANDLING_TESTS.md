# Error Handling and Resilience Tests

## Overview

This document describes the comprehensive test suite for error handling and resilience patterns in the Core API microservice. The tests validate that the Core API gracefully handles service failures and implements robust resilience patterns.

## Test File

- **Location:** `services/core-api/src/__tests__/errorHandling.resilience.test.ts`
- **Requirements:** 8.1, 8.2, 8.3, 8.4, 8.5, 8.6

## Test Coverage

### Requirement 8.1: Error Logging and HTTP Status Codes

**Tests:**
1. `should log errors with context when service call fails`
   - Verifies that errors are logged with context information
   - Validates that Logger.error() is called when services fail

2. `should return appropriate HTTP status codes for different error types`
   - Tests handling of 400 Bad Request errors
   - Tests handling of 503 Service Unavailable errors
   - Tests handling of timeout errors (ECONNABORTED)

**What it validates:**
- Errors are properly logged with context (userId, operation name, etc.)
- Different error types are handled appropriately
- HTTP status codes are returned correctly

### Requirement 8.2: AI Service Failure Handling

**Tests:**
1. `should return cached recommendations when AI Service fails`
   - Verifies that getRecommendations() returns null on failure
   - Allows controller to fall back to cached results

2. `should return null for photo analysis when AI Service fails`
   - Verifies that analyzePhotos() returns null on failure
   - Allows graceful degradation

3. `should return null for face analysis when AI Service fails`
   - Verifies that analyzeFaces() returns null on failure
   - Allows graceful degradation

4. `should return null for discovery when AI Service fails`
   - Verifies that getDiscoveryCategories() returns null on failure
   - Allows graceful degradation

**What it validates:**
- All AI Service methods return null on failure
- No exceptions are thrown (graceful failure)
- Controllers can implement fallback behavior

### Requirement 8.3: Worker Service Failure Handling

**Tests:**
1. `should queue event locally when Worker Service fails for swipe events`
   - Verifies that recordSwipeEvent() returns null on failure
   - Allows controller to queue event locally for retry

2. `should queue event locally when Worker Service fails for match events`
   - Verifies that recordMatchEvent() returns null on failure
   - Allows controller to queue event locally for retry

3. `should not block response when Worker Service fails`
   - Verifies that failures don't cause long delays
   - Validates that response is returned quickly to client
   - Ensures asynchronous processing doesn't block user-facing operations

**What it validates:**
- Worker Service failures don't block API responses
- Events can be queued locally for retry
- User experience is not impacted by background service failures

### Requirement 8.4: Retry Logic with Exponential Backoff

**Tests:**
1. `should retry with exponential backoff: 1s, 2s, 4s`
   - Verifies retry attempts with correct backoff delays
   - Validates that operation succeeds after retries
   - Checks that total duration matches expected backoff (1s + 2s = 3s)

2. `should succeed on first attempt without backoff`
   - Verifies that successful operations don't trigger retries
   - Validates that no backoff delay occurs
   - Ensures fast path for successful operations

3. `should fail after max retries exceeded`
   - Verifies that operation fails after 3 retries
   - Validates that error is returned
   - Checks that total attempts = 4 (initial + 3 retries)

4. `should track total duration across all retry attempts`
   - Verifies that total duration is tracked correctly
   - Validates that duration includes all backoff delays

**What it validates:**
- Retry logic implements exponential backoff correctly
- Backoff delays are: 1s, 2s, 4s (max 3 retries)
- Operations succeed after transient failures
- Total duration is tracked for monitoring

### Requirement 8.5: Circuit Breaker Pattern

**Tests:**
1. `should transition from CLOSED to OPEN after failure threshold`
   - Verifies that circuit opens after 5 consecutive failures
   - Validates state transition

2. `should reject requests when circuit is OPEN`
   - Verifies that requests are rejected immediately
   - Validates that no attempt is made to call failing service
   - Ensures fast failure (fail-fast pattern)

3. `should transition from OPEN to HALF_OPEN after timeout`
   - Verifies that circuit attempts recovery after timeout (60s)
   - Validates state transition
   - Checks that recovery attempt is made

4. `should transition from HALF_OPEN to CLOSED after success threshold`
   - Verifies that circuit closes after 2 consecutive successes
   - Validates state transition
   - Ensures service is back to normal operation

5. `should transition from HALF_OPEN back to OPEN on failure`
   - Verifies that circuit reopens if recovery fails
   - Validates state transition
   - Ensures protection against flaky services

6. `should manage multiple circuit breakers independently`
   - Verifies that different services have independent circuit breakers
   - Validates that failure in one service doesn't affect others
   - Ensures isolation between services

**What it validates:**
- Circuit breaker implements state machine correctly
- States: CLOSED → OPEN → HALF_OPEN → CLOSED
- Failure threshold: 5 consecutive failures
- Success threshold: 2 consecutive successes in HALF_OPEN
- Timeout: 60 seconds before attempting recovery
- Multiple circuit breakers are managed independently

### Requirement 8.6: Graceful Degradation

**Tests:**
1. `should continue operating when AI Service is unavailable`
   - Verifies that Core API continues to function
   - Validates that null is returned (fallback to cache)
   - Ensures user experience is not completely broken

2. `should continue operating when Worker Service is unavailable`
   - Verifies that Core API continues to function
   - Validates that null is returned (fallback to queue)
   - Ensures user-facing operations complete successfully

3. `should handle partial failures gracefully`
   - Verifies that transient failures are recovered
   - Validates that operation succeeds after retry
   - Ensures resilience to temporary issues

4. `should provide fallback responses when services fail`
   - Verifies that all AI Service methods return null
   - Validates that all Worker Service methods return null
   - Ensures consistent fallback behavior

**What it validates:**
- Core API continues operating when dependencies fail
- Fallback mechanisms are in place
- User-facing operations are not blocked
- Graceful degradation of functionality

## Integration Tests

### Combined Retry and Circuit Breaker

**Tests:**
1. `should retry before opening circuit breaker`
   - Verifies that retry logic is attempted first
   - Validates that circuit breaker opens only after retries fail
   - Ensures efficient use of resources

2. `should open circuit after persistent failures`
   - Verifies that circuit opens after retries fail
   - Validates that subsequent requests fail immediately
   - Ensures protection against cascading failures

**What it validates:**
- Retry logic and circuit breaker work together
- Retry attempts are made before circuit opens
- Circuit breaker prevents cascading failures

## Health Check Tests

**Tests:**
1. `should provide health check for AI Service`
   - Verifies that health check endpoint works
   - Validates that healthy service returns true

2. `should return false when AI Service health check fails`
   - Verifies that failed health check returns false
   - Validates error handling

3. `should provide health check for Worker Service`
   - Verifies that health check endpoint works
   - Validates that healthy service returns true

4. `should return false when Worker Service health check fails`
   - Verifies that failed health check returns false
   - Validates error handling

**What it validates:**
- Health check endpoints are available
- Health checks detect service availability
- Monitoring systems can use health checks

## Running the Tests

### Run all error handling and resilience tests:
```bash
cd services/core-api
npm test -- --testPathPattern="errorHandling.resilience" --run
```

### Run specific test suite:
```bash
npm test -- --testPathPattern="errorHandling.resilience" --testNamePattern="Requirement 8.4" --run
```

### Run with coverage:
```bash
npm test -- --testPathPattern="errorHandling.resilience" --coverage --run
```

## Test Implementation Details

### Mocking Strategy

The tests use Jest mocks to simulate service failures:

```typescript
// Mock axios to simulate service failure
mockedAxios.create.mockReturnValue({
  post: jest.fn().mockRejectedValue(new Error('Service unavailable')),
  get: jest.fn().mockRejectedValue(new Error('Service unavailable')),
} as any);
```

### Circuit Breaker Reset

Circuit breakers are reset before each test to ensure test isolation:

```typescript
beforeEach(() => {
  getCircuitBreakerManager().resetAll();
});
```

### Timing Tests

Tests that verify timing (backoff delays, timeouts) use actual delays:

```typescript
const startTime = Date.now();
// ... operation ...
const duration = Date.now() - startTime;
expect(duration).toBeGreaterThanOrEqual(2900); // 1s + 2s backoff
```

## Requirements Mapping

| Requirement | Tests | Coverage |
|-------------|-------|----------|
| 8.1 | Error Logging and HTTP Status Codes | 2 tests |
| 8.2 | AI Service Failure Handling | 4 tests |
| 8.3 | Worker Service Failure Handling | 3 tests |
| 8.4 | Retry Logic with Exponential Backoff | 4 tests |
| 8.5 | Circuit Breaker Pattern | 6 tests |
| 8.6 | Graceful Degradation | 4 tests |
| Integration | Combined Retry and Circuit Breaker | 2 tests |
| Health Checks | Health Check Endpoints | 4 tests |

**Total: 29 tests**

## Expected Test Results

All tests should pass with the following characteristics:

1. **Error Logging Tests**: Verify that errors are logged with context
2. **AI Service Failure Tests**: Verify that null is returned on failure
3. **Worker Service Failure Tests**: Verify that null is returned on failure
4. **Retry Tests**: Verify exponential backoff with correct delays
5. **Circuit Breaker Tests**: Verify state transitions and behavior
6. **Graceful Degradation Tests**: Verify continued operation on failures
7. **Integration Tests**: Verify retry and circuit breaker work together
8. **Health Check Tests**: Verify health check endpoints work

## Debugging Failed Tests

If tests fail, check:

1. **Timeout Issues**: Increase `testTimeout` in jest.config.js
2. **Timing Issues**: Adjust backoff delays or timing assertions
3. **Mock Issues**: Verify that axios mocks are set up correctly
4. **State Issues**: Ensure circuit breakers are reset between tests

## Future Improvements

1. Add performance benchmarks for retry and circuit breaker overhead
2. Add tests for concurrent requests with circuit breaker
3. Add tests for circuit breaker metrics collection
4. Add tests for distributed tracing integration
5. Add tests for monitoring and alerting integration
