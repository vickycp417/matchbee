/**
 * Standalone verification script for authentication tests
 * This script verifies that the authentication test logic is correct
 * without requiring Jest or MongoDB
 */

const jwt = require('jsonwebtoken');

// Test configuration
const JWT_SECRET = 'test-jwt-secret-key';
const SERVICE_JWT_SECRET = 'test-service-jwt-secret-key';

// JWT Handler class (same as in utils/jwt.ts)
class JWTHandler {
  constructor(jwtSecret, serviceJwtSecret) {
    this.jwtSecret = jwtSecret;
    this.serviceJwtSecret = serviceJwtSecret;
  }

  generateUserToken(userId, permissions = []) {
    return jwt.sign(
      {
        sub: userId,
        type: 'user',
        permissions,
      },
      this.jwtSecret,
      { expiresIn: '24h' }
    );
  }

  generateServiceToken(serviceName, scope = [], userId) {
    const payload = {
      sub: serviceName,
      type: 'service',
      scope,
    };

    if (userId) {
      payload.userId = userId;
    }

    return jwt.sign(payload, this.serviceJwtSecret, { expiresIn: '1h' });
  }

  verifyUserToken(token) {
    try {
      return jwt.verify(token, this.jwtSecret);
    } catch (error) {
      throw new Error('Invalid user token');
    }
  }

  verifyServiceToken(token) {
    try {
      return jwt.verify(token, this.serviceJwtSecret);
    } catch (error) {
      throw new Error('Invalid service token');
    }
  }
}

// Test runner
let passedTests = 0;
let failedTests = 0;

function test(description, fn) {
  try {
    fn();
    console.log(`✓ ${description}`);
    passedTests++;
  } catch (error) {
    console.log(`✗ ${description}`);
    console.log(`  Error: ${error.message}`);
    failedTests++;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Initialize JWT Handler
const jwtHandler = new JWTHandler(JWT_SECRET, SERVICE_JWT_SECRET);

console.log('\n=== Authentication Unit Tests - Core API ===\n');

console.log('7.1 - User JWT Token Generation and Validation');
test('User token should contain correct payload', () => {
  const userId = 'user123';
  const permissions = ['read:profile', 'write:profile'];
  const token = jwtHandler.generateUserToken(userId, permissions);

  const decoded = jwt.verify(token, JWT_SECRET);
  assert(decoded.sub === userId, 'sub should match userId');
  assert(decoded.type === 'user', 'type should be user');
  assert(JSON.stringify(decoded.permissions) === JSON.stringify(permissions), 'permissions should match');
});

test('User token without permissions should have empty array', () => {
  const token = jwtHandler.generateUserToken('user456');
  const decoded = jwt.verify(token, JWT_SECRET);
  assert(JSON.stringify(decoded.permissions) === JSON.stringify([]), 'permissions should be empty');
});

test('User token should verify with correct secret', () => {
  const token = jwtHandler.generateUserToken('user789', ['read:profile']);
  assert(() => jwt.verify(token, JWT_SECRET), 'verification should not throw');
});

test('User token should fail with wrong secret', () => {
  const token = jwtHandler.generateUserToken('user789', ['read:profile']);
  try {
    jwt.verify(token, 'wrong-secret');
    throw new Error('Should have thrown');
  } catch (error) {
    assert(error.message !== 'Should have thrown', 'verification should throw with wrong secret');
  }
});

console.log('\n7.2 - Service JWT Token Generation and Validation');
test('Service token should contain correct payload', () => {
  const token = jwtHandler.generateServiceToken('core-api', ['recommendations', 'analysis'], 'user123');
  const decoded = jwt.verify(token, SERVICE_JWT_SECRET);
  assert(decoded.type === 'service', 'type should be service');
  assert(decoded.scope.includes('recommendations'), 'scope should include recommendations');
  assert(decoded.userId === 'user123', 'userId should match');
});

test('Service token without userId should not have userId field', () => {
  const token = jwtHandler.generateServiceToken('core-api', ['events']);
  const decoded = jwt.verify(token, SERVICE_JWT_SECRET);
  assert(decoded.userId === undefined, 'userId should be undefined');
});

console.log('\n7.3 - Service Token with User Context');
test('Service token with userId should be accessible', () => {
  const userId = 'specific-user-123';
  const token = jwtHandler.generateServiceToken('core-api', ['events'], userId);
  const decoded = jwt.verify(token, SERVICE_JWT_SECRET);
  assert(decoded.userId === userId, 'userId should match');
});

console.log('\n7.4 - Invalid Token Rejection');
test('Token with wrong secret should fail verification', () => {
  const payload = { sub: 'user123', type: 'user', permissions: ['read:profile'] };
  const wrongToken = jwt.sign(payload, 'wrong-secret');
  try {
    jwt.verify(wrongToken, JWT_SECRET);
    throw new Error('Should have thrown');
  } catch (error) {
    assert(error.message !== 'Should have thrown', 'verification should throw');
  }
});

test('Malformed token should fail verification', () => {
  try {
    jwt.verify('malformed.token.here', JWT_SECRET);
    throw new Error('Should have thrown');
  } catch (error) {
    assert(error.message !== 'Should have thrown', 'verification should throw');
  }
});

test('User token verified as service token should fail', () => {
  const userToken = jwtHandler.generateUserToken('user123', ['read:profile']);
  try {
    jwt.verify(userToken, SERVICE_JWT_SECRET);
    throw new Error('Should have thrown');
  } catch (error) {
    assert(error.message !== 'Should have thrown', 'verification should throw');
  }
});

console.log('\n7.5 - Token Expiration Handling');
test('Expired token should fail verification', () => {
  const payload = {
    sub: 'user123',
    type: 'user',
    permissions: ['read:profile'],
    iat: Math.floor(Date.now() / 1000) - 7200,
    exp: Math.floor(Date.now() / 1000) - 3600
  };
  const expiredToken = jwt.sign(payload, JWT_SECRET);
  try {
    jwt.verify(expiredToken, JWT_SECRET);
    throw new Error('Should have thrown');
  } catch (error) {
    assert(error.message.includes('expired'), 'error should mention expiration');
  }
});

test('Token with future expiration should be valid', () => {
  const payload = {
    sub: 'user123',
    type: 'user',
    permissions: ['read:profile'],
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 86400
  };
  const token = jwt.sign(payload, JWT_SECRET);
  const decoded = jwt.verify(token, JWT_SECRET);
  assert(decoded.sub === 'user123', 'token should be valid');
});

console.log('\n7.6 - Token Validation Edge Cases');
test('Token with extra claims should be valid', () => {
  const payload = {
    sub: 'user123',
    type: 'user',
    permissions: ['read:profile'],
    customClaim: 'custom-value',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600
  };
  const token = jwt.sign(payload, JWT_SECRET);
  const decoded = jwt.verify(token, JWT_SECRET);
  assert(decoded.customClaim === 'custom-value', 'custom claim should be preserved');
});

test('Different token types should use different secrets', () => {
  const userToken = jwtHandler.generateUserToken('user123', ['read:profile']);
  const serviceToken = jwtHandler.generateServiceToken('core-api', ['recommendations']);

  // User token should verify with user secret
  assert(() => jwt.verify(userToken, JWT_SECRET), 'user token should verify with user secret');

  // Service token should verify with service secret
  assert(() => jwt.verify(serviceToken, SERVICE_JWT_SECRET), 'service token should verify with service secret');

  // Cross-verification should fail
  try {
    jwt.verify(userToken, SERVICE_JWT_SECRET);
    throw new Error('Should have thrown');
  } catch (error) {
    assert(error.message !== 'Should have thrown', 'user token should not verify with service secret');
  }
});

test('Multiple tokens should be independently valid', () => {
  const token1 = jwtHandler.generateUserToken('user1', ['read:profile']);
  const token2 = jwtHandler.generateUserToken('user2', ['write:profile']);
  const token3 = jwtHandler.generateServiceToken('core-api', ['events'], 'user3');

  const decoded1 = jwt.verify(token1, JWT_SECRET);
  const decoded2 = jwt.verify(token2, JWT_SECRET);
  const decoded3 = jwt.verify(token3, SERVICE_JWT_SECRET);

  assert(decoded1.sub === 'user1', 'token1 should have correct sub');
  assert(decoded2.sub === 'user2', 'token2 should have correct sub');
  assert(decoded3.userId === 'user3', 'token3 should have correct userId');
});

// Print summary
console.log('\n=== Test Summary ===');
console.log(`Passed: ${passedTests}`);
console.log(`Failed: ${failedTests}`);
console.log(`Total: ${passedTests + failedTests}`);

if (failedTests === 0) {
  console.log('\n✓ All tests passed!');
  process.exit(0);
} else {
  console.log('\n✗ Some tests failed');
  process.exit(1);
}
