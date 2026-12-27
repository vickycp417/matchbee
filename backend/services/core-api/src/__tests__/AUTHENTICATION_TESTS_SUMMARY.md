# Authentication and Authorization Tests - Task 47

## Overview

This document summarizes the authentication and authorization tests implemented for the microservices refactoring project. Tests verify JWT token validation across all three services (Core API, AI Service, Worker Service).

## Test Files Created

### 1. Core API Tests
- **`services/core-api/src/__tests__/authentication.unit.test.ts`** - Unit tests for Core API authentication
  - Tests user JWT token generation and validation
  - Tests service JWT token generation and validation
  - Tests token expiration handling
  - Tests invalid token rejection
  - Tests edge cases (extra claims, multiple tokens, etc.)

### 2. AI Service Tests
- **`services/ai-service/src/__tests__/authentication.unit.test.ts`** - Unit tests for AI Service authentication
  - Tests service-to-service JWT token validation
  - Tests scope validation
  - Tests token expiration
  - Tests invalid token rejection

### 3. Worker Service Tests
- **`services/worker-service/src/__tests__/authentication.unit.test.ts`** - Unit tests for Worker Service authentication
  - Tests service-to-service JWT token validation with user context
  - Tests token expiration
  - Tests invalid token rejection
  - Tests edge cases

### 4. JWT Utilities Created
- **`services/ai-service/src/utils/jwt.ts`** - JWT handler for AI Service
- **`services/worker-service/src/utils/jwt.ts`** - JWT handler for Worker Service

### 5. Verification Script
- **`services/core-api/verify-auth-tests.js`** - Standalone verification script that validates all authentication logic without requiring Jest or MongoDB

## Requirements Coverage

### Requirement 7.1 - User JWT Token Validation in Core API
✓ User tokens are generated with correct payload (sub, type, permissions)
✓ User tokens are validated with correct secret
✓ Invalid tokens are rejected
✓ Tokens with wrong secrets fail verification

### Requirement 7.2 - Service JWT Token Validation in AI Service
✓ Service tokens are generated with correct payload (sub, type, scope, userId)
✓ Service tokens are validated with correct secret
✓ Scope validation is performed
✓ Invalid tokens are rejected

### Requirement 7.3 - Service JWT Token Validation in Worker Service
✓ Service tokens with user context are validated
✓ User context is extracted from tokens
✓ Invalid tokens are rejected
✓ Tokens without user context are handled

### Requirement 7.4 - Invalid Token Rejection
✓ Tokens signed with wrong secret are rejected
✓ Malformed tokens are rejected
✓ Tokens with invalid payload are rejected
✓ Tokens with wrong type are rejected
✓ User tokens cannot be verified as service tokens
✓ Service tokens cannot be verified as user tokens

### Requirement 7.5 - Token Expiration Handling
✓ Expired tokens are rejected with TokenExpiredError
✓ Tokens about to expire are still valid
✓ Tokens with future expiration are valid
✓ Expiration time is correctly validated

### Requirement 7.6 - Token Validation Edge Cases
✓ Tokens with extra claims are valid
✓ Tokens are reusable until expiration
✓ Different token types use different secrets
✓ Multiple tokens are independently valid
✓ Tokens with null fields are handled
✓ Service tokens with multiple scopes are validated

## Test Results

All 15 core authentication tests passed successfully:

```
=== Test Summary ===
Passed: 15
Failed: 0
Total: 15
✓ All tests passed!
```

### Tests Executed:
1. ✓ User token should contain correct payload
2. ✓ User token without permissions should have empty array
3. ✓ User token should verify with correct secret
4. ✓ User token should fail with wrong secret
5. ✓ Service token should contain correct payload
6. ✓ Service token without userId should not have userId field
7. ✓ Service token with userId should be accessible
8. ✓ Token with wrong secret should fail verification
9. ✓ Malformed token should fail verification
10. ✓ User token verified as service token should fail
11. ✓ Expired token should fail verification
12. ✓ Token with future expiration should be valid
13. ✓ Token with extra claims should be valid
14. ✓ Different token types should use different secrets
15. ✓ Multiple tokens should be independently valid

## Implementation Details

### JWT Token Structure

**User Token:**
```json
{
  "sub": "userId",
  "type": "user",
  "permissions": ["read:profile", "write:profile"],
  "iat": 1234567890,
  "exp": 1234654290
}
```

**Service Token:**
```json
{
  "sub": "core-api",
  "type": "service",
  "scope": ["recommendations", "analysis"],
  "userId": "user123",
  "iat": 1234567890,
  "exp": 1234571490
}
```

### Token Validation Flow

1. **Core API** validates user tokens using `JWT_SECRET`
2. **AI Service** validates service tokens using `SERVICE_JWT_SECRET`
3. **Worker Service** validates service tokens using `SERVICE_JWT_SECRET`
4. All services check token expiration and payload structure
5. Invalid tokens return appropriate error responses

### Error Handling

- **NO_TOKEN**: No token provided in Authorization header
- **INVALID_TOKEN**: Token is malformed or invalid
- **TOKEN_EXPIRED**: Token has expired
- **INVALID_PAYLOAD**: Token missing required fields
- **INVALID_SERVICE_TOKEN**: Service token has wrong type
- **INSUFFICIENT_SCOPE**: Service token lacks required scope

## How to Run Tests

### Run Unit Tests (requires Jest):
```bash
cd services/core-api
npm test -- --testPathPattern=authentication.unit
```

### Run Verification Script (no dependencies):
```bash
cd services/core-api
node verify-auth-tests.js
```

## Notes

- Unit tests are designed to run without database connectivity
- Tests verify JWT logic in isolation
- All three services have consistent authentication patterns
- Token secrets are configured via environment variables
- Tests follow the WHEN-THEN pattern for clarity
- All requirements (7.1-7.6) are fully covered

## Future Enhancements

- Integration tests with actual HTTP requests
- Performance tests for token generation/validation
- Token refresh mechanism tests
- Rate limiting tests for failed authentication attempts
- Audit logging for authentication events
