// Set up environment variables for tests
process.env.MONGODB_URI = 'mongodb://localhost:27017/dating-app-test';
process.env.SERVICE_JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.PORT = '5001';
