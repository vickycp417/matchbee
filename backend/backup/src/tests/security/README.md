# API Encryption Testing Suite

This directory contains comprehensive tests for the API encryption system, including unit tests, integration tests, performance benchmarks, and monitoring validation.

## Test Files Overview

### 1. `apiEncryption.test.ts`
**Core encryption service unit tests**
- Tests the `ApiEncryptionService` class functionality
- Validates key management (generation, rotation, cleanup)
- Tests encryption/decryption operations with various data types
- Verifies security features (nonce uniqueness, signature validation)
- Tests error handling and edge cases
- Tests the `apiEncryptionMiddleware` functionality

**Key Test Categories:**
- Key Management: Key generation, rotation, validation
- Data Encryption/Decryption: Various payload sizes and types
- Security Features: Nonce generation, signature verification
- Error Handling: Invalid keys, tampered data, malformed input
- Middleware Integration: Request/response processing

### 2. `apiEncryptionPerformance.test.ts`
**Performance benchmarks and load testing**
- Measures encryption/decryption performance across different payload sizes
- Tests throughput and latency under various conditions
- Validates memory usage and prevents memory leaks
- Tests concurrent operations and scalability
- Benchmarks end-to-end API performance with encryption

**Key Benchmarks:**
- Small payload encryption: < 5ms average
- Medium payload encryption: < 20ms average
- Large payload encryption: < 100ms average
- Throughput: > 100 operations/second
- Memory usage: < 50MB increase over 100 operations
- Concurrent operations: 20+ simultaneous requests

### 3. `apiEncryptionIntegration.test.ts`
**End-to-end integration tests with real API endpoints**
- Tests encryption with authentication endpoints
- Validates user profile operations with encryption
- Tests chat system integration
- Validates matching system encryption
- Tests error handling in real scenarios
- Tests key rotation during active operations

**Tested Endpoints:**
- Authentication: `/api/auth/login`, `/api/auth/register`, `/api/auth/refresh`
- User Management: `/api/user/profile`, `/api/user/account`
- Chat System: `/api/chat/conversations`, `/api/chat/send`, `/api/chat/:id/messages`
- Matching: `/api/match/recommendations`, `/api/match/swipe`, `/api/match/matches`

### 4. `apiEncryptionClient.test.ts`
**Client SDK testing**
- Tests the `ApiEncryptionClient` class
- Validates client-side encryption/decryption
- Tests HTTP request handling and retry logic
- Validates key management on client side
- Tests error handling and recovery
- Tests convenience methods (GET, POST, PUT, DELETE, PATCH)

**Key Features Tested:**
- Client configuration and factory functions
- Key management (add, set active, cleanup)
- HTTP request methods with encryption
- Error handling and retry logic
- Custom headers and options
- Network error simulation

### 5. `encryptionMonitoring.test.ts`
**Monitoring service validation**
- Tests the `EncryptionMonitoringService` class
- Validates metrics collection and calculation
- Tests alert system and thresholds
- Validates performance statistics
- Tests health reporting
- Tests data export and reset functionality

**Monitoring Features:**
- Metrics recording (encryption/decryption operations)
- Performance statistics calculation
- Alert threshold management
- Health status reporting
- Memory management and cleanup

## Running the Tests

### Individual Test Files

```bash
# Run core encryption tests
npm test src/tests/security/apiEncryption.test.ts

# Run performance benchmarks
npm test src/tests/security/apiEncryptionPerformance.test.ts

# Run integration tests
npm test src/tests/security/apiEncryptionIntegration.test.ts

# Run client SDK tests
npm test src/tests/security/apiEncryptionClient.test.ts

# Run monitoring tests
npm test src/tests/security/encryptionMonitoring.test.ts
```

### All Encryption Tests

```bash
# Run all encryption tests
npm test src/tests/security/

# Run with coverage
npm test src/tests/security/ -- --coverage

# Run with verbose output
npm test src/tests/security/ -- --verbose
```

### Automated Test Runner

```bash
# Run comprehensive test suite with reporting
node scripts/test-api-encryption.js
```

## Test Configuration

### Jest Configuration
The tests use Jest with the following configuration:
- TypeScript support via `ts-jest`
- Node.js environment
- 30-second timeout for performance tests
- Serial execution to avoid conflicts

### Environment Setup
Tests require the following environment:
- Node.js 16+ with TypeScript support
- Jest testing framework
- Supertest for HTTP testing
- Mock implementations for external dependencies

### Test Data
Tests use various data sets:
- Small payloads (< 1KB): Basic user data, simple messages
- Medium payloads (1-10KB): User profiles, chat histories
- Large payloads (10KB+): Bulk data, large user lists
- Edge cases: Empty data, null values, circular references

## Performance Benchmarks

### Expected Performance Metrics

| Operation | Payload Size | Expected Time | Throughput |
|-----------|-------------|---------------|------------|
| Encryption | 1KB | < 5ms | > 200 ops/sec |
| Encryption | 10KB | < 20ms | > 100 ops/sec |
| Encryption | 100KB | < 100ms | > 50 ops/sec |
| Decryption | 1KB | < 5ms | > 200 ops/sec |
| Decryption | 10KB | < 20ms | > 100 ops/sec |
| Decryption | 100KB | < 100ms | > 50 ops/sec |

### Memory Usage
- Key storage: < 1MB for 10 keys
- Operation overhead: < 50MB for 100 operations
- No memory leaks over extended operations

### Scalability
- Concurrent operations: 20+ simultaneous requests
- Key rotation: < 1 second for multiple services
- Payload scaling: Linear time complexity

## Security Test Coverage

### Cryptographic Security
- ✅ AES-256-GCM encryption algorithm
- ✅ Unique nonce generation for each operation
- ✅ HMAC-SHA256 signature verification
- ✅ Key rotation and management
- ✅ Secure key generation using crypto.randomBytes

### Attack Prevention
- ✅ Replay attack prevention (timestamps, nonces)
- ✅ Key substitution attack prevention (AAD)
- ✅ Data tampering detection (signatures)
- ✅ Man-in-the-middle protection (TLS + signatures)
- ✅ Side-channel attack mitigation

### Error Handling
- ✅ Graceful encryption failures
- ✅ Invalid key handling
- ✅ Malformed data processing
- ✅ Network error recovery
- ✅ Service unavailability handling

## Monitoring and Alerting

### Metrics Tracked
- Total encryption/decryption operations
- Average operation times
- Error rates and counts
- Throughput (operations per second)
- Memory usage
- Key rotation events

### Alert Thresholds
- High error rate: > 5% of operations
- Slow performance: > 100ms average
- Low throughput: < 10 operations/second
- High memory usage: > 100MB
- Key rotation overdue: > 48 hours

### Health Status
- **Healthy**: Score > 80, no critical issues
- **Warning**: Score 60-80, moderate performance issues
- **Critical**: Score < 60, severe problems requiring attention

## Troubleshooting

### Common Test Failures

1. **Timeout Errors**
   - Increase Jest timeout in test files
   - Check system performance and resources
   - Verify network connectivity for integration tests

2. **Encryption/Decryption Failures**
   - Verify key synchronization between client and server
   - Check for proper nonce and signature handling
   - Validate data format and encoding

3. **Performance Test Failures**
   - Adjust performance thresholds based on hardware
   - Check for resource constraints (CPU, memory)
   - Verify no other processes affecting performance

4. **Integration Test Failures**
   - Ensure test server is running
   - Verify middleware configuration
   - Check for proper authentication setup

### Debug Mode

Enable debug logging for detailed test output:

```bash
# Enable debug mode
DEBUG=encryption:* npm test src/tests/security/

# Enable verbose Jest output
npm test src/tests/security/ -- --verbose --no-cache
```

### Test Isolation

Tests are designed to be isolated and can run independently:
- Each test creates its own service instances
- No shared state between tests
- Proper cleanup after each test

## Continuous Integration

### CI/CD Integration

```yaml
# Example GitHub Actions workflow
name: API Encryption Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: npm ci
      - run: npm test src/tests/security/
      - run: node scripts/test-api-encryption.js
```

### Quality Gates
- All tests must pass
- Code coverage > 80%
- Performance benchmarks within thresholds
- No security vulnerabilities detected

## Contributing

### Adding New Tests

1. Follow existing test structure and naming conventions
2. Include both positive and negative test cases
3. Add performance considerations for new features
4. Update this README with new test descriptions
5. Ensure tests are isolated and deterministic

### Test Guidelines

- Use descriptive test names that explain the scenario
- Group related tests using `describe` blocks
- Include setup and teardown as needed
- Mock external dependencies appropriately
- Test edge cases and error conditions
- Include performance assertions where relevant

### Code Coverage

Maintain high code coverage for security-critical components:
- Encryption services: > 95%
- Middleware: > 90%
- Client SDK: > 85%
- Monitoring: > 80%

## Security Considerations

### Test Data Security
- Use synthetic test data only
- No real user data in tests
- Secure test key generation
- Proper cleanup of test artifacts

### Test Environment
- Isolated test environment
- No production data access
- Secure test configuration
- Regular security updates

### Compliance
Tests help validate compliance with:
- GDPR data protection requirements
- SOC 2 security controls
- Industry encryption standards
- Internal security policies

## Support

For questions or issues with the encryption test suite:

1. Check this README for common solutions
2. Review test output and error messages
3. Consult the main API encryption documentation
4. Contact the development team for assistance

## Changelog

### Version 1.0.0
- Initial comprehensive test suite
- Core encryption service tests
- Performance benchmarks
- Integration tests with real endpoints
- Client SDK validation
- Monitoring service tests
- Automated test runner and reporting