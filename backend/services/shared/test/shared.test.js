const test = require('node:test');
const assert = require('node:assert/strict');
const {
  AppError,
  ErrorCode,
  JWTHandler,
  buildAIServiceUrl,
  buildWorkerServiceUrl,
  getErrorResponse,
  getStatusCode,
  isWorkerServiceEndpointAsync,
} = require('../dist');

const jwt = new JWTHandler('test-user-secret', 'test-service-secret');

test('JWT handler signs and verifies user and service identities', () => {
  const userToken = jwt.generateUserToken('user-1', ['profile:read']);
  assert.equal(jwt.verifyUserToken(userToken).sub, 'user-1');
  assert.deepEqual(jwt.verifyUserToken(userToken).permissions, ['profile:read']);

  const serviceToken = jwt.generateServiceToken('core-api', ['events'], 'user-1');
  assert.equal(jwt.verifyServiceToken(serviceToken).sub, 'core-api');
  assert.deepEqual(jwt.verifyServiceToken(serviceToken).scope, ['events']);
  assert.throws(() => jwt.verifyUserToken(serviceToken), /Invalid user token/);
});

test('Authorization parser accepts case-insensitive Bearer with whitespace', () => {
  assert.equal(jwt.extractTokenFromHeader('bearer   abc.def'), 'abc.def');
  assert.equal(jwt.extractTokenFromHeader('Bearer abc extra'), null);
  assert.equal(jwt.extractTokenFromHeader('Basic abc'), null);
});

test('service URL builders normalize trailing slashes', () => {
  assert.equal(buildAIServiceUrl('http://ai-service/', 'getRecommendations'), 'http://ai-service/api/recommendations');
  assert.equal(buildWorkerServiceUrl('http://worker-service///', 'recordSwipeEvent'), 'http://worker-service/api/events/swipe');
  assert.equal(isWorkerServiceEndpointAsync('recordSwipeEvent'), true);
  assert.equal(isWorkerServiceEndpointAsync('health'), false);
});

test('unknown errors do not expose internal messages', () => {
  const response = getErrorResponse(new Error('database password leaked'));
  assert.equal(response.error, ErrorCode.INTERNAL_ERROR);
  assert.equal(response.message, 'An unexpected error occurred');
});

test('AppError keeps its HTTP status and stable error code', () => {
  const error = new AppError('Invalid request', ErrorCode.BAD_REQUEST, 400);
  assert.equal(getStatusCode(error), 400);
  assert.equal(getErrorResponse(error).error, ErrorCode.BAD_REQUEST);
});
