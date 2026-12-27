# End-to-End Tests for Core API Service

## Overview

This directory contains comprehensive end-to-end tests for the Core API Service that verify backward compatibility and ensure all existing API endpoints work correctly after refactoring into microservices.

## Test Coverage

The end-to-end tests cover the following user flows and requirements:

### 1. Health Check Endpoint (Requirement 11.1)
- Verifies the service health check endpoint returns correct status
- Ensures the service is running and accessible

### 2. Authentication Flow (Requirement 11.2)
- User registration with email and password
- OTP verification and JWT token generation
- JWT token validation on authenticated requests
- Rejection of invalid tokens

### 3. User Profile Management (Requirement 11.1)
- Get user profile
- Update user profile (name, bio, age)
- Update user location (latitude, longitude)

### 4. Filter Management (Requirement 11.6)
- Create or update user filters per mode
- Get user filters
- Get all user filters across modes
- Filter options for frontend

### 5. Mode Switching (Requirement 11.6)
- Get user modes and settings
- Toggle specific mode on/off
- Switch active mode
- Get mode-specific profile

### 6. Swipe and Match Flow (Requirement 11.1, 11.3)
- Get recommended profiles from AI Service
- Record swipes on profiles
- Get user matches
- Get match statistics
- Get swipe history

### 7. Chat Flow (Requirement 11.7)
- Get all user chats
- Create or get chat room for a match
- Send messages
- Get chat history
- Mark messages as seen
- Get user chats by mode

### 8. API Response Format Consistency (Requirement 11.1)
- Verify all endpoints return consistent response format
- Verify error responses follow consistent format

### 9. Complete User Journey
- Full end-to-end flow: register → authenticate → profile → filters → mode → swipe → chat
- Verifies all components work together seamlessly

## Running the Tests

### Prerequisites

1. MongoDB must be running on `localhost:27017`
2. Test database: `dating-app-test`
3. Environment variables configured in `jest.setup.js`

### Run All Tests

```bash
npm test
```

### Run Specific Test Suite

```bash
npm test -- --testNamePattern="Authentication Flow"
```

### Run with Coverage

```bash
npm test -- --coverage
```

### Run in Watch Mode

```bash
npm test -- --watch
```

## Test Structure

Each test suite follows this pattern:

1. **Setup**: Create test data and establish connections
2. **Test Cases**: Execute specific API endpoints
3. **Assertions**: Verify response status, format, and data
4. **Cleanup**: Remove test data after completion

## Response Format

All API responses follow a consistent format:

```json
{
  "success": true,
  "data": {
    // Response data
  }
}
```

Error responses:

```json
{
  "success": false,
  "error": "ERROR_CODE",
  "message": "Error description"
}
```

## Requirements Mapping

| Requirement | Test Suite | Coverage |
|-------------|-----------|----------|
| 11.1 | Health Check, Profile Management, Response Format | API endpoints unchanged |
| 11.2 | Authentication Flow | Auth flow unchanged |
| 11.3 | Swipe and Match Flow | Match flow unchanged |
| 11.4 | Notifications | Covered by Worker Service tests |
| 11.5 | Gamification | Covered by Worker Service tests |
| 11.6 | Mode Switching, Filter Management | Mode/filter flows unchanged |
| 11.7 | Chat Flow | Chat flow unchanged |

## Backward Compatibility Verification

These tests verify that:

1. ✅ All existing API endpoints remain unchanged in path and method
2. ✅ All existing response formats remain unchanged
3. ✅ All existing business logic behaves identically
4. ✅ All existing database collections remain unchanged
5. ✅ No client-side code changes required
6. ✅ Authentication and authorization work as before
7. ✅ Multi-mode features work as before
8. ✅ Chat and messaging work as before

## Debugging Failed Tests

### Common Issues

1. **Database Connection Failed**
   - Ensure MongoDB is running: `mongod`
   - Check connection string in `jest.setup.js`

2. **Timeout Errors**
   - Increase timeout in `jest.setup.js`
   - Check if services are responding slowly

3. **Authentication Failures**
   - Verify JWT_SECRET is set correctly
   - Check token generation in auth controller

4. **Encryption Middleware Issues**
   - Some endpoints require encryption
   - Check `apiEncryptionMiddleware` configuration

## Future Improvements

1. Add integration tests for inter-service communication
2. Add performance benchmarks
3. Add load testing
4. Add security testing
5. Add data consistency tests across services
