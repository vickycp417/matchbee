// Jest setup file for environment variables
process.env.MONGODB_URI = 'mongodb://localhost:27017/dating-app-test';
process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.SERVICE_JWT_SECRET = 'test-service-jwt-secret-key';
process.env.AI_SERVICE_URL = 'http://localhost:5001';
process.env.WORKER_SERVICE_URL = 'http://localhost:5002';
process.env.NODE_ENV = 'test';
process.env.PORT = '5000';

// Increase test timeout for database operations
jest.setTimeout(30000);
